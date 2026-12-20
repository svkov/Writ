import { playerSettings } from '../core/playerSettings';
import { beatLength, scoreStep, type Theme } from './score';
import { synthesize, sampleRate, type Cue, type Sample } from './soundBank';

class Sound {
  private context?: AudioContext;
  private master?: GainNode;
  private effects?: GainNode;
  private voices?: GainNode;
  private activeVoice?: AudioBufferSourceNode;
  private music?: GainNode;
  private track?: GainNode;
  private buffers = new Map<Sample, AudioBuffer>();
  private lastCue = new Map<Cue, number>();
  private step = 0;
  private nextTime = 0;
  private paused = false;
  private theme: Theme = 'camp';

  unlock() {
    if (typeof AudioContext === 'undefined' || document.hidden) return;
    if (!this.context) {
      const ctx = (this.context = new AudioContext());
      this.music = ctx.createGain();
      this.effects = ctx.createGain();
      this.voices = ctx.createGain();
      this.master = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -13;
      limiter.ratio.value = 6;
      this.master.connect(limiter).connect(ctx.destination);
      this.effects.connect(this.master);
      this.voices.connect(this.master);
      this.music.connect(this.master);
      // A filtered, quiet reflection gives the plucked strings a little space.
      const echo = ctx.createDelay();
      const filter = ctx.createBiquadFilter();
      const wet = ctx.createGain();
      echo.delayTime.value = 0.317;
      filter.frequency.value = 1750;
      wet.gain.value = 0.22;
      this.music.connect(echo).connect(filter).connect(wet).connect(this.master);
      wet.connect(echo);
      this.master.gain.value = 0;
      this.volume();
      this.startTrack();
      window.setInterval(() => this.schedule(), 100);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void ctx.suspend().catch(() => {});
        else this.unlock();
      });
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => {});
  }

  volume() {
    if (!this.context) return;
    const prefs = playerSettings.getAudio();
    const t = this.context.currentTime;
    const quiet = this.paused || (this.activeVoice && prefs.voice > 0);
    this.music!.gain.setTargetAtTime((prefs.music / 100) * (quiet ? 0.36 : 0.91), t, 0.08);
    this.effects!.gain.setTargetAtTime(prefs.effects / 100, t, 0.023);
    this.voices!.gain.setTargetAtTime(prefs.voice / 100, t, 0.023);
    this.master!.gain.setTargetAtTime(prefs.muted ? 0 : 0.75, t, 0.012);
  }

  async playVoice(file: string, signal: AbortSignal) {
    const { muted, voice } = playerSettings.getAudio();
    const ctx = this.context;
    if (!ctx || !this.voices || muted || !voice || document.hidden) return;
    const response = await fetch(`/voice/${file}?v=2`, { signal });
    if (!response.ok) throw new Error(String(response.status));
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    // decodeAudioData cannot be cancelled if the player already skipped this line.
    if (signal.aborted) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.voices);
    const stop = () => source.stop();
    try {
      this.activeVoice = source;
      this.volume();
      await new Promise<void>((ended) => {
        signal.addEventListener('abort', stop, { once: true });
        source.onended = () => ended();
        source.start();
      });
    } finally {
      signal.removeEventListener('abort', stop);
      source.disconnect();
      if (this.activeVoice === source) {
        this.activeVoice = undefined;
        this.volume();
      }
    }
  }

  pause(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.volume();
  }

  scene(theme: Theme) {
    this.pause(false);
    if (this.theme === theme) return;
    this.theme = theme;
    if (this.context) this.startTrack();
  }

  result(won: boolean) {
    this.scene('camp');
    if (!this.context || !this.effects) return;
    const phrase = won ? [62, 69, 74, 77, 81] : [65, 64, 57, 50];
    phrase.forEach((midi, i) =>
      this.play('harp', this.effects!, this.context!.currentTime + i * 0.145, 0.54, midi),
    );
  }

  private startTrack() {
    const ctx = this.context!;
    if (this.track) {
      const old = this.track;
      old.gain.cancelScheduledValues(ctx.currentTime);
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.22);
      window.setTimeout(() => old.disconnect(), 1700);
    }
    this.track = ctx.createGain();
    this.track.gain.setValueAtTime(0, ctx.currentTime);
    this.track.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.83);
    this.track.connect(this.music!);
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
    this.schedule();
  }

  private schedule() {
    const ctx = this.context;
    if (!ctx || document.hidden || !this.track || playerSettings.getAudio().muted) return;
    this.nextTime = Math.max(this.nextTime, ctx.currentTime);
    while (this.nextTime < ctx.currentTime + 0.44) {
      for (const note of scoreStep(this.theme, this.step)) {
        this.play(note.instrument, this.track, this.nextTime + note.delay, note.level, note.midi, note.pan);
      }
      this.nextTime += beatLength(this.theme) / 2;
      this.step++;
    }
  }

  cue(name: Cue, level = 0.5, pan = 0, semitones = 0) {
    const ctx = this.context;
    if (!ctx || !this.effects || document.hidden || playerSettings.getAudio().muted) return;
    const now = ctx.currentTime;
    // At 8× and on group attacks many targets can be struck in one frame.
    if (now - (this.lastCue.get(name) ?? -1) < (name === 'step' ? 0.095 : 0.043)) return;
    this.lastCue.set(name, now);
    this.play(name, this.effects, now, level, 60 + semitones, pan);
  }

  private play(name: Sample, bus: GainNode, at: number, level: number, midi: number, pan = 0) {
    const ctx = this.context!;
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const pcm = synthesize(name);
      buffer = ctx.createBuffer(1, pcm.length, sampleRate);
      buffer.getChannelData(0).set(pcm);
      this.buffers.set(name, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 2 ** ((midi - 60) / 12);
    const gain = ctx.createGain();
    gain.gain.value = level;
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(gain).connect(panner).connect(bus);
    source.start(at);
  }
}

export const sound = new Sound();
