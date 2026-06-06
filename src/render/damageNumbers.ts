import { Application, Text, TextStyle } from 'pixi.js';
import { DamageEvent } from '../core/battleSystem';

interface ActiveItem {
  text: Text;
  vy: number;
  life: number;
  maxLife: number;
}

const POOL_SIZE = 20;
const FLOAT_DURATION = 0.8;
const FLOAT_SPEED = 80; // пикселей в секунду вверх

export class DamageNumbers {
  private app: Application;
  private pool: Text[] = [];
  private active: ActiveItem[] = [];

  constructor(app: Application) {
    this.app = app;
    for (let i = 0; i < POOL_SIZE; i++) {
      const text = new Text({
        text: '',
        style: new TextStyle({
          fontFamily: 'Arial',
          fontSize: 18,
          fontWeight: 'bold',
          fill: '#ffffff',
          dropShadow: true,
          dropShadowColor: '#000000',
          dropShadowDistance: 1,
        }),
      });
      text.visible = false;
      this.pool.push(text);
    }
  }

  spawn(event: DamageEvent) {
    const text = this.pool.pop();
    if (!text) return;

    let color: string;
    let prefix: string;
    if (event.type === 'heal') {
      color = '#2ecc71';
      prefix = '+';
    } else if (event.faction === 'player') {
      color = '#e67e22'; // оранжевый — урон по герою
      prefix = '-';
    } else {
      color = '#e74c3c'; // красный — урон по врагу
      prefix = '-';
    }

    text.style.fill = color;
    text.text = `${prefix}${event.amount}`;
    text.x = event.x - text.width / 2;
    text.y = event.y;
    text.alpha = 1;
    text.visible = true;

    // Добавляем в stage при первом появлении (всегда поверх entity graphics)
    if (!text.parent) {
      this.app.stage.addChild(text);
    } else {
      this.app.stage.setChildIndex(text, this.app.stage.children.length - 1);
    }

    this.active.push({ text, vy: FLOAT_SPEED, life: FLOAT_DURATION, maxLife: FLOAT_DURATION });
  }

  reset() {
    for (const item of this.active) {
      item.text.visible = false;
      this.pool.push(item.text);
    }
    this.active = [];
  }

  update(deltaTime: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i];
      item.life -= deltaTime;
      item.text.y -= item.vy * deltaTime;
      item.text.alpha = Math.max(0, item.life / item.maxLife);

      if (item.life <= 0) {
        item.text.visible = false;
        this.active.splice(i, 1);
        this.pool.push(item.text);
      }
    }
  }
}
