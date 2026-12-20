import { sound } from './sound';
import { voiceLines } from './voiceCatalog';

const clips = voiceLines();
let current: AbortController | undefined;

let pending: string[] | undefined;

export function deferSummary(notes: string[]) {
  pending = notes;
}

export function playPendingSummary() {
  const notes = pending;
  pending = undefined;
  if (notes) speakSummary(notes);
}

export function silence() {
  pending = undefined;
  current?.abort();
  current = undefined;
}

export function speakSummary(notes: string[]) {
  const line = notes.find((note) => clips.has(note));
  if (line) void speak(clips.get(line)!.actor, line);
}

export async function speak(speaker: string, text: string) {
  silence();
  const clip = clips.get(text.trim());
  if (!clip) return;
  const line = new AbortController();
  current = line;
  try {
    await sound.playVoice(clip.file, line.signal);
  } catch (error) {
    if (!line.signal.aborted) console.warn('WRIT voice', speaker, clip.file, error);
  } finally {
    if (current === line) current = undefined;
  }
}
