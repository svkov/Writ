import { arrivalStory } from '../content/arrivals.ts';
import { conversation } from '../content/campTalk.ts';
import { chronicle, commissions, fieldLines, missions } from '../content/kingdomStory.ts';
import { kingdomDialogue } from '../core/narrativeManager.ts';

// Changing a subtitle invalidates its audio URL, including in browser caches.
function clipName(actor: string, line: string) {
  let hash = 2166136261;
  for (let i = 0; i < line.length; i++) hash = Math.imul(hash ^ line.charCodeAt(i), 16777619);
  return `${actor}-${(hash >>> 0).toString(16)}.mp3`;
}

export function voiceLines() {
  const lines = new Map<string, { actor: string; file: string }>();
  const add = (actor: string, line: string) => lines.set(line, { actor, file: clipName(actor, line) });
  for (const id of ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim', 'merchant']) {
    const arrival = arrivalStory(id);
    if (arrival) add(id, arrival.line);
    for (let chapter = 1; chapter <= 4; chapter++) {
      const talk = conversation(id, chapter);
      if (!talk) continue;
      add(id, talk.greeting);
      for (const [, reply] of talk.topics) add(id, reply);
    }
  }
  const narrators: Record<string, string> = { lore: 'archer', king: 'king', s8: 'marta', s12: 'king' };
  for (const [id, page] of Object.entries(chronicle)) add(narrators[id] ?? 'yan', page.body);
  add('broker', fieldLines.broker.body);
  add('archer', fieldLines.oilFound.body);
  add('side1', fieldLines.oilShop.body);
  add('king', fieldLines.pursuit);
  add('trial_eitan', fieldLines.waitEitan);
  for (const [id, quest] of Object.entries(commissions)) {
    add(id, quest.offer);
    add(id, quest.done);
  }
  for (const [id, mission] of Object.entries(missions)) add(commissions[id] ? id : 'king', mission);
  for (const { speaker, text } of kingdomDialogue()) add(speaker, text);
  return lines;
}
