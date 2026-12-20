import { text, type TextId } from '../content/texts.ts';
import { roadDialogue } from '../content/kingdomStory.ts';
import { is3D } from '../editionMode.ts';

type Trigger = 'before_level' | 'after_win' | 'after_loss';

type DialogueLine = {
  speaker: 'narrator' | 'archer' | 'healer' | 'paladin';
  text: string;
};

type DialogueToken = Omit<DialogueLine, 'text'> & { textId: TextId };
const roadEvents: Record<string, Partial<Record<Trigger, readonly DialogueLine[]>>> = roadDialogue;

const NARRATIVES: Record<string, Partial<Record<Trigger, DialogueToken[]>>> = {
  s1: {
    before_level: [
      { speaker: 'narrator', textId: 'narrative.s1.before.1' },
      { speaker: 'archer',   textId: 'narrative.s1.before.2' },
    ],
    after_win: [
      { speaker: 'archer', textId: 'narrative.s1.win.1' },
    ],
    after_loss: [
      { speaker: 'archer', textId: 'narrative.s1.loss.1' },
    ],
  },

  s2: {
    before_level: [
      { speaker: 'narrator', textId: 'narrative.s2.before.1' },
      { speaker: 'archer',   textId: 'narrative.s2.before.2' },
    ],
    after_win: [
      { speaker: 'archer', textId: 'narrative.s2.win.1' },
    ],
    after_loss: [
      { speaker: 'narrator', textId: 'narrative.s2.loss.1' },
    ],
  },

  side1: {
    before_level: [
      { speaker: 'narrator', textId: 'narrative.side1.before.1' },
      { speaker: 'archer',   textId: 'narrative.side1.before.2' },
    ],
    after_win: [
      { speaker: 'archer', textId: 'narrative.side1.win.1' },
    ],
  },

  s3: {
    before_level: [
      { speaker: 'healer', textId: 'narrative.s3.before.1' },
      { speaker: 'archer', textId: 'narrative.s3.before.2' },
    ],
    after_win: [
      { speaker: 'healer', textId: 'narrative.s3.win.1' },
    ],
    after_loss: [
      { speaker: 'healer', textId: 'narrative.s3.loss.1' },
    ],
  },

  farm1: {
    before_level: [
      { speaker: 'narrator', textId: 'narrative.farm1.before.1' },
      { speaker: 'healer',   textId: 'narrative.farm1.before.2' },
    ],
    after_win: [
      { speaker: 'archer', textId: 'narrative.farm1.win.1' },
    ],
  },

  s4: {
    before_level: [
      { speaker: 'paladin', textId: 'narrative.s4.before.1' },
      { speaker: 'archer',  textId: 'narrative.s4.before.2' },
      // Sprint 52.2 (F-53/F-32): подсказка перед первым сложным уровнем после L2.
      { speaker: 'narrator', textId: 'narrative.s4.before.3' },
    ],
    after_win: [
      { speaker: 'paladin', textId: 'narrative.s4.win.1' },
    ],
    after_loss: [
      { speaker: 'paladin', textId: 'narrative.s4.loss.1' },
    ],
  },

  boss1: {
    before_level: [
      { speaker: 'narrator', textId: 'narrative.boss1.before.1' },
      { speaker: 'paladin',  textId: 'narrative.boss1.before.2' },
      { speaker: 'archer',   textId: 'narrative.boss1.before.3' },
    ],
    after_win: [
      { speaker: 'healer', textId: 'narrative.boss1.win.1' },
      { speaker: 'archer', textId: 'narrative.boss1.win.2' },
    ],
    after_loss: [
      { speaker: 'paladin', textId: 'narrative.boss1.loss.1' },
    ],
  },
};

function eventLines(nodeId: string, trigger: Trigger, inKingdom: boolean): DialogueLine[] {
  const lines = inKingdom && roadEvents[nodeId]?.[trigger];
  if (lines) return [...lines];
  return (NARRATIVES[nodeId]?.[trigger] ?? []).map(line => ({
    speaker: line.speaker,
    text: text(line.textId),
  }));
}

export function kingdomDialogue() {
  const nodes = new Set([...Object.keys(NARRATIVES), ...Object.keys(roadEvents)]);
  const triggers: Trigger[] = ['before_level', 'after_win', 'after_loss'];
  return [...nodes].flatMap(id => triggers.flatMap(trigger => eventLines(id, trigger, true)));
}

class NarrativeManager {
  getEventLines(nodeId: string, trigger: Trigger): DialogueLine[] {
    return eventLines(nodeId, trigger, is3D);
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
