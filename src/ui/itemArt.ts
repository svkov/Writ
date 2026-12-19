import type { EquipmentItem } from '../core/equipment';

const gold = '#edaa45',
  light = '#ffe798',
  steel = '#9bcbec',
  dark = '#151626';

function path(fill: string, d: string) {
  return `<path fill="${fill}" d="${d}"/>`;
}

function line(stroke: string, width: number, d: string) {
  return `<path fill="none" stroke="${stroke}" stroke-width="${width}" d="${d}"/>`;
}

function pair(half: string) {
  return half + `<g transform="translate(64 0) scale(-1 1)">${half}</g>`;
}

function gem(x: number, y: number, w: number, h: number, shade: string, mid: string, highlight: string) {
  return `<g transform="translate(${x} ${y}) scale(${w / 10} ${h / 10})">
  ${path(shade, 'M0 -10 10 -2 0 10 -10 -2Z')}
  ${path(mid, 'M0 -10 10 -2 0 2 -10 -2Z')}
  ${path(mid, 'M-10 -2 0 2V10Z')}
  ${path(highlight, 'M0 -10V2L-10 -2Z')}
  ${path('#fff', 'M-1 -8 -2 -5 -6 -3Z')}</g>`;
}

function bow(demon: boolean) {
  const edge = demon ? '#e74972' : '#69ce63',
    pale = demon ? '#ffb2b6' : '#c4ff7c';
  const limb =
    path(
      demon ? '#842a53' : '#257c60',
      'M9 29 15 14 29 11 25 6 36 9 44 6 59 8 51 18 42 13 29 20 21 29 12 38Z',
    ) +
    path(edge, 'M12 30 17 17 42 8 55 9 49 14 42 12 25 20 16 32Z') +
    path(gold, 'M16 33 19 24 30 17 23 25 19 34Z') +
    path(
      pale,
      demon ? 'M15 27 11 11 22 17 33 4 31 16 18 21Z' : 'M14 30Q11 20 15 12L19 19 33 7 28 17 21 23 32 21Z',
    ) +
    line(light, 1.5, 'M39 10 50 9 55 12');
  return (
    line('#fff3cf', 1.4, 'M49 13 55 32 49 51') +
    `<g transform="translate(0 64) scale(1 -1)">${limb}</g>` +
    limb +
    path(gold, 'M14 24 20 28 20 36 14 40 11 34Z') +
    line(light, 2, 'M11 32H55') +
    path(pale, 'M4 32 17 26 14 32 17 38Z') +
    path(edge, 'M42 32 50 27H55L51 32 55 37H50Z')
  );
}

const art: Record<string, [string, string]> = {
  hunter_bow: ['#256452', `<g transform="rotate(42 32 32)">${bow(false)}</g>`],
  demon_hunter_bow: ['#762445', `<g transform="rotate(42 32 32)">${bow(true)}</g>`],
  pathfinder_bow: [
    '#804427',
    `<g transform="rotate(38 32 32)">` +
      path('#853820', 'M27 57 29 22H35L37 57Z') +
      path('#e67830', 'M27 57 30 22H32V57Z') +
      line(light, 1.5, 'M5 31 32 40 59 31') +
      pair(
        path(gold, 'M3 32 8 18 24 16 32 20V28L22 22 12 24Z') +
          path(light, 'M4 28 9 17 23 15 29 18 13 21Z') +
          path('#ff7432', 'M12 20 8 11 20 17 14 10 27 17Z'),
      ) +
      path(gold, 'M26 14 38 14 38 31 26 31ZM26 51H38V55H26Z') +
      line('#fff3dc', 2, 'M32 10V40') +
      path(steel, 'M32 3 26 14 32 12 38 14Z') +
      gem(32, 23, 5, 7, '#b3431f', '#ffb43b', '#fff7a4') +
      '</g>',
  ],
  restoration_wand: [
    '#176256',
    `<g transform="rotate(36 32 32)">` +
      path(gold, 'M29 24 35 24 34 56 32 61 30 56Z') +
      line('#fff2c2', 1.6, 'M31 28V55') +
      line('#3a9084', 3, 'M29 35 35 33M29 41 35 39M29 47 35 45') +
      pair(
        path('#2b9889', 'M32 4 25 13 15 20 24 24 28 30 32 34Z') +
          path(light, 'M32 2V32L19 27 13 20 23 23 16 9 27 16Z'),
      ) +
      gem(32, 18, 8, 12, '#148f83', '#49e9aa', '#d9fff3') +
      path('#fff', 'M30 13H34V16H37V20H34V24H30V20H27V16H30Z') +
      '</g>',
  ],
  wasteland_shield: [
    '#792c1c',
    pair(
      path(gold, 'M32 5 8 14 11 38 19 50 32 60Z') +
        path('#863022', 'M32 10 13 17 16 36 22 46 32 54Z') +
        path(light, 'M8 14 32 5 16 15 13 32Z') +
        path('#f7802c', 'M32 13 28 22 16 18 23 28 15 34 26 35 25 45 32 39Z') +
        path(light, 'M32 16 31 29 19 22 25 29 20 34 29 33 27 40 32 34Z'),
    ) + gem(32, 30, 8, 11, '#cc3c10', '#ffb31e', '#fff092'),
  ],
  leather_jerkin: [
    '#733823',
    pair(
      path('#693224', 'M32 13 20 6 9 12 14 29 17 38 13 52 32 59Z') +
        path('#b96030', 'M32 19 19 9 15 11 18 26 14 30 19 38 18 48 32 54Z') +
        path('#fa963d', 'M6 22 9 11 19 7 23 12 16 20Z') +
        path('#ffcd75', 'M5 20 8 10 20 6 12 13Z') +
        line('#672b1c', 6, 'M18 16 32 31') +
        line(gold, 1, 'M16 16 31 32') +
        path('#48212a', 'M17 37H32V45H17Z') +
        line(gold, 2, 'M16 46H31'),
    ) +
      path(gold, 'M26 36H38V46H26Z') +
      path(dark, 'M29 39H35V43H29Z'),
  ],
  scale_mail: [
    '#2b5484',
    pair(
      path('#26405e', 'M31 13 22 5 10 11 18 33 14 51 32 59H33V13Z') +
        path(steel, 'M32 12 21 5 11 11 22 15 32 20Z') +
        path('#4c7fbb', 'M4 23 7 12 19 8 24 18 16 25Z') +
        line('#c4fcff', 2.4, 'M5 21 16 22 21 17M8 15 17 16 20 12'),
    ) +
      [43, 35, 27, 19]
        .map((y, row) =>
          [22, 32, 42]
            .map(
              (x) =>
                `<g transform="translate(${x} ${y + (x === 32 ? 3 : 0)})">` +
                path(row % 2 ? '#68a2d4' : '#3e749f', 'M-5 -3H5V6L0 11 -5 6Z') +
                path('#a3dffd', 'M-5 -1 0 1V9L-5 5Z') +
                line('#c8ffff', 1.6, 'M-5 6 0 10 5 6') +
                '</g>',
            )
            .join(''),
        )
        .join('') +
      gem(32, 18, 5, 8, '#2585b6', '#65f1ff', '#ebffff'),
  ],
  sage_cloak: [
    '#3d327c',
    pair(
      path('#5141a3', 'M32 5Q17 5 15 19L10 28 6 54 22 58 32 50Z') +
        path('#7b65db', 'M32 5 21 16 17 29 9 49 10 27 14 21 18 11Z') +
        path('#252153', 'M32 15 26 19 22 27 32 31Z M32 30 21 56 32 54Z') +
        line('#6ce0cf', 2.5, 'M32 13 24 18 20 26 32 32 20 54 9 51') +
        line(light, 1.5, 'M14 23 23 28 28 29 M10 46 19 49 25 36'),
    ) + gem(32, 31, 7, 9, '#167788', '#5affd7', '#f9ffe6'),
  ],
  bloodstone: [
    '#861530',
    pair(
      path('#7a3b2e', 'M32 5 14 21 10 37 32 60Z') +
        path(gold, 'M32 7 16 21 13 37 32 57Z') +
        path('#df2542', 'M32 11 19 23 16 36 32 53Z') +
        path('#861738', 'M16 36 32 53 24 32Z'),
    ) +
      path('#ff5869', 'M32 11 19 23 16 36 28 27Z') +
      gem(32, 32, 10, 17, '#ae124e', '#ff3562', '#ffa6a1') +
      path('#fff4de', 'M23 15 25 22 32 24 25 26 23 33 21 26 14 24 21 22Z'),
  ],
  speed_rune: [
    '#176489',
    pair(
      path('#266b9d', 'M32 8 10 12 17 25 5 23 14 36 9 34 18 46 32 57Z') +
        path('#7edaff', 'M7 10 26 16 29 24 16 21Z M7 24 23 29 24 35 15 32Z M12 36 23 39 22 45Z') +
        path('#e6ffff', 'M7 10 26 16 17 16Z M7 24 23 29 14 28Z'),
    ) +
      gem(32, 33, 13, 24, '#1b3b74', '#2368a6', '#48a7de') +
      path('#a8ffff', 'M39 10 21 35H32L26 54 44 29H33Z') +
      path('#fff', 'M39 10 30 30 21 35Z'),
  ],
  hunter_sigil: [
    '#475e2d',
    pair(
      path(gold, 'M29 26 16 21 9 4 9 19 4 15 9 25 18 29 25 39Z') +
        path(light, 'M21 25 20 7 25 17 25 25 30 28Z M10 10 14 22 8 20 15 25 24 26Z') +
        path('#e19d38', 'M32 20 8 34 32 58Z') +
        path('#223123', 'M32 25 13 35 32 51Z') +
        path('#96d12d', 'M32 28 18 35 32 44Z'),
    ) +
      gem(32, 35, 8, 11, '#4fad31', '#b8ed36', '#faffc1') +
      path(dark, 'M32 26 35 35 32 44 29 35Z'),
  ],
};

export function itemIcon(id: string) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const [colour, drawing] = art[id] ?? ['#365571', gem(32, 32, 15, 22, dark, steel, light)];
  icon.setAttribute('viewBox', '0 0 64 64');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('class', 'gear-icon');
  icon.dataset.itemIcon = id;
  icon.style.background = `radial-gradient(ellipse at 42% 38%,${colour},#101e31 83%)`;
  icon.innerHTML = `<g stroke-linecap="round" stroke-linejoin="round">${drawing}</g>`;
  return icon;
}

export function itemCaption(item: EquipmentItem) {
  const info: string[] = [];
  if (item.stats.atk) info.push('+' + item.stats.atk + ' урона');
  if (item.stats.def) info.push('+' + item.stats.def + ' защиты');
  if (item.stats.hp) info.push('+' + item.stats.hp + ' здоровья');
  if (item.stats.attackCooldownDelta)
    info.push('Атака быстрее на ' + (-item.stats.attackCooldownDelta).toLocaleString('ru') + ' с');
  if (item.onHitStatus?.type === 'marked') info.push('Метка на ' + item.onHitStatus.duration + ' с');
  if (item.startStatus?.type === 'shield') info.push('Щит в начале боя');
  if (item.maxIncomingDamage) info.push('До ' + item.maxIncomingDamage + ' урона за удар');
  if (item.relicEffect?.selfHealOnSkillUse)
    info.push('+' + item.relicEffect.selfHealOnSkillUse + ' здоровья за приём');
  if (item.relicEffect?.killHeal) info.push('+' + item.relicEffect.killHeal + ' здоровья за убийство');
  if (item.skillCooldownDelta) info.push('Приёмы быстрее на ' + -item.skillCooldownDelta + ' с');
  if (item.relicEffect?.bonusDamageVsStatuses) {
    const bonus = Math.round(100 * (item.relicEffect.bonusDamageVsStatuses.multiplier - 1));
    info.push('+' + bonus + '% урона по целям с меткой или ядом');
  }
  return info.join(' · ') || item.description[0];
}
