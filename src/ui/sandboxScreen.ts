import { roster } from '../core/roster';
import { setText, text, type TextId } from '../content/texts';

interface SandboxConfig {
  selectedCharIds: string[];
  enemySetup: number;
  speed: 1 | 2 | 4 | 8;
  autoRestart: boolean;
}

const ENEMY_SETUPS = [
  { levelId: 1, labelId: 'sandbox.enemy.1' },
  { levelId: 2, labelId: 'sandbox.enemy.2' },
  { levelId: 3, labelId: 'sandbox.enemy.3' },
  { levelId: 4, labelId: 'sandbox.enemy.4' },
  { levelId: 5, labelId: 'sandbox.enemy.5' },
  { levelId: 6, labelId: 'sandbox.enemy.6' },
] satisfies Array<{ levelId: number; labelId: TextId }>;

const SPEED_OPTIONS = [
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
  { value: 4, label: '4x' },
  { value: 8, label: '8x' },
];

export function showSandboxScreen(): Promise<SandboxConfig | null> {
  return new Promise(resolve => {
    const unlocked = roster.getUnlocked();
    const selected = new Set(unlocked.map(character => character.id));

    const overlay = document.createElement('div');
    overlay.classList.add('writ-sandbox');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.9);display:flex;' +
      'align-items:center;justify-content:center;font-family:system-ui;color:#fff;';

    const box = document.createElement('div');
    box.style.cssText = 'width:min(520px,92vw);background:#1e1e2e;border:2px solid #9b59b6;border-radius:14px;padding:26px;';
    const title = document.createElement('h2');
    title.style.cssText = 'margin:0 0 18px;color:#c39bd3';
    setText(title, 'sandbox.title');
    box.appendChild(title);

    const party = document.createElement('div');
    const partyLabel = document.createElement('div');
    partyLabel.style.cssText = 'color:#aaa;font-size:12px;font-weight:bold;margin-bottom:8px';
    setText(partyLabel, 'sandbox.party.label');
    party.appendChild(partyLabel);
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
    enemyLabel.style.cssText = 'color:#aaa;font-size:12px;font-weight:bold;margin-bottom:8px;';
    setText(enemyLabel, 'sandbox.enemies.label');
    box.appendChild(enemyLabel);
    const enemySelect = document.createElement('select');
    enemySelect.style.cssText = 'width:100%;padding:9px;background:#2d2d3d;color:#fff;border:1px solid #555;border-radius:6px;margin-bottom:18px;';
    ENEMY_SETUPS.forEach(setup => {
      const option = document.createElement('option');
      option.value = String(setup.levelId);
      option.textContent = text(setup.labelId);
      enemySelect.appendChild(option);
    });
    box.appendChild(enemySelect);

    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;gap:18px;align-items:center;margin-bottom:22px;';
    const speedLabel = document.createElement('label');
    speedLabel.style.cssText = 'font-size:13px';
    const speedText = document.createElement('span');
    setText(speedText, 'sandbox.speed.label');
    const speedSelect = document.createElement('select');
    speedSelect.id = 'sandbox-speed';
    speedSelect.style.cssText = 'background:#2d2d3d;color:#fff;padding:5px';
    SPEED_OPTIONS.forEach(({ value, label }) => {
      const option = document.createElement('option');
      option.value = String(value);
      option.textContent = label;
      speedSelect.appendChild(option);
    });
    speedLabel.append(speedText, document.createTextNode(' '), speedSelect);

    const restartLabel = document.createElement('label');
    restartLabel.style.cssText = 'font-size:13px';
    const restartInput = document.createElement('input');
    restartInput.id = 'sandbox-restart';
    restartInput.type = 'checkbox';
    restartInput.checked = true;
    const restartText = document.createElement('span');
    setText(restartText, 'sandbox.autoRestart.label');
    restartLabel.append(restartInput, document.createTextNode(' '), restartText);
    controls.append(speedLabel, restartLabel);
    box.appendChild(controls);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;';
    const cancel = document.createElement('button');
    setText(cancel, 'sandbox.action.back');
    cancel.style.cssText = 'padding:10px 18px;background:#444;color:#ddd;border:0;border-radius:7px;cursor:pointer;';
    cancel.onclick = () => { overlay.remove(); resolve(null); };
    const start = document.createElement('button');
    setText(start, 'sandbox.action.start');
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
