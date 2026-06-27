import { text, type TextId } from '../content/texts';

export type TitleAction = 'continue' | 'new' | 'sandbox';

interface TitleActionDef {
  id: TitleAction;
  label: string;
  hint: string;
  primary: boolean;
  labelTextId: TextId;
  hintTextId: TextId;
}

export function getTitleMenuActions(hasSavedProfile: boolean): TitleActionDef[] {
  const actions: TitleActionDef[] = [];
  if (hasSavedProfile) {
    actions.push({
      id: 'continue',
      label: text('title.action.continue.label'),
      hint: text('title.action.continue.hint'),
      primary: true,
      labelTextId: 'title.action.continue.label',
      hintTextId: 'title.action.continue.hint',
    });
  }

  actions.push({
    id: 'new',
    label: text('title.action.new.label'),
    hint: text('title.action.new.hint'),
    primary: !hasSavedProfile,
    labelTextId: 'title.action.new.label',
    hintTextId: 'title.action.new.hint',
  });

  actions.push({
    id: 'sandbox',
    label: text('title.action.sandbox.label'),
    hint: text('title.action.sandbox.hint'),
    primary: false,
    labelTextId: 'title.action.sandbox.label',
    hintTextId: 'title.action.sandbox.hint',
  });

  return actions;
}

export function isProfileResetAction(action: TitleAction): boolean {
  return action === 'new';
}
