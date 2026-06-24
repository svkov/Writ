import { roster } from '../core/roster';

interface SandboxConfig {
  selectedCharIds: string[];
  enemySetup: number;
  speed: 1 | 2 | 4 | 8;
  autoRestart: boolean;
}

const ENEMY_SETUPS = [
  { levelId: 1, label: 'Громила' },
  { levelId: 2, label: 'Громила + Лекарь' },
  { levelId: 3, label: 'Лекарь + 2 Громилы' },
  { levelId: 4, label: '2 Лекаря + 2 Громилы' },
  { levelId: 5, label: 'Громила + Страж + Лекарь' },
  { levelId: 6, label: 'Колдун и лекаря' },
];

export function showSandboxScreen(): Promise<SandboxConfig | null> {
  return new Promise(resolve => {
    const unlocked = roster.getUnlocked();
    const selected = new Set(unlocked.map(character => character.id));

    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.9);display:flex;' +
      'align-items:center;justify-content:center;font-family:system-ui;color:#fff;';

    const box = document.createElement('div');
    box.style.cssText = 'width:min(520px,92vw);background:#1e1e2e;border:2px solid #9b59b6;border-radius:14px;padding:26px;';
    box.innerHTML = '<h2 style="margin:0 0 18px;color:#c39bd3">ТЕСТ-СТЕНД</h2>';

    const party = document.createElement('div');
    party.innerHTML = '<div style="color:#aaa;font-size:12px;font-weight:bold;margin-bottom:8px">МОЙ ОТРЯД</div>';
    const partyButtons = document.createElement('div');
    partyButtons.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;';
    unlocked.forEach(character => {
      const characterName = roster.getDef(character.id)?.name ?? character.id;
      const button = document.createElement('button');
      button.textContent = `✓ ${characterName}`;
      button.style.cssText = 'padding:8px 12px;border:1px solid #3498db;border-radius:6px;background:#25364a;color:#fff;cursor:pointer;';
      button.addEventListener('click', () => {
        if (selected.has(character.id) && selected.size > 1) selected.delete(character.id);
        else selected.add(character.id);
        const active = selected.has(character.id);
        button.textContent = `${active ? '✓' : '—'} ${characterName}`;
        button.style.opacity = active ? '1' : '.45';
      });
      partyButtons.appendChild(button);
    });
    party.appendChild(partyButtons);
    box.appendChild(party);

    const enemyLabel = document.createElement('div');
    enemyLabel.textContent = 'ВРАГИ';
    enemyLabel.style.cssText = 'color:#aaa;font-size:12px;font-weight:bold;margin-bottom:8px;';
    box.appendChild(enemyLabel);
    const enemySelect = document.createElement('select');
    enemySelect.style.cssText = 'width:100%;padding:9px;background:#2d2d3d;color:#fff;border:1px solid #555;border-radius:6px;margin-bottom:18px;';
    ENEMY_SETUPS.forEach(setup => {
      const option = document.createElement('option');
      option.value = String(setup.levelId);
      option.textContent = setup.label;
      enemySelect.appendChild(option);
    });
    box.appendChild(enemySelect);

    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;gap:18px;align-items:center;margin-bottom:22px;';
    controls.innerHTML =
      '<label style="font-size:13px">Скорость: <select id="sandbox-speed" style="background:#2d2d3d;color:#fff;padding:5px"><option value="1">1x</option><option value="2">2x</option><option value="4">4x</option><option value="8">8x</option></select></label>' +
      '<label style="font-size:13px"><input id="sandbox-restart" type="checkbox" checked> авто-рестарт</label>';
    box.appendChild(controls);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;';
    const cancel = document.createElement('button');
    cancel.textContent = 'Назад';
    cancel.style.cssText = 'padding:10px 18px;background:#444;color:#ddd;border:0;border-radius:7px;cursor:pointer;';
    cancel.onclick = () => { overlay.remove(); resolve(null); };
    const start = document.createElement('button');
    start.textContent = '▶ Запустить';
    start.style.cssText = 'padding:10px 18px;background:#8e44ad;color:#fff;border:0;border-radius:7px;font-weight:bold;cursor:pointer;';
    start.onclick = () => {
      const speed = Number((controls.querySelector('#sandbox-speed') as HTMLSelectElement).value) as 1 | 2 | 4 | 8;
      const autoRestart = (controls.querySelector('#sandbox-restart') as HTMLInputElement).checked;
      overlay.remove();
      resolve({ selectedCharIds: [...selected], enemySetup: Number(enemySelect.value), speed, autoRestart });
    };
    actions.append(cancel, start);
    box.appendChild(actions);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  });
}
