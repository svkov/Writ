export type TitleAction = 'continue' | 'new' | 'sandbox';

interface TitleActionDef {
  id: TitleAction;
  label: string;
  hint: string;
  primary: boolean;
}

export function getTitleMenuActions(hasSavedProfile: boolean): TitleActionDef[] {
  const actions: TitleActionDef[] = [];
  if (hasSavedProfile) {
    actions.push({
      id: 'continue',
      label: 'Продолжить',
      hint: 'Вернуться на карту мира и текущему ростеру.',
      primary: true,
    });
  }

  actions.push({
    id: 'new',
    label: 'Новая игра',
    hint: 'Сбросить профиль и начать путь заново.',
    primary: !hasSavedProfile,
  });

  actions.push({
    id: 'sandbox',
    label: 'Тест-стенд',
    hint: 'Быстрый бой без прогрессии, чтобы проверить идеи.',
    primary: false,
  });

  return actions;
}

export function isProfileResetAction(action: TitleAction): boolean {
  return action === 'new';
}
