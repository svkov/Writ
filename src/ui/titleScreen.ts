import { Application, Container, Graphics } from 'pixi.js';
import { setText, type TextId } from '../content/texts';
import { getTitleMenuActions, TitleAction } from '../core/titleFlow';
import { CharacterRenderer } from '../render/characterRenderer';

interface TitleScreenOptions {
  hasSavedProfile: boolean;
}

class TitleBackdrop {
  private root = new Container();
  private floor = new Graphics();
  private haze = new Graphics();
  private heroes = [
    new CharacterRenderer(168, 168, 'archer', 'player'),
    new CharacterRenderer(168, 168, 'healer', 'player'),
    new CharacterRenderer(182, 182, 'paladin', 'player'),
  ];
  private archerBeat = 1.8;
  private healerBeat = 2.7;
  private paladinBeat = 3.4;

  constructor(private app: Application) {
    this.root.addChild(this.haze, this.floor);
    this.heroes.forEach(hero => this.root.addChild(hero.container));
    this.layout();
    this.app.stage.addChild(this.root);
    this.app.ticker.add(this.update);
    window.addEventListener('resize', this.layout);
  }

  destroy() {
    window.removeEventListener('resize', this.layout);
    this.app.ticker.remove(this.update);
    this.root.removeFromParent();
    this.floor.destroy();
    this.haze.destroy();
    this.heroes.forEach(hero => hero.destroy());
    this.root.destroy({ children: true });
  }

  private layout = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.drawBackground(width, height);

    const baseY = Math.max(260, height * 0.68);
    const spacing = Math.min(180, width * 0.14);
    const centerX = width * 0.72;

    this.heroes[0].container.x = centerX - spacing;
    this.heroes[1].container.x = centerX;
    this.heroes[2].container.x = centerX + spacing;

    this.heroes[0].container.y = baseY - 150;
    this.heroes[1].container.y = baseY - 158;
    this.heroes[2].container.y = baseY - 164;
  };

  private drawBackground(width: number, height: number) {
    this.haze.clear();
    this.haze.circle(width * 0.75, height * 0.28, Math.max(180, width * 0.12)).fill({ color: 0x55b7ff, alpha: 0.16 });
    this.haze.circle(width * 0.58, height * 0.2, Math.max(130, width * 0.09)).fill({ color: 0x6de1b8, alpha: 0.12 });
    this.haze.circle(width * 0.85, height * 0.46, Math.max(150, width * 0.1)).fill({ color: 0xf2c56d, alpha: 0.1 });

    this.floor.clear();
    this.floor.ellipse(width * 0.72, height * 0.82, Math.max(220, width * 0.22), Math.max(44, height * 0.05))
      .fill({ color: 0x03060c, alpha: 0.6 });
    this.floor.roundRect(width * 0.42, height * 0.72, width * 0.48, Math.max(120, height * 0.18), 48)
      .fill({ color: 0x0d1621, alpha: 0.35 });
  }

  private update = (ticker: { deltaMS: number }) => {
    const delta = ticker.deltaMS / 1000;
    this.heroes.forEach(hero => hero.update(delta));

    this.archerBeat -= delta;
    this.healerBeat -= delta;
    this.paladinBeat -= delta;

    if (this.archerBeat <= 0) {
      this.heroes[0].setState('attack');
      this.archerBeat = 3.2;
    }
    if (this.healerBeat <= 0) {
      this.heroes[1].setState('spell');
      this.healerBeat = 4.5;
    }
    if (this.paladinBeat <= 0) {
      this.heroes[2].setState('attack');
      this.paladinBeat = 5.8;
    }
  };
}

export function showTitleScreen(app: Application, options: TitleScreenOptions): Promise<TitleAction> {
  return new Promise(resolve => {
    const backdrop = new TitleBackdrop(app);
    const actions = getTitleMenuActions(options.hasSavedProfile);
    let settled = false;

    const overlay = document.createElement('div');
    overlay.dataset.titleScreen = 'true';
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:450',
      'display:flex',
      'align-items:stretch',
      'justify-content:flex-start',
      'pointer-events:none',
      'background:linear-gradient(120deg, #070b12 0%, rgba(8,13,21,0.98) 48%, rgba(8,13,21,0.82) 100%)',
      'color:#f6fbff',
      'font-family:Georgia, "Times New Roman", serif',
    ].join(';');

    const surface = document.createElement('div');
    surface.style.cssText = [
      'pointer-events:auto',
      'width:min(560px,100%)',
      'padding:48px 28px 32px',
      'display:flex',
      'flex-direction:column',
      'justify-content:space-between',
      'gap:28px',
    ].join(';');
    overlay.appendChild(surface);

    const heroRail = document.createElement('div');
    heroRail.style.cssText = 'display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;pointer-events:none;';
    const titleHeroes: Array<{ charId: string; nameId: TextId; lineId: TextId }> = [
      { charId: 'archer', nameId: 'title.hero.archer.name', lineId: 'title.hero.archer.line' },
      { charId: 'healer', nameId: 'title.hero.healer.name', lineId: 'title.hero.healer.line' },
      { charId: 'paladin', nameId: 'title.hero.paladin.name', lineId: 'title.hero.paladin.line' },
    ];
    titleHeroes.forEach(({ charId, nameId, lineId }) => {
      const chip = document.createElement('div');
      chip.setAttribute('data-title-hero', charId);
      chip.style.cssText = [
        'padding:9px 11px',
        'border-radius:12px',
        'background:rgba(13,21,33,0.72)',
        'border:1px solid rgba(255,255,255,0.08)',
        'min-width:118px',
      ].join(';');
      const name = document.createElement('div');
      setText(name, nameId);
      name.style.cssText = 'font-size:13px;font-weight:700;letter-spacing:.04em;';
      const line = document.createElement('div');
      setText(line, lineId);
      line.style.cssText = 'font-size:11px;color:#8fb5d8;line-height:1.45;margin-top:4px;';
      chip.append(name, line);
      heroRail.appendChild(chip);
    });
    surface.appendChild(heroRail);

    const mainBlock = document.createElement('div');
    mainBlock.style.cssText = 'display:flex;flex-direction:column;gap:18px;max-width:460px;pointer-events:none;';

    const eyebrow = document.createElement('div');
    setText(eyebrow, 'title.eyebrow');
    eyebrow.style.cssText = 'font-size:12px;letter-spacing:.28em;color:#7bb8f0;font-family:system-ui,-apple-system,sans-serif;font-weight:700;';
    mainBlock.appendChild(eyebrow);

    const logo = document.createElement('div');
    logo.dataset.titleLogo = 'true';
    setText(logo, 'title.logo');
    logo.style.cssText = [
      'font-size:clamp(64px,12vw,132px)',
      'font-weight:700',
      'line-height:0.92',
      'letter-spacing:.12em',
      'color:#f5e5b0',
      'text-shadow:0 0 28px rgba(241,196,106,0.18), 0 10px 28px rgba(0,0,0,0.34)',
    ].join(';');
    mainBlock.appendChild(logo);

    const oneLiner = document.createElement('div');
    oneLiner.dataset.titleOneliner = 'true';
    setText(oneLiner, 'title.oneLiner');
    oneLiner.style.cssText = 'font-size:20px;line-height:1.5;color:#e8f1fb;max-width:28ch;';
    mainBlock.appendChild(oneLiner);

    const subline = document.createElement('div');
    setText(subline, 'title.subline');
    subline.style.cssText = 'font-size:13px;line-height:1.65;color:#91a9c6;font-family:system-ui,-apple-system,sans-serif;max-width:42ch;';
    mainBlock.appendChild(subline);

    surface.appendChild(mainBlock);

    const menu = document.createElement('div');
    menu.style.cssText = 'display:flex;flex-direction:column;gap:12px;max-width:420px;position:relative;z-index:5;pointer-events:auto;';

    const resolveAction = (action: TitleAction) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      backdrop.destroy();
      overlay.remove();
      resolve(action);
    };

    const observer = new MutationObserver(() => {
      const prepVisible = document.querySelector('[data-prep-threats="true"]');
      const workshopVisible = document.querySelector('[data-workshop-hero="true"], [data-workshop-tab]');
      const battleVisible = document.getElementById('bottom-bar')?.classList.contains('battle-mode');
      if (prepVisible || workshopVisible || battleVisible) {
        resolveAction('continue');
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

    actions.forEach(action => {
      const button = document.createElement('button');
      button.dataset.titleAction = action.id;
      button.textContent = action.label;
      button.style.cssText = [
        'border:none',
        'border-radius:18px',
        'padding:16px 18px',
        'text-align:left',
        'cursor:pointer',
        'display:flex',
        'flex-direction:column',
        'gap:6px',
        'position:relative',
        'z-index:6',
        'transition:transform .12s ease, box-shadow .12s ease, border-color .12s ease',
        action.primary
          ? 'background:linear-gradient(135deg,#f1c46a,#f4d990);color:#151b24;box-shadow:0 18px 36px rgba(0,0,0,0.24);'
          : 'background:rgba(16,24,38,0.82);color:#eef6ff;border:1px solid rgba(145,170,198,0.18);',
        'font-family:system-ui,-apple-system,sans-serif',
      ].join(';');
      button.addEventListener('mouseenter', () => {
        button.style.transform = 'translateY(-2px)';
      });
      button.addEventListener('mouseleave', () => {
        button.style.transform = 'translateY(0)';
      });
      button.addEventListener('click', () => resolveAction(action.id));

      const label = document.createElement('span');
      label.textContent = action.label;
      label.dataset.textId = action.labelTextId;
      label.style.cssText = 'font-size:17px;font-weight:800;';
      const hint = document.createElement('span');
      hint.textContent = action.hint;
      hint.dataset.textId = action.hintTextId;
      hint.style.cssText = `font-size:12px;line-height:1.5;opacity:${action.primary ? '0.8' : '0.74'};`;
      button.append(label, hint);
      menu.appendChild(button);
    });
    surface.appendChild(menu);

    document.body.appendChild(overlay);
  });
}
