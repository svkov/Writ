import { text } from '../content/texts';
import { is3D } from '../editionMode';

type DialogueLine = {
  speaker: string;
  text: string;
};

const SPEAKER_NAMES: Record<string, string> = {
  narrator: '',
  archer: text('dialogue.speaker.archer'),
  healer: text('dialogue.speaker.healer'),
  paladin: text('dialogue.speaker.paladin'),
};

export async function showDialogue(lines: DialogueLine[]): Promise<void> {
  const voice = is3D ? await import('../edition/voice') : undefined;
  return new Promise(resolve => {
    const overlay = document.getElementById('dialogue-overlay')!;
    const speakerEl = document.getElementById('dialogue-speaker')!;
    const textEl = document.getElementById('dialogue-text')!;
    const nextBtn = document.getElementById('dialogue-next') as HTMLButtonElement;

    let index = 0;

    function showLine() {
      if (index >= lines.length) {
        voice?.silence();
        overlay.style.display = 'none';
        document.removeEventListener('keydown', onKey);
        resolve();
        return;
      }
      const line = lines[index];
      voice?.speak(line.speaker, line.text);
      const isNarrator = line.speaker === 'narrator';
      const displayName = SPEAKER_NAMES[line.speaker] ?? line.speaker;

      speakerEl.textContent = displayName;
      speakerEl.style.display = isNarrator ? 'none' : 'block';
      textEl.style.fontStyle = isNarrator ? 'italic' : 'normal';
      textEl.style.color = isNarrator ? '#bbb' : '#eee';
      textEl.textContent = line.text;
      nextBtn.textContent = index < lines.length - 1 ? text('dialogue.next') : text('dialogue.close');
    }

    function advance() {
      index++;
      showLine();
    }

    function onKey(e: KeyboardEvent) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        advance();
      }
    }

    nextBtn.onclick = advance;
    document.addEventListener('keydown', onKey);

    overlay.style.display = 'flex';
    showLine();
  });
}
