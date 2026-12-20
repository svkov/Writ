/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arrivalStory } from '../content/arrivals';
import { conversation } from '../content/campTalk';
import { chronicle, commissions, fieldLines, roadDialogue } from '../content/kingdomStory';
import { voiceLines } from '../edition/voiceCatalog';

describe('WRIT 3D voice-over', () => {
  const clips = voiceLines();

  it('keeps a playable reference for each voice and uses Yan for narration', () => {
    const cast: Record<string, string> = JSON.parse(readFileSync('scripts/voice-cast.json', 'utf8'));
    const actors = new Map([...clips.values()].map(({ actor, file }) => [file, actor]));
    expect(new Set(Object.keys(cast))).toEqual(new Set(actors.values()));
    expect(cast.yan).toBe(cast.narrator);
    for (const [actor, file] of Object.entries(cast)) {
      expect(actors.get(file)).toBe(actor === 'yan' ? 'narrator' : actor);
    }
  });

  it('keeps actors consistent between camp, encounters, letters and return visits', () => {
    const lyra = [
      conversation('archer', 4)!.topics[2][1],
      roadDialogue.s1.before_level[0].text,
      fieldLines.oilFound.body,
      chronicle.lore.body,
    ];
    for (const line of lyra) expect(clips.get(line)?.actor).toBe('archer');
    expect(clips.get(arrivalStory('healer')!.line)?.actor).toBe('healer');
    expect(clips.get(chronicle.s12.body)?.actor).toBe('king');
    expect(clips.get(fieldLines.pursuit)?.actor).toBe('king');
    expect(clips.get(fieldLines.waitEitan)?.actor).toBe('trial_eitan');
    expect(clips.get(fieldLines.broker.body)?.actor).toBe('broker');
    expect(clips.get(fieldLines.oilShop.body)?.actor).toBe('side1');
    for (const [id, quest] of Object.entries(commissions)) {
      expect(clips.get(quest.offer)?.actor).toBe(id);
      expect(clips.get(quest.done)?.actor).toBe(id);
      expect(clips.get(quest.offer)?.file).not.toBe(clips.get(quest.done)?.file);
    }
    expect(clips.get(chronicle.intro.body + '…')).toBeUndefined();
  });

  it('ships one nonempty local MP3 per distinct subtitle and no stale clips', () => {
    const files = [...clips.values()].map(({ file }) => file);
    expect(files.sort()).toEqual(readdirSync('public/voice').filter((file) => file.endsWith('.mp3')).sort());
    for (const file of files) expect(statSync('public/voice/' + file).size).toBeGreaterThan(1000);
  });
});
