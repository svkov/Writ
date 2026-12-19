import { expect, it } from 'vitest';
import { createBasicAttackScript } from '../core/ruleTemplates';
import { OrderHistory } from '../edition/orderHistory';
import { addQuickRule } from '../edition/quickRules';

it('undoes a batch as one operation, keeps snapshots and drops stale redo after another edit', () => {
  const history = new OrderHistory();
  const base = createBasicAttackScript();
  const batch = addQuickRule(addQuickRule(base, 'precise_shot'), 'volley');
  history.sync(base);
  history.push(batch);
  history.push(batch);
  const old = history.move(-1)!;
  expect(old).toEqual(base);
  old.rules.length = 0;
  expect(history.move(-1)).toBeUndefined();
  expect(history.move(1)).toEqual(batch);
  expect(history.move(-1)).toEqual(base);
  history.push(addQuickRule(base, 'volley'));
  expect(history.canRedo).toBe(false);
  history.sync(base);
  expect(history.canUndo).toBe(false);
});

it('retains the last 40 states for each hero independently', () => {
  const archer = new OrderHistory();
  const healer = new OrderHistory();
  const base = createBasicAttackScript();
  archer.sync(base);
  healer.sync(base);
  for (let i = 1; i <= 50; i++) {
    const script = structuredClone(base);
    script.rules[0].label = String(i);
    archer.push(script);
  }
  for (let i = 49; i >= 11; i--) expect(archer.move(-1)?.rules[0].label).toBe(String(i));
  expect(archer.canUndo).toBe(false);
  expect(archer.canRedo).toBe(true);
  expect(healer.canUndo || healer.canRedo).toBe(false);
});
