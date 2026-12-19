interface EndlessResultScreenData {
  wavesCleared: number;
  currentWave: number;
  elapsedSec: number;
  partyLabel: string;
  personalBestWave: number;
  partyBestWave: number;
  isNewPersonalBest: boolean;
  isNewPartyBest: boolean;
  topPerformer?: { name: string; damage: number } | null;
}

function makeLine(label: string, value: string): string {
  return `
    <div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08);">
      <span style="color:#8ea1b8;">${label}</span>
      <span style="font-weight:600;color:#eef5ff;">${value}</span>
    </div>
  `;
}

export function showEndlessResultScreen(
  data: EndlessResultScreenData,
  replayAvailable: boolean,
): Promise<'map' | 'replay'> {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.classList.add('writ-endless');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:650',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'background:rgba(7,10,16,0.82)',
      'font-family:system-ui,-apple-system,sans-serif',
    ].join(';');

    const box = document.createElement('div');
    box.style.cssText = [
      'width:min(560px, calc(100vw - 32px))',
      'padding:24px',
      'border-radius:18px',
      'background:linear-gradient(180deg, #131b2b 0%, #0d121d 100%)',
      'border:1px solid rgba(123,188,255,0.22)',
      'box-shadow:0 30px 80px rgba(0,0,0,0.4)',
      'color:#fff',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = 'НАТИСК ЗАВЕРШЁН';
    title.style.cssText = 'font-size:28px;font-weight:800;letter-spacing:.04em;color:#7bbcff;';
    box.appendChild(title);

    const subtitle = document.createElement('div');
    subtitle.textContent = `Состав: ${data.partyLabel}`;
    subtitle.style.cssText = 'margin-top:8px;color:#b7c5d8;font-size:14px;';
    box.appendChild(subtitle);

    const summary = document.createElement('div');
    summary.style.cssText = 'margin-top:18px;';
    summary.innerHTML = [
      makeLine('Пройдено волн', String(data.wavesCleared)),
      makeLine('Последняя волна', String(data.currentWave)),
      makeLine('Длительность серии', `${data.elapsedSec}с`),
      makeLine('Личный рекорд', `${data.personalBestWave}${data.isNewPersonalBest ? ' · новый' : ''}`),
      makeLine('Рекорд состава', `${data.partyBestWave}${data.isNewPartyBest ? ' · новый' : ''}`),
      data.topPerformer
        ? makeLine('Топ-урон', `${data.topPerformer.name} · ${data.topPerformer.damage}`)
        : '',
    ].join('');
    box.appendChild(summary);

    const note = document.createElement('div');
    note.style.cssText = 'margin-top:14px;font-size:12px;color:#8ea1b8;line-height:1.5;';
    note.textContent = 'Серия Натиска не даёт XP, эссенцию и трофеи. Режим проверяет устойчивость уже настроенной автоматизации.';
    box.appendChild(note);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;margin-top:22px;flex-wrap:wrap;';

    if (replayAvailable) {
      const replayBtn = document.createElement('button');
      replayBtn.textContent = 'Повтор боя';
      replayBtn.style.cssText = 'padding:11px 16px;border-radius:10px;border:1px solid rgba(123,188,255,0.4);background:#162033;color:#eef5ff;font-weight:600;cursor:pointer;';
      replayBtn.addEventListener('click', () => {
        overlay.remove();
        resolve('replay');
      });
      actions.appendChild(replayBtn);
    }

    const mapBtn = document.createElement('button');
    mapBtn.textContent = 'На карту мира';
    mapBtn.style.cssText = 'padding:11px 16px;border-radius:10px;border:none;background:#2f8cff;color:#fff;font-weight:700;cursor:pointer;';
    mapBtn.addEventListener('click', () => {
      overlay.remove();
      resolve('map');
    });
    actions.appendChild(mapBtn);

    box.appendChild(actions);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  });
}
