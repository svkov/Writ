import { CONDITION_OPTIONS, ACTION_OPTIONS, ScriptRuleConfig } from '../core/scriptEngine';

export function renderFlowDiagram(rules: ScriptRuleConfig[], container: HTMLElement): void {
  container.innerHTML = '';

  if (rules.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#555;font-size:12px;text-align:center;padding:16px;';
    empty.textContent = 'Нет правил';
    container.appendChild(empty);
    return;
  }

  let unreachableFrom = -1;
  for (let i = 0; i < rules.length - 1; i++) {
    if (rules[i].condition.type === 'always') {
      unreachableFrom = i + 1;
      break;
    }
  }

  rules.forEach((rule, idx) => {
    const condLabel = CONDITION_OPTIONS.find(
      o => o.condition.type === rule.condition.type && o.condition.value === rule.condition.value
    )?.label ?? rule.condition.type;

    const actLabel = ACTION_OPTIONS.find(
      o => o.action.type === rule.action.type && o.action.value === rule.action.value
    )?.label ?? rule.action.type;

    const unreachable = unreachableFrom >= 0 && idx >= unreachableFrom;
    const condBorder  = unreachable ? '#6e2020' : '#2c3e50';
    const actBorder   = unreachable ? '#6e2020' : '#1e3a1e';

    const ruleRow = document.createElement('div');
    ruleRow.className = 'flow-rule';
    ruleRow.dataset.ruleId = rule.id;
    if (unreachable) ruleRow.dataset.unreachable = 'true';
    ruleRow.style.cssText =
      'display:grid;grid-template-columns:1fr 26px 1fr;align-items:stretch;gap:3px;';

    const condBlock = document.createElement('div');
    condBlock.className = 'flow-cond';
    condBlock.style.cssText =
      'padding:5px 7px;border-radius:4px;font-size:11px;line-height:1.3;' +
      `background:#1a2233;border:1.5px solid ${condBorder};` +
      (unreachable ? 'border-style:dashed;' : '') +
      'transition:border-color .15s,background .15s;';
    condBlock.innerHTML =
      `<div style="color:#5b8db8;font-size:9px;letter-spacing:.5px;margin-bottom:2px;">ЕСЛИ</div>` +
      condLabel +
      (unreachable ? ' <span title="Это правило недостижимо: выше есть правило «Всегда»" style="cursor:help;">🚫</span>' : '');

    const yesArrow = document.createElement('div');
    yesArrow.className = 'flow-yes';
    yesArrow.style.cssText =
      'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'font-size:9px;color:#444;line-height:1.1;transition:color .15s;gap:1px;';
    yesArrow.innerHTML = '<span>─</span><span>ДА</span><span>→</span>';

    const actBlock = document.createElement('div');
    actBlock.className = 'flow-act';
    actBlock.style.cssText =
      'padding:5px 7px;border-radius:4px;font-size:11px;line-height:1.3;' +
      `background:#1a2a1a;border:1.5px solid ${actBorder};` +
      (unreachable ? 'border-style:dashed;' : '') +
      'transition:border-color .15s,background .15s;';
    actBlock.innerHTML =
      `<div style="color:#5baa7a;font-size:9px;letter-spacing:.5px;margin-bottom:2px;">ТОГДА</div>` +
      actLabel;

    ruleRow.appendChild(condBlock);
    ruleRow.appendChild(yesArrow);
    ruleRow.appendChild(actBlock);
    container.appendChild(ruleRow);

    if (idx < rules.length - 1) {
      const connector = document.createElement('div');
      connector.className = 'flow-no';
      connector.dataset.afterRuleId = rule.id;
      connector.style.cssText =
        'padding:1px 0 1px 14px;display:flex;align-items:center;transition:color .15s;';
      connector.innerHTML = '<span style="color:#333;font-size:10px;line-height:1;">│ НЕТ ↓</span>';
      container.appendChild(connector);
    }
  });
}
