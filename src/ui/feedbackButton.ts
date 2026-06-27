import {
  analyticsTracker,
  type FeedbackCategory,
  type QueueResult,
} from '../analytics/track';
import type { UIManager } from './uiManager';
import { setText, text, textf, type TextId } from '../content/texts';

interface FeedbackButtonOptions {
  uiManager: UIManager;
}

const BUTTON_STYLE = [
  'position:fixed',
  'right:18px',
  'bottom:18px',
  'z-index:620',
  'border:none',
  'border-radius:999px',
  'padding:11px 16px',
  'background:linear-gradient(135deg,#123a59,#1d5d84)',
  'box-shadow:0 14px 28px rgba(0,0,0,0.28)',
  'color:#eef8ff',
  'font:700 13px system-ui,-apple-system,sans-serif',
  'cursor:pointer',
].join(';');

const PANEL_STYLE = [
  'position:fixed',
  'right:18px',
  'bottom:72px',
  'width:min(360px,calc(100vw - 32px))',
  'z-index:621',
  'border:1px solid rgba(124,178,218,0.26)',
  'border-radius:18px',
  'background:rgba(10,16,25,0.96)',
  'box-shadow:0 24px 48px rgba(0,0,0,0.35)',
  'padding:16px',
  'display:none',
  'color:#edf5ff',
  'font-family:system-ui,-apple-system,sans-serif',
].join(';');

const FEEDBACK_CATEGORY_LABELS: Array<[FeedbackCategory, TextId]> = [
  ['confused', 'feedback.category.confused'],
  ['bug', 'feedback.category.bug'],
  ['boring', 'feedback.category.boring'],
  ['other', 'feedback.category.other'],
];

class FeedbackButton {
  private buttonEl: HTMLButtonElement | null = null;
  private panelEl: HTMLDivElement | null = null;
  private statusEl: HTMLDivElement | null = null;
  private textareaEl: HTMLTextAreaElement | null = null;
  private categoryEl: HTMLSelectElement | null = null;
  private submitEl: HTMLButtonElement | null = null;
  private uiManager: UIManager | null = null;

  init(options: FeedbackButtonOptions) {
    if (this.buttonEl || this.panelEl) return;
    this.uiManager = options.uiManager;

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.feedbackButton = 'true';
    setText(button, 'feedback.button');
    button.style.cssText = BUTTON_STYLE;
    button.addEventListener('click', () => this.togglePanel());

    const panel = document.createElement('div');
    panel.dataset.feedbackPanel = 'true';
    panel.style.cssText = PANEL_STYLE;

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px;';

    const titleWrap = document.createElement('div');
    const title = document.createElement('div');
    title.style.cssText = 'font-size:15px;font-weight:800;margin-bottom:4px;';
    setText(title, 'feedback.title');
    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:12px;line-height:1.45;color:#8fa8c2;';
    setText(hint, 'feedback.hint');
    titleWrap.append(title, hint);

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.style.cssText = 'border:none;background:transparent;color:#97acc2;font-size:20px;cursor:pointer;line-height:1;';
    close.addEventListener('click', () => this.closePanel());
    header.append(titleWrap, close);

    const form = document.createElement('form');
    form.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.submit();
    });

    const category = document.createElement('select');
    category.dataset.feedbackCategory = 'true';
    category.style.cssText = 'border:1px solid #273a52;border-radius:10px;background:#111a27;color:#edf5ff;padding:10px 12px;font-size:13px;';
    FEEDBACK_CATEGORY_LABELS.forEach(([value, labelId]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text(labelId);
      category.appendChild(option);
    });
    category.value = 'confused';

    const textarea = document.createElement('textarea');
    textarea.dataset.feedbackText = 'true';
    textarea.rows = 4;
    textarea.placeholder = text('feedback.placeholder');
    textarea.style.cssText = [
      'border:1px solid #273a52',
      'border-radius:12px',
      'background:#111a27',
      'color:#edf5ff',
      'padding:12px',
      'font:13px/1.5 system-ui,-apple-system,sans-serif',
      'resize:vertical',
      'min-height:104px',
    ].join(';');

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;';

    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.dataset.feedbackSubmit = 'true';
    setText(submit, 'feedback.action.submit');
    submit.style.cssText = 'border:none;border-radius:10px;background:#2f89c7;color:#fff;padding:10px 14px;font-weight:800;cursor:pointer;';

    const status = document.createElement('div');
    status.dataset.feedbackStatus = 'true';
    status.style.cssText = 'flex:1;font-size:12px;line-height:1.45;color:#8fa8c2;min-height:18px;';
    status.textContent = textf('feedback.status.anon', { anonId: analyticsTracker.getAnonId() });

    actions.append(status, submit);
    form.append(category, textarea, actions);
    panel.append(header, form);

    document.body.append(button, panel);

    this.buttonEl = button;
    this.panelEl = panel;
    this.statusEl = status;
    this.textareaEl = textarea;
    this.categoryEl = category;
    this.submitEl = submit;
  }

  private togglePanel() {
    if (!this.panelEl) return;
    if (this.panelEl.style.display === 'block') {
      this.closePanel();
      return;
    }

    this.panelEl.style.display = 'block';
    this.statusEl!.textContent = textf('feedback.status.anon', { anonId: analyticsTracker.getAnonId() });
    this.textareaEl?.focus();
  }

  private closePanel() {
    if (!this.panelEl || !this.textareaEl || !this.statusEl) return;
    this.panelEl.style.display = 'none';
    this.textareaEl.value = '';
    this.statusEl.textContent = textf('feedback.status.anon', { anonId: analyticsTracker.getAnonId() });
    this.statusEl.style.color = '#8fa8c2';
  }

  private async submit() {
    if (!this.uiManager || !this.textareaEl || !this.categoryEl || !this.statusEl || !this.submitEl) return;

    const message = this.textareaEl.value.trim();
    if (!message) {
      this.statusEl.textContent = text('feedback.status.empty');
      this.statusEl.style.color = '#f4c27a';
      return;
    }

    const payload = {
      category: this.categoryEl.value as FeedbackCategory,
      levelId: this.uiManager.getCurrentLevelId(),
      message,
      screen: this.uiManager.getCurrentScreen(),
    };

    this.submitEl.disabled = true;
    this.submitEl.textContent = text('feedback.action.submitting');
    this.statusEl.style.color = '#8fa8c2';
    const result = await analyticsTracker.submitFeedback(payload);
    this.renderResult(result);
    this.submitEl.disabled = false;
    setText(this.submitEl, 'feedback.action.submit');
  }

  private renderResult(result: QueueResult) {
    if (!this.statusEl || !this.textareaEl) return;

    if (!result.accepted) {
      this.statusEl.textContent = text('feedback.status.failed');
      this.statusEl.style.color = '#f4c27a';
      return;
    }

    this.statusEl.textContent = result.delivered
      ? text('feedback.status.delivered')
      : text('feedback.status.queued');
    this.statusEl.style.color = '#9ce0b8';
    this.textareaEl.value = '';
    window.setTimeout(() => this.closePanel(), 900);
  }
}

export const feedbackButton = new FeedbackButton();
