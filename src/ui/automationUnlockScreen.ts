export function showAutomationUnlockScreen(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve();
      return;
    }

    const overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:640',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'background:rgba(6,9,14,0.82)',
      'font-family:system-ui,-apple-system,sans-serif',
    ].join(';');
    overlay.dataset.automationUnlock = 'true';

    const panel = document.createElement('div');
    panel.style.cssText = [
      'width:min(520px, calc(100vw - 32px))',
      'padding:28px 30px',
      'border-radius:18px',
      'background:linear-gradient(180deg, #122033 0%, #0c141f 100%)',
      'border:1px solid rgba(123,188,255,0.34)',
      'box-shadow:0 24px 64px rgba(0,0,0,0.45)',
      'color:#eef5ff',
      'text-align:left',
    ].join(';');

    const eyebrow = document.createElement('div');
    eyebrow.textContent = 'НОВЫЙ ИНСТРУМЕНТ';
    eyebrow.style.cssText = 'font-size:11px;font-weight:800;letter-spacing:.12em;color:#7bbcff;';

    const title = document.createElement('div');
    title.textContent = 'Автоматизация открыта';
    title.style.cssText = 'margin-top:10px;font-size:30px;font-weight:800;line-height:1.1;';

    const body = document.createElement('div');
    body.style.cssText = 'margin-top:14px;font-size:15px;line-height:1.6;color:#c9d7ea;';
    body.textContent = 'Теперь можно запускать бой по скрипту. На следующем уровне Лира уже получит стартовый шаблон правил, и ты сможешь ускорять рутину вместо ручного кликанья.';

    const footer = document.createElement('div');
    footer.style.cssText = 'margin-top:22px;display:flex;justify-content:flex-end;';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Продолжить';
    button.style.cssText = 'padding:11px 18px;border:none;border-radius:10px;background:#2f8cff;color:#fff;font-size:14px;font-weight:700;cursor:pointer;';
    button.addEventListener('click', () => {
      overlay.remove();
      resolve();
    });

    footer.appendChild(button);
    panel.append(eyebrow, title, body, footer);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
  });
}
