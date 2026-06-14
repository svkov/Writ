import type { EntityBattleStats } from '../core/combatStats';
import type { EquipmentItem } from '../core/equipment';
import type { CharacterDef } from '../core/roster';
import { renderLootChoices } from './lootScreen';
import { type LevelUpArgs, formatLevelUpSummary } from './levelUpScreen';
import { formatUnlockSummary } from './unlockScreen';

interface PostBattleObjectiveView {
  id: string;
  description: string;
  status: 'pending' | 'completed' | 'failed';
  xpBonus: number;
  essenceBonus: number;
}

interface PostBattleGrowthView {
  automationUnlocked: boolean;
  levelUps: LevelUpArgs[];
  unlockedChars: CharacterDef[];
}

interface PostBattleOverlayArgs {
  outcome: 'victory' | 'defeat';
  battleLabel: string;
  elapsedSec: number;
  celebration?: {
    title: string;
    body: string;
  };
  partyHp?: { current: number; max: number };
  primaryLabel: string;
  summaryLines: string[];
  objectives: PostBattleObjectiveView[];
  rewards: {
    xp: number;
    xpBonus: number;
    essence: number;
    essenceBonus: number;
  };
  stats: EntityBattleStats[];
  grantedLootItems?: EquipmentItem[];
  lootItems?: EquipmentItem[];
  growth?: PostBattleGrowthView;
  replayAvailable?: boolean;
  onReplay?: () => Promise<void>;
}

interface PostBattleOverlayResult {
  lootChoice: string | null;
}

type DetailKey = 'summary' | 'stats' | 'loot' | 'growth';
type OverlayStage = 'celebration' | 'result';

export function showPostBattleOverlay(args: PostBattleOverlayArgs): Promise<PostBattleOverlayResult> {
  return new Promise((resolve) => {
    const overlay = document.getElementById('result-overlay');
    const box = document.getElementById('result-box');
    if (!overlay || !box) {
      resolve({ lootChoice: null });
      return;
    }
    const overlayEl = overlay;
    const boxEl = box;

    let activeDetail: DetailKey = 'summary';
    let stage: OverlayStage = args.celebration ? 'celebration' : 'result';
    let lootChoice: string | null | 'pending' = args.lootItems && args.lootItems.length > 0 ? 'pending' : null;
    let celebrationTimer: number | null = null;

    const close = (result: PostBattleOverlayResult) => {
      window.removeEventListener('keydown', handleKeydown);
      if (celebrationTimer !== null) {
        window.clearTimeout(celebrationTimer);
      }
      overlayEl.style.display = 'none';
      resolve(result);
    };

    const canConfirm = () => lootChoice !== 'pending';
    const skipCelebration = () => {
      if (stage !== 'celebration') return;
      if (celebrationTimer !== null) {
        window.clearTimeout(celebrationTimer);
        celebrationTimer = null;
      }
      stage = 'result';
      render();
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (overlayEl.style.display !== 'flex') return;
      if ((event.target as HTMLElement | null)?.matches('input, textarea, select')) return;
      if (stage === 'celebration' && (event.code === 'Space' || event.code === 'Enter' || event.code === 'Escape')) {
        event.preventDefault();
        skipCelebration();
        return;
      }
      if ((event.code === 'Space' || event.code === 'Enter') && canConfirm()) {
        event.preventDefault();
        close({ lootChoice: lootChoice === 'pending' ? null : lootChoice });
        return;
      }
      if (event.code === 'Escape' && activeDetail !== 'summary') {
        event.preventDefault();
        activeDetail = 'summary';
        render();
      }
    };

    function formatDuration(elapsedSec: number): string {
      const minutes = Math.floor(elapsedSec / 60);
      const seconds = String(elapsedSec % 60).padStart(2, '0');
      return `${minutes}:${seconds}`;
    }

    function makeDetailButton(
      container: HTMLElement,
      key: DetailKey,
      label: string,
      accent = '#5f7696',
    ) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      const active = activeDetail === key;
      button.style.cssText = [
        'padding:7px 12px',
        'border-radius:999px',
        'font-size:12px',
        'font-weight:700',
        'cursor:pointer',
        `border:1px solid ${active ? accent : '#3d4658'}`,
        `background:${active ? accent : '#181d27'}`,
        `color:${active ? '#fff' : '#c6d1e0'}`,
      ].join(';');
      button.addEventListener('click', () => {
        activeDetail = key;
        render();
      });
      container.appendChild(button);
    }

    function buildSummaryContent(container: HTMLElement) {
      const meta = document.createElement('div');
      meta.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;';
      const chips = [
        `${args.outcome === 'victory' ? 'Исход: победа' : 'Исход: поражение'}`,
        `Время: ${formatDuration(args.elapsedSec)}`,
        args.partyHp ? `HP отряда: ${args.partyHp.current}/${args.partyHp.max}` : null,
      ].filter(Boolean);
      for (const chipText of chips) {
        const chip = document.createElement('div');
        chip.style.cssText = 'padding:6px 10px;border-radius:999px;background:#161c27;border:1px solid #31394a;font-size:12px;color:#dce6f4;';
        chip.textContent = chipText;
        meta.appendChild(chip);
      }
      container.appendChild(meta);

      if (args.summaryLines.length > 0) {
        const noteList = document.createElement('div');
        noteList.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:16px;';
        for (const line of args.summaryLines) {
          const lineEl = document.createElement('div');
          lineEl.style.cssText = 'font-size:14px;line-height:1.55;color:#d7e1ef;';
          lineEl.textContent = line;
          noteList.appendChild(lineEl);
        }
        container.appendChild(noteList);
      }

      const rewardBox = document.createElement('section');
      rewardBox.style.cssText = 'padding:14px;border-radius:14px;background:#121822;border:1px solid #2e394b;margin-bottom:16px;';
      const rewardTitle = document.createElement('div');
      rewardTitle.style.cssText = 'font-size:12px;font-weight:800;letter-spacing:.08em;color:#8fb2d9;margin-bottom:10px;';
      rewardTitle.textContent = 'НАГРАДЫ';
      rewardBox.appendChild(rewardTitle);

      const rewardLines = [
        `XP: ${args.rewards.xp}${args.rewards.xpBonus > 0 ? ` (+${args.rewards.xpBonus} за задачи)` : ''}`,
        `Эссенция: ${args.rewards.essence}${args.rewards.essenceBonus > 0 ? ` (+${args.rewards.essenceBonus} за задачи)` : ''}`,
        args.grantedLootItems?.length
          ? `Трофей: ${args.grantedLootItems.map((item) => item.name).join(', ')}`
          : args.lootItems?.length
          ? (lootChoice === 'pending'
              ? 'Трофей: выбор не завершён'
              : lootChoice
                ? `Трофей: ${args.lootItems.find((item) => item.id === lootChoice)?.name ?? lootChoice}`
                : 'Трофей: пропущен')
          : 'Трофей: нет',
      ];
      rewardLines.forEach((line) => {
        const lineEl = document.createElement('div');
        lineEl.style.cssText = 'font-size:13px;color:#d7e1ef;margin:6px 0;';
        lineEl.textContent = line;
        rewardBox.appendChild(lineEl);
      });
      container.appendChild(rewardBox);

      if (args.objectives.length > 0) {
        const objectives = document.createElement('section');
        objectives.style.cssText = 'padding:14px;border-radius:14px;background:#121822;border:1px solid #2e394b;';
        const title = document.createElement('div');
        title.style.cssText = 'font-size:12px;font-weight:800;letter-spacing:.08em;color:#8fb2d9;margin-bottom:10px;';
        title.textContent = 'ЗАДАЧИ';
        objectives.appendChild(title);

        args.objectives.forEach((objective) => {
          const row = document.createElement('div');
          row.dataset.objectiveId = objective.id;
          row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.06);';
          const left = document.createElement('div');
          const statusIcon = objective.status === 'completed' ? '✓' : objective.status === 'failed' ? '×' : '•';
          left.style.cssText = `font-size:13px;color:${objective.status === 'completed' ? '#7de0a2' : objective.status === 'failed' ? '#ff8c8c' : '#cfd8e6'};`;
          left.textContent = `${statusIcon} ${objective.description}`;
          const reward = document.createElement('div');
          reward.style.cssText = 'font-size:12px;color:#f1c40f;white-space:nowrap;';
          const rewardBits = [];
          if (objective.xpBonus > 0) rewardBits.push(`+${objective.xpBonus} XP`);
          if (objective.essenceBonus > 0) rewardBits.push(`+${objective.essenceBonus} эсс.`);
          reward.textContent = rewardBits.join(' · ') || '—';
          row.append(left, reward);
          objectives.appendChild(row);
        });
        container.appendChild(objectives);
      }
    }

    function buildStatsContent(container: HTMLElement) {
      const table = document.createElement('table');
      table.style.cssText = 'width:100%;border-collapse:collapse;font-size:13px;';
      table.innerHTML = `
        <thead>
          <tr>
            <th style="text-align:left;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">Герой</th>
            <th style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">Урон</th>
            <th style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">Лечение</th>
            <th style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">Получено</th>
            <th style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">Скрипт</th>
          </tr>
        </thead>
      `;
      const body = document.createElement('tbody');
      args.stats.forEach((entry) => {
        const row = document.createElement('tr');
        const scriptInfo = entry.scriptFirings > 0 || entry.scriptSilences > 0
          ? `${entry.scriptFirings}/${entry.scriptSilences}`
          : '—';
        row.innerHTML = `
          <td class="bstats-name" style="padding:8px;color:#eef5ff;font-weight:700;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.displayName}</td>
          <td style="padding:8px;text-align:right;color:#dce6f4;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.damageDealt || '—'}</td>
          <td style="padding:8px;text-align:right;color:#dce6f4;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.healingDone || '—'}</td>
          <td style="padding:8px;text-align:right;color:#dce6f4;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.damageReceived || '—'}</td>
          <td class="bstats-script" style="padding:8px;text-align:right;color:#9fb2c9;border-bottom:1px solid rgba(255,255,255,0.04);">${scriptInfo}</td>
        `;
        body.appendChild(row);
      });
      table.appendChild(body);
      container.appendChild(table);
    }

    function buildLootContent(container: HTMLElement) {
      const description = document.createElement('div');
      description.style.cssText = 'font-size:13px;color:#cfd8e6;line-height:1.55;margin-bottom:12px;';
      description.textContent = lootChoice === 'pending'
        ? 'Выбери один предмет или явно пропусти награду. Пока выбор не завершён, кнопка продолжения заблокирована.'
        : lootChoice
          ? 'Трофей выбран. Можно вернуться к итогам или сразу продолжить.'
          : 'Награда пропущена. Можно продолжать.';
      container.appendChild(description);

      if (!args.lootItems?.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:13px;color:#8ea1b8;';
        empty.textContent = 'В этом бою трофея нет.';
        container.appendChild(empty);
        return;
      }

      const grid = document.createElement('div');
      renderLootChoices(grid, args.lootItems, lootChoice === 'pending' ? null : lootChoice, (itemId) => {
        lootChoice = itemId;
        render();
      });
      container.appendChild(grid);

      const skipRow = document.createElement('div');
      skipRow.style.cssText = 'display:flex;justify-content:flex-end;margin-top:12px;';
      const skipButton = document.createElement('button');
      skipButton.type = 'button';
      skipButton.textContent = 'Пропустить трофей';
      skipButton.style.cssText = 'padding:10px 14px;border-radius:10px;border:1px solid #3d4658;background:#181d27;color:#c6d1e0;cursor:pointer;font-size:12px;font-weight:700;';
      skipButton.addEventListener('click', () => {
        lootChoice = null;
        render();
      });
      skipRow.appendChild(skipButton);
      container.appendChild(skipRow);
    }

    function buildGrowthContent(container: HTMLElement) {
      const growth = args.growth;
      if (!growth) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:13px;color:#8ea1b8;';
        empty.textContent = 'После боя не было новых открытий или повышений уровня.';
        container.appendChild(empty);
        return;
      }

      if (growth.automationUnlocked) {
        const unlock = document.createElement('div');
        unlock.style.cssText = 'padding:12px 14px;border-radius:12px;background:#152337;border:1px solid #2f8cff;color:#dce9fa;font-size:13px;line-height:1.55;margin-bottom:12px;';
        unlock.textContent = 'Автоматизация открыта: на следующем бою доступны скрипты, авто-режим и быстрые прогоны.';
        container.appendChild(unlock);
      }

      if (growth.levelUps.length > 0) {
        const title = document.createElement('div');
        title.style.cssText = 'font-size:12px;font-weight:800;letter-spacing:.08em;color:#8fb2d9;margin-bottom:8px;';
        title.textContent = 'ПОВЫШЕНИЯ УРОВНЯ';
        container.appendChild(title);
        growth.levelUps.forEach((levelUp) => {
          const row = document.createElement('div');
          row.style.cssText = 'padding:10px 12px;border-radius:12px;background:#121822;border:1px solid #2e394b;color:#dce6f4;font-size:13px;margin-bottom:8px;';
          row.textContent = `${levelUp.characterName}: ${formatLevelUpSummary(levelUp)}`;
          container.appendChild(row);
        });
      }

      if (growth.unlockedChars.length > 0) {
        const title = document.createElement('div');
        title.style.cssText = 'font-size:12px;font-weight:800;letter-spacing:.08em;color:#8fb2d9;margin:12px 0 8px;';
        title.textContent = 'НОВЫЕ СОЮЗНИКИ';
        container.appendChild(title);
        growth.unlockedChars.forEach((charDef) => {
          const row = document.createElement('div');
          row.style.cssText = 'padding:10px 12px;border-radius:12px;background:#121822;border:1px solid #2e394b;color:#dce6f4;font-size:13px;margin-bottom:8px;line-height:1.5;';
          row.textContent = formatUnlockSummary(charDef);
          container.appendChild(row);
        });
      }
    }

    function render() {
      boxEl.style.minWidth = 'min(760px, calc(100vw - 32px))';
      boxEl.style.maxWidth = 'min(760px, calc(100vw - 32px))';
      boxEl.style.padding = '28px 30px';
      boxEl.style.textAlign = 'left';
      boxEl.style.background = '';
      boxEl.innerHTML = '';

      if (stage === 'celebration' && args.celebration) {
        boxEl.style.background = 'linear-gradient(180deg, rgba(23,41,67,0.98) 0%, rgba(12,18,28,0.98) 100%)';

        const badge = document.createElement('div');
        badge.style.cssText = 'display:inline-flex;padding:6px 10px;border-radius:999px;background:rgba(47,140,255,0.14);border:1px solid rgba(111,180,255,0.55);font-size:12px;font-weight:800;letter-spacing:.08em;color:#9fd0ff;margin-bottom:18px;';
        badge.textContent = 'ПЕРВАЯ АВТО-ПОБЕДА';
        boxEl.appendChild(badge);

        const title = document.createElement('div');
        title.id = 'result-title';
        title.style.cssText = 'font-size:34px;line-height:1.1;font-weight:900;color:#eef6ff;margin-bottom:14px;';
        title.textContent = args.celebration.title;
        boxEl.appendChild(title);

        const body = document.createElement('div');
        body.style.cssText = 'font-size:17px;line-height:1.6;color:#d7e6f8;max-width:540px;margin-bottom:22px;';
        body.textContent = args.celebration.body;
        boxEl.appendChild(body);

        const footnote = document.createElement('div');
        footnote.style.cssText = 'font-size:12px;color:#8fb2d9;margin-bottom:24px;';
        footnote.textContent = 'Пауза на вдох. Нажми Space / Enter, если хочешь сразу посмотреть итоги.';
        boxEl.appendChild(footnote);

        const primaryButton = document.createElement('button');
        primaryButton.id = 'result-btn';
        primaryButton.textContent = 'Показать итоги';
        primaryButton.style.cssText = 'background:#3498db;color:#fff;border:none;padding:13px 24px;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;';
        primaryButton.addEventListener('click', () => skipCelebration());
        boxEl.appendChild(primaryButton);

        overlayEl.style.display = 'flex';
        if (celebrationTimer === null) {
          celebrationTimer = window.setTimeout(() => {
            celebrationTimer = null;
            skipCelebration();
          }, 1400);
        }
        return;
      }

      const title = document.createElement('div');
      title.id = 'result-title';
      title.className = `result-title ${args.outcome}`;
      title.style.marginBottom = '10px';
      title.textContent = args.outcome === 'victory' ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
      boxEl.appendChild(title);

      const subtitle = document.createElement('div');
      subtitle.id = 'result-subtitle';
      subtitle.style.marginBottom = '18px';
      subtitle.textContent = args.battleLabel;
      boxEl.appendChild(subtitle);

      const detailButtons = document.createElement('div');
      detailButtons.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;';
      makeDetailButton(detailButtons, 'summary', 'Итоги', '#2f8cff');
      makeDetailButton(detailButtons, 'stats', 'Статистика');
      if (args.lootItems?.length) makeDetailButton(detailButtons, 'loot', lootChoice === 'pending' ? 'Трофей *' : 'Трофей');
      if ((args.growth?.automationUnlocked ?? false) || (args.growth?.levelUps.length ?? 0) > 0 || (args.growth?.unlockedChars.length ?? 0) > 0) {
        makeDetailButton(detailButtons, 'growth', 'Рост');
      }
      boxEl.appendChild(detailButtons);

      const detailContainer = document.createElement('div');
      detailContainer.id = 'result-detail';
      detailContainer.style.cssText = 'min-height:240px;max-height:min(46vh, 360px);overflow:auto;padding-right:4px;margin-bottom:18px;';

      switch (activeDetail) {
        case 'stats':
          buildStatsContent(detailContainer);
          break;
        case 'loot':
          buildLootContent(detailContainer);
          break;
        case 'growth':
          buildGrowthContent(detailContainer);
          break;
        default:
          buildSummaryContent(detailContainer);
      }
      boxEl.appendChild(detailContainer);

      const actions = document.createElement('div');
      actions.id = 'result-actions';
      actions.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;';

      const leftActions = document.createElement('div');
      leftActions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;';

      const replayButton = document.createElement('button');
      replayButton.id = 'result-replay-btn';
      replayButton.textContent = 'Повтор боя';
      replayButton.style.cssText = [
        'display:inline-flex',
        'background:#1d2a3b',
        'color:#eef5ff',
        'border:1px solid rgba(123, 188, 255, 0.32)',
        'padding:11px 16px',
        'border-radius:8px',
        'font-size:14px',
        'font-weight:700',
        `cursor:${args.replayAvailable && args.onReplay ? 'pointer' : 'default'}`,
        `opacity:${args.replayAvailable && args.onReplay ? '1' : '0.45'}`,
      ].join(';');
      replayButton.disabled = !args.replayAvailable || !args.onReplay;
      replayButton.addEventListener('click', async () => {
        if (!args.onReplay) return;
        overlayEl.style.display = 'none';
        await args.onReplay();
        overlayEl.style.display = 'flex';
      });
      leftActions.appendChild(replayButton);
      actions.appendChild(leftActions);

      const primaryButton = document.createElement('button');
      primaryButton.id = 'result-btn';
      primaryButton.textContent = canConfirm()
        ? args.primaryLabel
        : 'Сначала выбери трофей';
      primaryButton.disabled = !canConfirm();
      primaryButton.style.cssText = [
        'background:#3498db',
        'color:#fff',
        'border:none',
        'padding:13px 24px',
        'border-radius:8px',
        'font-size:15px',
        'font-weight:700',
        `cursor:${canConfirm() ? 'pointer' : 'not-allowed'}`,
        `opacity:${canConfirm() ? '1' : '0.65'}`,
      ].join(';');
      primaryButton.addEventListener('click', () => {
        if (!canConfirm()) return;
        close({ lootChoice: lootChoice === 'pending' ? null : lootChoice });
      });
      actions.appendChild(primaryButton);

      boxEl.appendChild(actions);
      overlayEl.style.display = 'flex';
    }

    window.addEventListener('keydown', handleKeydown);
    render();
  });
}
