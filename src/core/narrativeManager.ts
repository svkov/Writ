type Trigger = 'before_level' | 'after_win' | 'after_loss';

type DialogueLine = {
  speaker: 'narrator' | 'archer' | 'healer' | 'paladin';
  text: string;
};

const NARRATIVES: Record<string, Partial<Record<Trigger, DialogueLine[]>>> = {
  s1: {
    before_level: [
      { speaker: 'narrator', text: 'Одиночный разбойник перекрыл дорогу.' },
      { speaker: 'archer',   text: 'Разберусь.' },
    ],
    after_win: [
      { speaker: 'archer', text: 'Скучновато.' },
    ],
    after_loss: [
      { speaker: 'archer', text: 'Это... не должно было так закончиться.' },
    ],
  },

  s2: {
    before_level: [
      { speaker: 'narrator', text: 'В лагере есть лекарь. Он лечит союзников.' },
      { speaker: 'archer',   text: 'Значит, он умирает первым.' },
    ],
    after_win: [
      { speaker: 'archer', text: 'Убивать хилеров первыми — это искусство.' },
    ],
    after_loss: [
      { speaker: 'narrator', text: 'Лекарь снова поставил их на ноги.' },
    ],
  },

  side1: {
    before_level: [
      { speaker: 'narrator', text: 'Разведка донесла о тайнике в лесу. Охрана небольшая, но осторожная.' },
      { speaker: 'archer',   text: 'Небольшая — значит подходящая.' },
    ],
    after_win: [
      { speaker: 'archer', text: 'Неплохой результат.' },
    ],
  },

  s3: {
    before_level: [
      { speaker: 'healer', text: 'Их тут трое. Я слежу за вашим здоровьем — вы следите за Лекарём.' },
      { speaker: 'archer', text: 'Договорились.' },
    ],
    after_win: [
      { speaker: 'healer', text: 'Я вас всех вылечила. Вы даже не поблагодарили.' },
    ],
    after_loss: [
      { speaker: 'healer', text: 'В следующий раз — Лекарь первым. Запомни.' },
    ],
  },

  farm1: {
    before_level: [
      { speaker: 'narrator', text: 'Арена. Хорошее место для тренировки.' },
      { speaker: 'healer',   text: 'Или для того, чтобы убедиться, что скрипты работают.' },
    ],
    after_win: [
      { speaker: 'archer', text: 'Ещё раз?' },
    ],
  },

  s4: {
    before_level: [
      { speaker: 'paladin', text: 'Я встану впереди. Никто не пройдёт к вам, пока я стою.' },
      { speaker: 'archer',  text: 'Никто и не спрашивал, Эйтан.' },
      // Sprint 52.2 (F-53/F-32): подсказка перед первым сложным уровнем после L2.
      { speaker: 'narrator', text: 'Враги стали сильнее. В Мастерской можно усилить героев, а Арена даёт опыт без риска потерять прогресс.' },
    ],
    after_win: [
      { speaker: 'paladin', text: 'Задание выполнено. Потерь нет. Как и должно быть.' },
    ],
    after_loss: [
      { speaker: 'paladin', text: 'Я не справился. Это не повторится.' },
    ],
  },

  boss1: {
    before_level: [
      { speaker: 'narrator', text: 'Командир крепости. Конец пути.' },
      { speaker: 'paladin',  text: 'Он не уйдёт.' },
      { speaker: 'archer',   text: 'Красивые слова. Пошли.' },
    ],
    after_win: [
      { speaker: 'healer', text: 'Всё. Можно выдохнуть.' },
      { speaker: 'archer', text: 'До следующего раза.' },
    ],
    after_loss: [
      { speaker: 'paladin', text: 'Мы ещё вернёмся.' },
    ],
  },
};

class NarrativeManager {
  getEventLines(nodeId: string, trigger: Trigger): DialogueLine[] {
    return [...(NARRATIVES[nodeId]?.[trigger] ?? [])];
  }

  async playEvent(
    nodeId: string,
    trigger: Trigger,
    presentDialogue: (lines: DialogueLine[]) => Promise<void>,
  ): Promise<void> {
    const lines = this.getEventLines(nodeId, trigger);
    if (!lines || lines.length === 0) return;
    await presentDialogue(lines);
  }
}

export const narrativeManager = new NarrativeManager();
