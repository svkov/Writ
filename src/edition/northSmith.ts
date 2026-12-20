import { scriptLibrary } from '../core/scriptLibrary';
import { createBasicAttackScript } from '../core/ruleTemplates';
import {
  blueprint,
  choices,
  forgeLimit,
  forgePrice,
  parts,
  previewDesign,
  slots,
  type Blueprint,
  type Material,
} from '../core/forging';
import { craft, fronts, raidMaterials, readyForge, type North } from '../core/north';
import { zoneName } from '../core/northSites';
import { roster } from '../core/roster';
import { worldMap } from '../core/worldMap';
import { button, el, sign } from './forgeParts';
import { portrait } from './portraits';
import './northSmith.css';

const names = { heart: 'Сердце', body: 'Корпус', seal: 'Печать' };
const art: Record<Material, string> = {
  tungsten: 'M15 27C5 26 3 16 11 9c-1 6 2 6 2 6l4-12c0 6 9 10 8 16-1 5-4 8-8 8m-2 0q-6-4 1-10 5 6 1 10Z',
  titanium: 'M16 3 26 7v11L16 29 6 18V7Zm0 5 6 3v6l-6 7-6-7v-6Zm0 0v16',
  jade: 'M6 24Q4 6 26 4q0 22-18 21M4 28 20 11M11 20l1-8m3 4 5-1',
  plate: 'M4 7 11 4q5 7 10 0l7 3-4 6-1 13-7 2-7-2-1-13Zm4 6 8 5 8-5M9 21l7 3 7-3m-7-3v6',
  silk: 'M9 7 15 3l12 12-4 5Zm-4 9 11 10-3 3L2 19Zm2 1 6-6m1 12 6-6m-10 3 6-6m4 10Q30 19 29 29',
  ore: 'M13 25 9 9l7-7 6 9-5 15Zm3-23v24m-4-7-8-7 1 10 10 7 11-7 2-10-8 7',
  amber: 'M3 15 10 6h12l7 9-13 13Zm0 0h26M10 6l1 9 5 13 5-13 1-9m-11 9 5-9 5 9',
  coal: 'M7 25 3 15l8-10 12 4 5 12-8 6Zm4-20 1 10-5 10m5-10 7 3 4-9m-4 9 1 9',
  ice: 'M16 2v28M4 9l24 14M4 23 28 9M12 5l4 4 4-4M7 8v5l-4 2m22-7v5l4 2M12 27l4-4 4 4M7 24v-5l-4-2m22 7v-5l4-2',
  pearl: 'M24 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0m-12 0q0-4 4-4M3 15q13 20 26 0l-3 9-10 4-10-4Z',
};

function icon(part: Material) {
  const tile = el('span', 'smith-icon');
  tile.style.color = parts[part][2];
  tile.innerHTML = '<svg aria-hidden="true" viewBox="0 0 32 32"><path d="' + art[part] + '"/></svg>';
  return tile;
}

const source = (item: Material) => zoneName(raidMaterials.engineer.includes(item) ? 'engineer' : 'mage');

function available(n: North): Blueprint {
  function pick<T extends Material>(items: readonly T[]) {
    return items.find((item) => n.stock[item]) ?? items[0];
  }
  return { heart: pick(choices.heart), body: pick(choices.body), seal: pick(choices.seal) };
}

export async function northSmith(n: North): Promise<void> {
  const dialog = el('dialog', 'north-smith');
  dialog.setAttribute('aria-labelledby', 'smith-title');
  const title = el('h2', '', 'Сборка миньона');
  title.id = 'smith-title';
  const header = el('header');
  const wallet = el('span', 'smith-wallet');
  const close = button('smith-close', '', () => dialog.close());
  close.dataset.smithClose = '';
  close.setAttribute('aria-label', 'Вернуться в замок');
  close.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6 18 18M6 18 18 6"/></svg>';
  header.append(title, wallet, close);
  const bench = el('div', 'smith-bench');
  const panel = el('section', 'smith-panel');
  const preview = el('section', 'smith-preview');
  bench.append(panel, preview);
  dialog.append(header, bench);

  function showModel(plan: Blueprint, number: number, status: string) {
    previewDesign(plan);
    const { def } = blueprint(plan, number);
    preview.style.setProperty('--core', parts[plan.heart][2]);
    const statusText = el('div', 'smith-status', status);
    statusText.setAttribute('role', 'status');
    const stage = el('div', 'smith-stage');
    const name = el('h3', '', def.name);
    const role = el(
      'p',
      'smith-role',
      def.passiveName + ' · ' + (def.attackType === 'ranged' ? 'Дальний бой' : 'Ближний бой'),
    );
    const stats = el('dl');
    for (const [label, value, glyph] of [
      ['Здоровье', def.baseHp, 'hp'],
      ['Атака', def.baseAtk, 'equipment'],
      ['Защита', def.baseDef, 'defense'],
      ['Удар раз в', def.baseCd.toLocaleString('ru') + ' с', 'time'],
    ] as const) {
      const metric = el('div');
      const stat = el('dd', '', String(value));
      stat.prepend(sign(glyph));
      metric.append(el('dt', '', label), stat);
      stats.append(metric);
    }
    preview.replaceChildren(statusText, stage, name, role, stats);
    portrait(stage, { charId: 'craft-preview' }, 275, 250);
    wallet.replaceChildren(sign('gem'), String(roster.getEssence()), el('small', '', 'эсс.'));
  }

  function library(index: number, justMade = false) {
    const plans = roster.getPlans();
    const full = plans.length >= forgeLimit;
    panel.replaceChildren(el('h3', '', 'В отряде · ' + plans.length + ' из ' + forgeLimit));
    for (const [i, plan] of plans.entries()) {
      const { def } = blueprint(plan, i + 1);
      const option = button('smith-known', '', () => library(i));
      option.setAttribute('aria-pressed', String(index === i));
      const info = el('div');
      info.append(
        el('b', '', def.name + ' · ' + def.passiveName),
        el('span', '', slots.map((slot) => parts[plan[slot]][0]).join(' · ')),
      );
      option.append(icon(plan.heart), info, sign('arrow'));
      panel.append(option);
    }
    const plan = plans[index];
    showModel(plan, index + 1, justMade ? 'Сердце запущено' : 'При сборке');
    const note = el('p', 'smith-summary', full ? 'Все места заняты.' : '');
    note.append(' В мастерской можно изучить умения, надеть снаряжение и настроить приказы.');
    panel.append(note);
    const back = button('smith-gold', full ? 'Вернуться в замок' : 'Собрать ещё', () =>
      full ? dialog.close() : choose(),
    );
    back.dataset.smithNext = '';
    preview.append(back);
    if (justMade) back.focus({ preventScroll: true });
  }

  function choose() {
    const plan = available(n);
    const count = roster.getPlans().length;
    const items = new Map<Material, HTMLButtonElement>();
    const effects = new Map<keyof Blueprint, HTMLElement>();
    panel.replaceChildren();
    function refresh() {
      const missing: string[] = [];
      for (const slot of slots) {
        const id = plan[slot];
        effects.get(slot)!.textContent = parts[id][1];
        for (const candidate of choices[slot])
          items.get(candidate)!.setAttribute('aria-pressed', String(id === candidate));
        if (!n.stock[id]) missing.push(parts[id][0] + ' — ' + source(id));
      }
      showModel(plan, count + 1, 'Новый миньон · ' + (count + 1) + ' из ' + forgeLimit);
      const due = forgePrice - roster.getEssence();
      if (due > 0) missing.push('Не хватает ' + due + ' эсс.');
      if (!readyForge(n)) missing.push('Найди инженера и мага');
      const note = el(
        'p',
        missing.length ? 'smith-short' : 'smith-price',
        missing.length ? missing.join('\n') : 'По 1 шт. каждого выбранного материала',
      );
      note.setAttribute('aria-live', 'polite');
      const build = button('smith-gold', 'Собрать за ' + forgePrice + ' эсс.', () => {
        build.disabled = true;
        if (!craft(n, plan, () => !!roster.assemble(plan))) {
          choose();
          return;
        }
        scriptLibrary.ensureCharacter(blueprint(plan, count + 1).def.id, createBasicAttackScript());
        worldMap.saveNorth();
        document.body.classList.toggle('workshop-news', roster.hasWorkshopNews());
        library(count, true);
      });
      build.dataset.smithBuild = '';
      build.disabled = missing.length > 0;
      preview.append(note, build);
    }

    for (const slot of slots) {
      const group = el('section', 'smith-slot');
      const heading = el('h3', '', names[slot]);
      const effect = el('span');
      effects.set(slot, effect);
      heading.append(effect);
      const line = el('div', 'smith-options');
      line.setAttribute('role', 'group');
      line.setAttribute('aria-label', names[slot]);
      for (const id of choices[slot]) {
        const stock = n.stock[id] ?? 0;
        const [label, desc] = parts[id];
        const tile = button('smith-item', '', () => {
          if (plan[slot] === id) return;
          Object.assign(plan, { [slot]: id });
          refresh();
        });
        tile.dataset.smithPart = id;
        tile.title = [desc, source(id), ...fronts.filter((f) => f[slot] === id).map((f) => f.name)].join(
          '\n',
        );
        tile.setAttribute(
          'aria-label',
          label + ', в запасе ' + stock + '. ' + desc + '. Добыча — ' + source(id),
        );
        tile.append(icon(id), el('b', '', label), el('small', stock ? '' : 'empty', '×' + stock));
        line.append(tile);
        items.set(id, tile);
      }
      group.append(heading, line);
      panel.append(group);
    }
    refresh();
  }

  document.body.append(dialog);
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  try {
    dialog.showModal();
    const count = roster.getPlans().length;
    if (count >= forgeLimit) library(count - 1);
    else choose();
    await new Promise<void>((resolve) => dialog.addEventListener('close', () => resolve(), { once: true }));
  } finally {
    previewDesign();
    dialog.remove();
  }
}
