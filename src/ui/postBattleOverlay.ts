import { getPostBattleConfirmHintCopy } from '../core/hotkeys';
import type { RewardSummaryViewModel } from '../core/postBattleRewards';
import { text, textf } from '../content/texts';
import { renderLootChoices } from './lootScreen';

interface PostBattleOverlayArgs {
  viewModel: RewardSummaryViewModel;
  onPrimary?: (result: PostBattleOverlayResult) => Promise<void>;
  onReplay?: () => Promise<void>;
}

interface PostBattleOverlayResult {
  lootChoice: string | null;
}

type DetailKey = 'summary' | 'stats';
type OverlayStage = 'celebration' | 'result';

const CARD_STYLE = 'padding:16px;border-radius:16px;background:#121822;border:1px solid #2e394b;display:flex;flex-direction:column;gap:10px;';
const CARD_TITLE_STYLE = 'font-size:11px;font-weight:800;letter-spacing:.08em;color:#8fb2d9;';

export function showPostBattleOverlay(args: PostBattleOverlayArgs): Promise<PostBattleOverlayResult> {
  return new Promise((resolve) => {
    const viewModel = args.viewModel;
    const overlay = document.getElementById('result-overlay');
    const box = document.getElementById('result-box');
    if (!overlay || !box) {
      resolve({ lootChoice: null });
      return;
    }
    const overlayEl = overlay;
    const boxEl = box;

    let activeDetail: DetailKey = 'summary';
    let stage: OverlayStage = viewModel.celebration ? 'celebration' : 'result';
    let lootChoice: string | null = viewModel.loot.selectedItemId;
    let keyboardConfirmUnlockedAt = 0;

    const cleanup = () => {
      window.removeEventListener('keydown', handleKeydown);
      overlayEl.style.display = 'none';
    };

    const finishPrimary = async () => {
      const result = { lootChoice };
      cleanup();
      await args.onPrimary?.(result);
      resolve(result);
    };

    const skipCelebration = () => {
      if (stage !== 'celebration') return;
      stage = 'result';
      render();
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (overlayEl.style.display !== 'flex') return;
      if ((event.target as HTMLElement | null)?.matches('input, textarea, select')) return;
      if (stage === 'celebration' && (event.code === 'Space' || event.code === 'Enter' || event.code === 'Escape')) {
        event.preventDefault();
        skipCelebration();
        return;
      }
      if (event.code === 'Escape' && activeDetail === 'stats') {
        event.preventDefault();
        activeDetail = 'summary';
        render();
        return;
      }
      if ((event.code === 'Space' || event.code === 'Enter') && performance.now() >= keyboardConfirmUnlockedAt) {
        event.preventDefault();
        void finishPrimary();
      }
    };

    function formatDuration(elapsedSec: number): string {
      const minutes = Math.floor(elapsedSec / 60);
      const seconds = String(elapsedSec % 60).padStart(2, '0');
      return `${minutes}:${seconds}`;
    }

    function createCard(titleText: string, cardId: string): HTMLElement {
      const card = document.createElement('section');
      card.dataset.postbattleCard = cardId;
      card.style.cssText = CARD_STYLE;

      const title = document.createElement('div');
      title.style.cssText = CARD_TITLE_STYLE;
      title.textContent = titleText;
      card.appendChild(title);
      return card;
    }

    function buildGrowthCard(): HTMLElement {
      const card = createCard(
        viewModel.outcome === 'victory' ? text('result.card.growthVictory') : text('result.card.growthDefeat'),
        'growth',
      );

      const rewardLine = document.createElement('div');
      rewardLine.style.cssText = 'font-size:14px;color:#eef5ff;line-height:1.6;';
      rewardLine.textContent = viewModel.rewards.xpLine;
      card.appendChild(rewardLine);

      const essenceLine = document.createElement('div');
      essenceLine.style.cssText = 'font-size:14px;color:#eef5ff;line-height:1.6;';
      essenceLine.textContent = viewModel.rewards.essenceLine;
      card.appendChild(essenceLine);

      const growth = viewModel.growth;
      if (!growth.hasEntries) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:13px;color:#9fb2c9;line-height:1.55;';
        empty.textContent = growth.emptyText;
        card.appendChild(empty);
        return card;
      }

      if (growth.automationUnlockedText) {
        const unlock = document.createElement('div');
        unlock.style.cssText = 'font-size:13px;color:#9fd0ff;line-height:1.55;';
        unlock.textContent = growth.automationUnlockedText;
        card.appendChild(unlock);
      }

      growth.levelUpLines.forEach((line) => {
        const row = document.createElement('div');
        row.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.55;';
        row.textContent = line;
        card.appendChild(row);
      });

      growth.unlockedCharLines.forEach((line) => {
        const row = document.createElement('div');
        row.style.cssText = 'font-size:13px;color:#dce6f4;line-height:1.55;';
        row.textContent = line;
        card.appendChild(row);
      });

      return card;
    }

    function buildLootCard(): HTMLElement {
      const card = createCard(text('result.card.loot'), 'loot');

      if (viewModel.loot.mode === 'auto_granted') {
        const line = document.createElement('div');
        line.style.cssText = 'font-size:14px;color:#eef5ff;line-height:1.6;';
        line.textContent = viewModel.loot.grantedItems.map((item) => item.name).join(', ');
        card.appendChild(line);
      } else if (viewModel.loot.mode === 'choice') {
        const hint = document.createElement('div');
        hint.style.cssText = 'font-size:13px;color:#cfd8e6;line-height:1.55;';
        hint.textContent = viewModel.loot.choiceHint;
        card.appendChild(hint);

        const grid = document.createElement('div');
        renderLootChoices(grid, viewModel.loot.choiceItems, lootChoice, (itemId) => {
          lootChoice = itemId;
          render();
        });
        card.appendChild(grid);
      } else {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:13px;color:#9fb2c9;line-height:1.55;';
        empty.textContent = viewModel.loot.emptyText;
        card.appendChild(empty);
      }

      return card;
    }

    function buildObjectivesCard(): HTMLElement {
      const card = createCard(text('result.card.objectives'), 'objectives');

      if (viewModel.objectives.rows.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:13px;color:#9fb2c9;line-height:1.55;';
        empty.textContent = viewModel.objectives.emptyText;
        card.appendChild(empty);
        return card;
      }

      viewModel.objectives.rows.forEach((objective) => {
        const row = document.createElement('div');
        row.dataset.objectiveId = objective.id;
        row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.06);';

        const left = document.createElement('div');
        const statusIcon = objective.status === 'completed' ? '✓' : objective.status === 'failed' ? '×' : '•';
        left.style.cssText = `font-size:13px;color:${objective.status === 'completed' ? '#7de0a2' : objective.status === 'failed' ? '#ff8c8c' : '#cfd8e6'};line-height:1.5;`;
        left.textContent = `${statusIcon} ${objective.description}`;

        const reward = document.createElement('div');
        reward.style.cssText = 'font-size:12px;color:#f1c40f;white-space:nowrap;';
        reward.textContent = objective.rewardText;

        row.append(left, reward);
        card.appendChild(row);
      });

      return card;
    }

    function buildNextStepCard(): HTMLElement {
      const card = createCard(text('result.card.nextStep'), 'next-step');
      const label = document.createElement('div');
      label.style.cssText = 'font-size:18px;font-weight:800;color:#eef6ff;';
      label.textContent = viewModel.nextStep.label;
      card.appendChild(label);

      const body = document.createElement('div');
      body.style.cssText = 'font-size:13px;color:#d7e1ef;line-height:1.6;';
      body.textContent = viewModel.nextStep.description;
      card.appendChild(body);

      const cta = document.createElement('div');
      cta.style.cssText = 'margin-top:auto;padding:10px 12px;border-radius:12px;background:rgba(47,140,255,0.14);border:1px solid rgba(111,180,255,0.34);font-size:12px;font-weight:700;color:#9fd0ff;';
      cta.textContent = viewModel.nextStep.ctaText;
      card.appendChild(cta);
      return card;
    }

    function buildSummaryContent(container: HTMLElement) {
      const meta = document.createElement('div');
      meta.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;';
      const chips = [
        viewModel.outcome === 'victory' ? text('result.outcome.victory') : text('result.outcome.defeat'),
        textf('result.time', { time: formatDuration(viewModel.elapsedSec) }),
        viewModel.partyHp
          ? textf('result.partyHp', { current: viewModel.partyHp.current, max: viewModel.partyHp.max })
          : null,
      ].filter(Boolean);
      chips.forEach((chipText) => {
        const chip = document.createElement('div');
        chip.style.cssText = 'padding:6px 10px;border-radius:999px;background:#161c27;border:1px solid #31394a;font-size:12px;color:#dce6f4;';
        chip.textContent = chipText;
        meta.appendChild(chip);
      });
      container.appendChild(meta);

      if (viewModel.summaryLines.length > 0) {
        const noteList = document.createElement('div');
        noteList.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:14px;';
        viewModel.summaryLines.forEach((line) => {
          const lineEl = document.createElement('div');
          lineEl.style.cssText = 'font-size:13px;line-height:1.55;color:#d7e1ef;';
          lineEl.textContent = line;
          noteList.appendChild(lineEl);
        });
        container.appendChild(noteList);
      }

      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;align-items:start;';
      grid.append(
        buildGrowthCard(),
        buildLootCard(),
        buildObjectivesCard(),
        buildNextStepCard(),
      );
      container.appendChild(grid);
    }

    function buildStatsContent(container: HTMLElement) {
      container.dataset.postbattleStats = 'true';
      const table = document.createElement('table');
      table.style.cssText = 'width:100%;border-collapse:collapse;font-size:13px;';
      table.innerHTML = `
        <thead>
          <tr>
            <th data-text-id="result.stats.hero" style="text-align:left;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">${text('result.stats.hero')}</th>
            <th data-text-id="result.stats.damage" style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">${text('result.stats.damage')}</th>
            <th data-text-id="result.stats.healing" style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">${text('result.stats.healing')}</th>
            <th data-text-id="result.stats.received" style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">${text('result.stats.received')}</th>
            <th data-text-id="result.stats.script" style="text-align:right;padding:6px 8px;color:#8fa2bb;border-bottom:1px solid rgba(255,255,255,0.08);">${text('result.stats.script')}</th>
          </tr>
        </thead>
      `;
      const body = document.createElement('tbody');
      viewModel.stats.forEach((entry) => {
        const row = document.createElement('tr');
        const scriptInfo = entry.scriptFirings > 0 || entry.scriptSilences > 0
          ? `${entry.scriptFirings}/${entry.scriptSilences}`
          : '—';
        row.innerHTML = `
          <td class="bstats-name" style="padding:8px;color:#eef5ff;font-weight:700;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.displayName}</td>
          <td style="padding:8px;text-align:right;color:#dce6f4;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.damageDealt || '—'}</td>
          <td style="padding:8px;text-align:right;color:#dce6f4;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.healingDone || '—'}</td>
          <td style="padding:8px;text-align:right;color:#dce6f4;border-bottom:1px solid rgba(255,255,255,0.04);">${entry.damageReceived || '—'}</td>
          <td class="bstats-script" style="padding:8px;text-align:right;color:#9fb2c9;border-bottom:1px solid rgba(255,255,255,0.04);">${scriptInfo}</td>
        `;
        body.appendChild(row);
      });
      table.appendChild(body);
      container.appendChild(table);
    }

    function render() {
      boxEl.style.minWidth = 'min(1040px, calc(100vw - 24px))';
      boxEl.style.maxWidth = 'min(1040px, calc(100vw - 24px))';
      boxEl.style.padding = '24px 26px';
      boxEl.style.textAlign = 'left';
      boxEl.style.background = '';
      boxEl.innerHTML = '';

      if (stage === 'celebration' && viewModel.celebration) {
        boxEl.style.background = 'linear-gradient(180deg, rgba(23,41,67,0.98) 0%, rgba(12,18,28,0.98) 100%)';

        const badge = document.createElement('div');
        badge.style.cssText = 'display:inline-flex;padding:6px 10px;border-radius:999px;background:rgba(47,140,255,0.14);border:1px solid rgba(111,180,255,0.55);font-size:12px;font-weight:800;letter-spacing:.08em;color:#9fd0ff;margin-bottom:18px;';
        badge.textContent = text('result.celebration.badge');
        badge.dataset.textId = 'result.celebration.badge';
        boxEl.appendChild(badge);

        const title = document.createElement('div');
        title.id = 'result-title';
        title.style.cssText = 'font-size:34px;line-height:1.1;font-weight:900;color:#eef6ff;margin-bottom:14px;';
        title.textContent = viewModel.celebration.title;
        boxEl.appendChild(title);

        const body = document.createElement('div');
        body.style.cssText = 'font-size:17px;line-height:1.6;color:#d7e6f8;max-width:540px;margin-bottom:22px;';
        body.textContent = viewModel.celebration.body;
        boxEl.appendChild(body);

        const footnote = document.createElement('div');
        footnote.style.cssText = 'font-size:12px;color:#8fb2d9;margin-bottom:24px;';
        footnote.textContent = getPostBattleConfirmHintCopy();
        boxEl.appendChild(footnote);

        const primaryButton = document.createElement('button');
        primaryButton.id = 'result-btn';
        primaryButton.textContent = text('result.action.showSummary');
        primaryButton.dataset.textId = 'result.action.showSummary';
        primaryButton.style.cssText = 'background:#3498db;color:#fff;border:none;padding:13px 24px;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;';
        primaryButton.addEventListener('click', () => skipCelebration());
        boxEl.appendChild(primaryButton);

        overlayEl.style.display = 'flex';
        return;
      }

      keyboardConfirmUnlockedAt = performance.now() + 250;

      const title = document.createElement('div');
      title.id = 'result-title';
      title.className = `result-title ${viewModel.outcome}`;
      title.style.marginBottom = '10px';
      title.textContent = viewModel.outcome === 'victory' ? text('result.title.victory') : text('result.title.defeat');
      boxEl.appendChild(title);

      const subtitle = document.createElement('div');
      subtitle.id = 'result-subtitle';
      subtitle.style.marginBottom = '18px';
      subtitle.textContent = viewModel.battleLabel;
      boxEl.appendChild(subtitle);

      const detailContainer = document.createElement('div');
      detailContainer.id = 'result-detail';
      detailContainer.style.cssText = activeDetail === 'summary'
        ? 'max-height:min(60vh, 560px);overflow:auto;padding-right:4px;margin-bottom:18px;'
        : 'min-height:240px;max-height:min(56vh, 420px);overflow:auto;padding-right:4px;margin-bottom:18px;';
      if (activeDetail === 'stats') {
        buildStatsContent(detailContainer);
      } else {
        buildSummaryContent(detailContainer);
      }
      boxEl.appendChild(detailContainer);

      const actions = document.createElement('div');
      actions.id = 'result-actions';
      // Sprint 52.3 (F-54): primary CTA на отдельной строке, визуально доминантный.
      // Secondary кнопки (stats/replay) — сверху, прозрачный фон + border.
      actions.style.cssText = 'display:flex;flex-direction:column;gap:12px;align-items:stretch;';

      const leftActions = document.createElement('div');
      leftActions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;';

      const statsButton = document.createElement('button');
      statsButton.type = 'button';
      statsButton.textContent = activeDetail === 'stats' ? text('result.action.toReward') : text('result.action.stats');
      // Sprint 52.3 (F-54): secondary styling — прозрачный фон, border, менее жирный.
      statsButton.style.cssText = 'display:inline-flex;background:transparent;color:#aeb9cf;border:1px solid rgba(123, 188, 255, 0.28);padding:9px 14px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;';
      statsButton.addEventListener('click', () => {
        activeDetail = activeDetail === 'stats' ? 'summary' : 'stats';
        render();
      });
      leftActions.appendChild(statsButton);

      const replayButton = document.createElement('button');
      replayButton.id = 'result-replay-btn';
      replayButton.textContent = text('result.action.replay');
      replayButton.dataset.textId = 'result.action.replay';
      replayButton.style.cssText = [
        'display:inline-flex',
        'background:transparent',
        'color:#aeb9cf',
        'border:1px solid rgba(123, 188, 255, 0.28)',
        'padding:9px 14px',
        'border-radius:8px',
        'font-size:13px',
        'font-weight:600',
        `cursor:${viewModel.replayAvailable && args.onReplay ? 'pointer' : 'default'}`,
        `opacity:${viewModel.replayAvailable && args.onReplay ? '1' : '0.45'}`,
      ].join(';');
      replayButton.disabled = !viewModel.replayAvailable || !args.onReplay;
      replayButton.addEventListener('click', async () => {
        if (!args.onReplay) return;
        overlayEl.style.display = 'none';
        await args.onReplay();
        overlayEl.style.display = 'flex';
      });
      leftActions.appendChild(replayButton);
      actions.appendChild(leftActions);

      const primaryButton = document.createElement('button');
      primaryButton.id = 'result-btn';
      primaryButton.textContent = viewModel.primaryLabel;
      // Sprint 52.3 (F-54): primary CTA визуально доминантный — больше padding,
      // min-width, контрастный фон, полная ширина строки, крупнее шрифт.
      primaryButton.style.cssText = 'background:#27ae60;color:#fff;border:none;padding:14px 24px;border-radius:10px;font-size:16px;font-weight:800;cursor:pointer;min-width:220px;align-self:stretch;';
      primaryButton.addEventListener('click', () => {
        void finishPrimary();
      });
      actions.appendChild(primaryButton);

      // Sprint 52.3 (F-54): подсказка под primary CTA про Мастерскую/Арену,
      // когда следующий шаг — следующий бой (нет явного actionable апгрейда).
      if (viewModel.primaryLabel === text('result.primary.nextBattle')) {
        const hint = document.createElement('div');
        hint.style.cssText = 'font-size:12px;color:#8fb2d9;line-height:1.4;text-align:center;margin-top:-4px;';
        hint.textContent = text('result.nextBattleHint');
        hint.dataset.textId = 'result.nextBattleHint';
        actions.appendChild(hint);
      }

      boxEl.appendChild(actions);
      overlayEl.style.display = 'flex';
    }

    window.addEventListener('keydown', handleKeydown);
    render();
  });
}
