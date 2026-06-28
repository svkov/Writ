import {
  getConditionLabel,
  getActionLabel,
  getRuleLabel,
  getRuleConditions,
  isParallelScript,
  isPriorityScript,
  normalizeCharacterScript,
} from '../core/scriptEngine';
import type { ActionArbitrationReason, CharacterScriptInput, RejectedCandidateDebug, Rule } from '../core/scriptEngine';
import { createReadonlyPriorityRow } from './scriptEditorControls';
import { text, textf } from '../content/texts';

export function getArbitrationReasonLabel(reason: ActionArbitrationReason): string {
  const labels: Record<ActionArbitrationReason, string> = {
    selected: text('editor.arbitrationReason.selected'),
    wait_fallback: text('editor.arbitrationReason.waitFallback'),
    skill_unavailable: text('editor.arbitrationReason.skillUnavailable'),
    skill_on_cooldown: text('editor.arbitrationReason.skillCooldown'),
    no_valid_target: text('editor.arbitrationReason.noTarget'),
    basic_attack_on_cooldown: text('editor.arbitrationReason.attackCooldown'),
    switch_target_unsupported_v3: text('editor.arbitrationReason.switchTargetUnsupported'),
    higher_priority_action: text('editor.arbitrationReason.higherPriority'),
    same_rank_tie_by_rule_order: text('editor.arbitrationReason.sameRank'),
  };
  return labels[reason];
}

function renderRuleFlow(rules: Rule[], container: HTMLElement, charId: string | undefined, independent: boolean): void {
  if (rules.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#555;font-size:12px;text-align:center;padding:16px;';
    empty.textContent = text('editor.flow.emptyActions');
    empty.dataset.textId = 'editor.flow.emptyActions';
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
    ruleRow.dataset.ruleLabel = ruleLabel;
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
      `<div data-text-id="editor.flow.if" style="color:#5b8db8;font-size:9px;letter-spacing:.5px;margin-bottom:2px;">${text('editor.flow.if')}</div>` +
      condLabel;

    const yesArrow = document.createElement('div');
    yesArrow.className = 'flow-yes';
    yesArrow.style.cssText =
      'display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'font-size:9px;color:#444;line-height:1.1;transition:color .15s;gap:1px;';
    yesArrow.innerHTML = `<span>─</span><span data-text-id="editor.flow.yes">${text('editor.flow.yes')}</span><span>→</span>`;

    const actBlock = document.createElement('div');
    actBlock.className = 'flow-act';
    actBlock.style.cssText =
      'padding:5px 7px;border-radius:4px;font-size:11px;line-height:1.3;' +
      'background:#1a2a1a;border:1.5px solid #1e3a1e;' +
      'transition:border-color .15s,background .15s;';
    actBlock.innerHTML =
      `<div data-text-id="editor.flow.then" style="color:#5baa7a;font-size:9px;letter-spacing:.5px;margin-bottom:2px;">${text('editor.flow.then')}</div>` +
      actLabel;

    ruleRow.appendChild(condBlock);
    ruleRow.appendChild(yesArrow);
    ruleRow.appendChild(actBlock);
    container.appendChild(ruleRow);

    const rejectNote = document.createElement('div');
    rejectNote.className = 'flow-reject-note';
    rejectNote.style.cssText =
      'grid-column:1 / -1;min-height:28px;margin-top:4px;padding:5px 7px;border-radius:6px;' +
      'box-sizing:border-box;background:transparent;border:1px solid transparent;color:#f2d38b;' +
      'font-size:10px;line-height:1.35;opacity:0;transition:opacity .12s;' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    ruleRow.appendChild(rejectNote);

    if (!independent && idx < rules.length - 1) {
      const connector = document.createElement('div');
      connector.className = 'flow-no';
      connector.dataset.afterRuleId = rule.id;
      connector.style.cssText =
        'padding:1px 0 1px 14px;display:flex;align-items:center;transition:color .15s;';
      connector.innerHTML = `<span style="color:#333;font-size:10px;line-height:1;">│ ${text('editor.flow.no')} ↓</span>`;
      container.appendChild(connector);
    }
  });
}

export function renderFlowDiagram(scriptInput: CharacterScriptInput, container: HTMLElement, charId?: string): void {
  container.innerHTML = '';
  const script = normalizeCharacterScript(scriptInput);
  const independent = isParallelScript(script);

  if (!independent) {
    const compat = document.createElement('div');
    compat.dataset.compatFlow = 'true';
    compat.style.cssText = 'margin-bottom:8px;padding:7px 9px;border-radius:8px;background:#2a2417;border:1px solid #775f2b;color:#f0c36a;font-size:11px;line-height:1.35;';
    compat.textContent = text('editor.flow.compat');
    compat.dataset.textId = 'editor.flow.compat';
    container.appendChild(compat);
  }

  if (isPriorityScript(script)) {
    const explanation = document.createElement('div');
    explanation.dataset.flowExplanation = 'true';
    explanation.style.cssText =
      'display:flex;flex-direction:column;gap:4px;margin-bottom:10px;padding:9px 10px;' +
      'min-height:116px;box-sizing:border-box;border-radius:8px;background:#121924;' +
      'border:1px solid #304866;color:#cbd7e8;font-size:11px;line-height:1.4;overflow:hidden;';
    explanation.innerHTML = `
      <div data-flow-priority-explanation data-text-id="editor.flow.priority.pending">${text('editor.flow.priority.pending')}</div>
      <div data-flow-rule-explanation data-text-id="${independent ? 'editor.flow.rule.parallel' : 'editor.flow.rule.legacy'}">${independent ? text('editor.flow.rule.parallel') : text('editor.flow.rule.legacy')}</div>
      <div data-flow-rejected-list="true" style="min-height:40px;margin-top:4px;display:flex;flex-direction:column;gap:2px;font-size:10px;color:#f2d38b;line-height:1.35;opacity:0;overflow:hidden;"></div>
    `;
    container.appendChild(explanation);

    const prioritySection = document.createElement('div');
    prioritySection.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-bottom:12px;';

    const sectionTitle = document.createElement('div');
    sectionTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8ab4d8;';
    sectionTitle.textContent = text('editor.flow.priorityTitle');
    sectionTitle.dataset.textId = 'editor.flow.priorityTitle';
    prioritySection.appendChild(sectionTitle);

    if (script.targetPriorities.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'color:#666;font-size:12px;padding:10px 12px;border:1px dashed #34495e;border-radius:8px;';
      empty.textContent = text('editor.flow.priorityEmpty');
      empty.dataset.textId = 'editor.flow.priorityEmpty';
      prioritySection.appendChild(empty);
    } else {
      script.targetPriorities.forEach((priority, index) => {
        prioritySection.appendChild(createReadonlyPriorityRow({ priority, index }));
      });
    }

    container.appendChild(prioritySection);
  }

  if (script.rules.length === 0 && !isPriorityScript(script)) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:#555;font-size:12px;text-align:center;padding:16px;';
    empty.textContent = text('editor.flow.emptyRules');
    empty.dataset.textId = 'editor.flow.emptyRules';
    container.appendChild(empty);
    return;
  }

  renderRuleFlow(script.rules, container, charId, independent);
}

export function updateFlowExecutionExplanation(
  container: HTMLElement,
  details: {
    selectedPriorityId: string | null;
    activeRuleId: string | null;
    targetName?: string | null;
    running: boolean;
    matchedRuleIds?: string[];
    rejectedCandidates?: RejectedCandidateDebug[];
    arbitrationReason?: ActionArbitrationReason | null;
  },
): void {
  const panel = container.querySelector<HTMLElement>('[data-flow-explanation="true"]');
  if (!panel) return;

  const priorityLine = panel.querySelector<HTMLElement>('[data-flow-priority-explanation]');
  const ruleLine = panel.querySelector<HTMLElement>('[data-flow-rule-explanation]');
  const priorityRow = details.selectedPriorityId
    ? container.querySelector<HTMLElement>(`.flow-priority[data-priority-id="${details.selectedPriorityId}"]`)
    : null;
  const ruleRow = details.activeRuleId
    ? container.querySelector<HTMLElement>(`.flow-rule[data-rule-id="${details.activeRuleId}"]`)
    : null;

  if (priorityLine) {
    if (!details.running) {
      priorityLine.textContent = text('editor.flow.priorityStopped');
    } else if (priorityRow) {
      const label = priorityRow.dataset.priorityLabel ?? priorityRow.textContent?.trim() ?? text('editor.flow.priorityFallbackLabel');
      priorityLine.textContent = textf('editor.flow.prioritySelected', { label, target: details.targetName ?? undefined });
    } else {
      priorityLine.textContent = textf('editor.flow.priorityFallbackTarget', { target: details.targetName ?? undefined });
    }
  }

  if (ruleLine) {
    if (!details.running) {
      ruleLine.textContent = text('editor.flow.ruleStopped');
    } else if (ruleRow) {
      const label = ruleRow.dataset.ruleLabel ?? ruleRow.textContent?.trim() ?? text('editor.flow.ruleSelectedFallbackLabel');
      const matchedCount = details.matchedRuleIds?.length;
      const rejected = details.rejectedCandidates?.length ?? 0;
      const reason = details.arbitrationReason ? getArbitrationReasonLabel(details.arbitrationReason) : undefined;
      ruleLine.textContent = textf('editor.flow.ruleSelected', {
        label,
        reason,
        matched: matchedCount,
        rejected,
      });
    } else {
      const matchedCount = details.matchedRuleIds?.length ?? 0;
      ruleLine.textContent = matchedCount > 0
        ? textf('editor.flow.ruleNoExecutable', { count: matchedCount })
        : text('editor.flow.ruleNoMatch');
    }
  }

  let rejectedList = panel.querySelector<HTMLElement>('[data-flow-rejected-list]');
  if (!rejectedList) {
    rejectedList = document.createElement('div');
    rejectedList.dataset.flowRejectedList = 'true';
    rejectedList.style.cssText = 'min-height:40px;margin-top:4px;display:flex;flex-direction:column;gap:2px;font-size:10px;color:#f2d38b;line-height:1.35;opacity:0;overflow:hidden;';
    panel.appendChild(rejectedList);
  }
  rejectedList.innerHTML = '';
  rejectedList.style.opacity = '0';

  const rejectedCandidates = details.rejectedCandidates ?? [];
  if (rejectedCandidates.length > 0 && details.running) {
    rejectedList.style.opacity = '1';
    rejectedList.innerHTML = `<div data-text-id="editor.flow.rejectedTitle" style="font-weight:bold;color:#c6922b;margin-bottom:2px;">${text('editor.flow.rejectedTitle')}</div>`;
    rejectedCandidates.forEach(candidate => {
      const ruleLabelEl = container.querySelector<HTMLElement>(`.flow-rule[data-rule-id="${candidate.ruleId}"]`);
      const ruleLabel = ruleLabelEl?.dataset.ruleLabel ?? text('editor.flow.ruleSelectedFallbackLabel');
      const item = document.createElement('div');
      item.textContent = textf('editor.flow.rejectedItem', {
        label: ruleLabel,
        reason: getArbitrationReasonLabel(candidate.reason),
      });
      rejectedList.appendChild(item);
    });
  }
}
