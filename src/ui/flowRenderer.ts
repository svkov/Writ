import {
  getConditionLabel,
  getActionLabel,
  getRuleLabel,
  getRuleConditions,
  getTargetPriorityLabel,
  isPriorityScript,
  normalizeCharacterScript,
} from '../core/scriptEngine';
import type { CharacterScriptInput, Rule } from '../core/scriptEngine';

function renderRuleFlow(rules: Rule[], container: HTMLElement, charId?: string): void {
  if (rules.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#555;font-size:12px;text-align:center;padding:16px;';
    empty.textContent = 'Нет действий';
    container.appendChild(empty);
    return;
  }

  rules.forEach((rule, idx) => {
    const condLabel = getRuleConditions(rule).map(condition => getConditionLabel(condition, charId)).join('<br><span style="color:#5b8db8">И</span> ');
    const actLabel  = getActionLabel(rule.action, charId);
    const ruleLabel = getRuleLabel(rule, charId);

    const ruleRow = document.createElement('div');
    ruleRow.className = 'flow-rule';
    ruleRow.dataset.ruleId = rule.id;
    ruleRow.style.cssText =
      'display:grid;grid-template-columns:1fr 26px 1fr;align-items:stretch;gap:3px;position:relative;padding-top:17px;';

    const title = document.createElement('div');
    title.className = 'flow-rule-title';
    title.textContent = ruleLabel;
    title.style.cssText =
      'position:absolute;top:0;left:0;right:0;color:#aaa;font-size:10px;font-weight:bold;' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;';
    ruleRow.appendChild(title);

    const condBlock = document.createElement('div');
    condBlock.className = 'flow-cond';
    condBlock.style.cssText =
      'padding:5px 7px;border-radius:4px;font-size:11px;line-height:1.3;' +
      'background:#1a2233;border:1.5px solid #2c3e50;' +
      'transition:border-color .15s,background .15s;';
    condBlock.innerHTML =
      `<div style="color:#5b8db8;font-size:9px;letter-spacing:.5px;margin-bottom:2px;">ЕСЛИ</div>` +
      condLabel;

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
      'background:#1a2a1a;border:1.5px solid #1e3a1e;' +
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

export function renderFlowDiagram(scriptInput: CharacterScriptInput, container: HTMLElement, charId?: string): void {
  container.innerHTML = '';
  const script = normalizeCharacterScript(scriptInput);

  if (isPriorityScript(script)) {
    const prioritySection = document.createElement('div');
    prioritySection.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-bottom:12px;';

    const sectionTitle = document.createElement('div');
    sectionTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8ab4d8;';
    sectionTitle.textContent = 'ПРИОРИТЕТ АТАКИ';
    prioritySection.appendChild(sectionTitle);

    if (script.targetPriorities.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'color:#666;font-size:12px;padding:10px 12px;border:1px dashed #34495e;border-radius:8px;';
      empty.textContent = 'Будет использован любой живой враг.';
      prioritySection.appendChild(empty);
    } else {
      script.targetPriorities.forEach((priority, index) => {
        const row = document.createElement('div');
        row.className = 'flow-priority';
        row.dataset.priorityId = priority.id;
        row.style.cssText =
          'display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;' +
          'background:#1b2334;border:1.5px solid #324562;transition:border-color .15s,background .15s;';

        const badge = document.createElement('span');
        badge.style.cssText = 'min-width:28px;color:#8fd3ff;font-size:11px;font-weight:bold;';
        badge.textContent = `P${index + 1}`;

        const text = document.createElement('span');
        text.style.cssText = 'color:#dce6f4;font-size:12px;';
        text.textContent = getTargetPriorityLabel(priority, index);

        row.append(badge, text);
        prioritySection.appendChild(row);
      });
    }

    container.appendChild(prioritySection);
  }

  if (script.rules.length === 0 && !isPriorityScript(script)) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#555;font-size:12px;text-align:center;padding:16px;';
    empty.textContent = 'Нет правил';
    container.appendChild(empty);
    return;
  }

  renderRuleFlow(script.rules, container, charId);
}
