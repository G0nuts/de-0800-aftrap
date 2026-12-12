import type { ScriptSegment } from '../types/briefing';

export type SpeechPlayState = 'idle' | 'playing' | 'paused';
export type SpeechEngineMode = 'tts' | 'visual-fallback';

export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

export interface SpeechControllerCallbacks {
  onStateChange: (state: SpeechPlayState) => void;
  onSegmentChange: (index: number) => void;
  onProgressChange: (segmentProgress: number) => void;
  onModeChange: (mode: SpeechEngineMode) => void;
  onVoicesChange: (voices: VoiceOption[]) => void;
  onEnded: () => void;
}

const WORDS_PER_MINUTE_1X = 145;

export class BriefingSpeechController {
  private segments: ScriptSegment[] = [];
  private rate = 1;
  private voiceURI = '';
  private jinglesEnabled = true;

  private state: SpeechPlayState = 'idle';
  private currentIndex = 0;
  private mode: SpeechEngineMode = 'visual-fallback';
  private callbacks: SpeechControllerCallbacks;

  private audioCtx: AudioContext | null = null;
  private fallbackTimer: number | null = null;
  private keepAliveTimer: number | null = null;
  private segmentDurationMs = 4000;
  private segmentElapsedMs = 0;
  private lastTickMs = 0;
  private runToken = 0;

  private voices: SpeechSynthesisVoice[] = [];
  private voicesBound = false;

  constructor(callbacks: SpeechControllerCallbacks) {
    this.callbacks = callbacks;
    this.refreshVoices();
    this.bindVoicesChanged();
  }

  private bindVoicesChanged(): void {
    if (
      this.voicesBound ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    this.voicesBound = true;
    window.speechSynthesis.addEventListener?.('voiceschanged', this.handleVoicesChanged);
  }

  private handleVoicesChanged = (): void => {
    this.refreshVoices();
  };

  public refreshVoices(): VoiceOption[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voices = [];
      this.setMode('visual-fallback');
      this.callbacks.onVoicesChange([]);
      return [];
    }

    const allVoices = window.speechSynthesis.getVoices() ?? [];
    const dutchVoices = allVoices.filter((v) =>
      v.lang.toLowerCase().startsWith('nl')
    );
    const usable = dutchVoices.length > 0 ? dutchVoices : allVoices;
    this.voices = usable;

    // Prefer Dutch voices first; if zero voices exist (e.g. headless browser), stay in visual fallback
    this.setMode(dutchVoices.length > 0 || allVoices.length > 0 ? 'tts' : 'visual-fallback');

    const mapped: VoiceOption[] = dutchVoices.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      localService: v.localService,
    }));
    this.callbacks.onVoicesChange(mapped);
    return mapped;
  }

  private setMode(nextMode: SpeechEngineMode): void {
    if (this.mode !== nextMode) {
      this.mode = nextMode;
      this.callbacks.onModeChange(nextMode);
    } else {
      this.callbacks.onModeChange(nextMode);
    }
  }

  public setSegments(segments: ScriptSegment[]): void {
    const wasPlaying = this.state !== 'idle';
    if (wasPlaying) {
      this.stop();
    }
    this.segments = segments;
    this.currentIndex = 0;
    this.callbacks.onSegmentChange(0);
    this.callbacks.onProgressChange(0);
  }

  public setRate(rate: number): void {
    const clamped = Math.max(0.75, Math.min(1.6, rate));
    if (this.rate === clamped) return;
    this.rate = clamped;
    if (this.state === 'playing') {
      const idx = this.currentIndex;
      this.playSegment(idx, false);
    }
  }

  public setVoiceURI(voiceURI: string): void {
    this.voiceURI = voiceURI;
    if (this.state === 'playing' && this.mode === 'tts') {
      this.playSegment(this.currentIndex, false);
    }
  }

  public setJinglesEnabled(enabled: boolean): void {
    this.jinglesEnabled = enabled;
  }

  public getMode(): SpeechEngineMode {
    return this.mode;
  }

  public getState(): SpeechPlayState {
    return this.state;
  }

  public play(): void {
    if (this.segments.length === 0) return;
    if (this.state === 'paused') {
      this.resume();
      return;
    }
    const startIndex =
      this.currentIndex >= 0 && this.currentIndex < this.segments.length
        ? this.currentIndex
        : 0;
    this.playSegment(startIndex, true);
  }

  public playSegment(index: number, withJingle = true): void {
    if (this.segments.length === 0) return;
    const bounded = Math.max(0, Math.min(this.segments.length - 1, index));

    this.clearTimers();
    this.cancelNativeSpeech();
    this.runToken += 1;
    const token = this.runToken;

    this.currentIndex = bounded;
    this.segmentElapsedMs = 0;
    this.state = 'playing';
    this.callbacks.onSegmentChange(bounded);
    this.callbacks.onProgressChange(0);
    this.callbacks.onStateChange('playing');

    const segment = this.segments[bounded];
    if (!segment) return;

    if (
      withJingle &&
      this.jinglesEnabled &&
      (segment.kind === 'intro' || segment.kind === 'chapter-intro')
    ) {
      this.playStudioJingle(segment.kind === 'intro' ? 'intro' : 'chapter');
    }

    this.refreshVoices();

    if (this.mode === 'tts' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.startTtsSegment(segment, token);
    } else {
      this.startFallbackSegment(segment, token);
    }
  }

  private startTtsSegment(segment: ScriptSegment, token: number): void {
    try {
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(segment.spokenText);
      utterance.lang = 'nl-NL';
      utterance.rate = this.rate;
      utterance.pitch = 1;

      const selectedVoice =
        this.voices.find((v) => v.voiceURI === this.voiceURI) ??
        this.voices.find((v) => v.lang.toLowerCase() === 'nl-nl') ??
        this.voices.find((v) => v.lang.toLowerCase().startsWith('nl')) ??
        this.voices[0];

      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      }

      const estimatedMs = this.estimateDurationMs(segment.wordCount);
      this.segmentDurationMs = estimatedMs;
      this.lastTickMs = Date.now();

      // Smooth progress ticker alongside native TTS + Chrome 15s keep-alive
      this.fallbackTimer = window.setInterval(() => {
        if (token !== this.runToken || this.state !== 'playing') return;
        const now = Date.now();
        this.segmentElapsedMs += now - this.lastTickMs;
        this.lastTickMs = now;
        const pct = Math.min(0.95, this.segmentElapsedMs / Math.max(1000, this.segmentDurationMs));
        this.callbacks.onProgressChange(pct);
      }, 250);

      this.keepAliveTimer = window.setInterval(() => {
        if (token !== this.runToken || this.state !== 'playing') return;
        if (synth.speaking && !synth.paused) {
          synth.pause();
          synth.resume();
        }
      }, 10000);

      utterance.onend = () => {
        if (token !== this.runToken) return;
        this.advanceOrFinish();
      };

      utterance.onerror = () => {
        if (token !== this.runToken) return;
        // Fall back smoothly to visual timer mode if browser TTS fails mid-playback
        this.clearTimers();
        this.setMode('visual-fallback');
        this.startFallbackSegment(segment, token);
      };

      synth.speak(utterance);
    } catch {
      this.setMode('visual-fallback');
      this.startFallbackSegment(segment, token);
    }
  }

  private startFallbackSegment(segment: ScriptSegment, token: number): void {
    this.segmentDurationMs = this.estimateDurationMs(segment.wordCount);
    this.lastTickMs = Date.now();

    this.fallbackTimer = window.setInterval(() => {
      if (token !== this.runToken || this.state !== 'playing') return;
      const now = Date.now();
      this.segmentElapsedMs += now - this.lastTickMs;
      this.lastTickMs = now;

      const progress = Math.min(
        1,
        this.segmentElapsedMs / Math.max(1200, this.segmentDurationMs)
      );
      this.callbacks.onProgressChange(progress);

      if (this.segmentElapsedMs >= this.segmentDurationMs) {
        this.advanceOrFinish();
      }
    }, 200);
  }

  private advanceOrFinish(): void {
    this.clearTimers();
    if (this.currentIndex + 1 < this.segments.length) {
      this.playSegment(this.currentIndex + 1, true);
    } else {
      this.state = 'idle';
      this.currentIndex = 0;
      this.callbacks.onProgressChange(1);
      this.callbacks.onStateChange('idle');
      this.callbacks.onEnded();
    }
  }

  public pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.clearTimers();
    if (
      this.mode === 'tts' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        window.speechSynthesis.pause();
      } catch {
        // Ignore pause error
      }
    }
    this.callbacks.onStateChange('paused');
  }

  public resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.callbacks.onStateChange('playing');

    const token = this.runToken;
    const segment = this.segments[this.currentIndex];
    if (!segment) return;

    if (
      this.mode === 'tts' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.paused
    ) {
      try {
        window.speechSynthesis.resume();
        this.lastTickMs = Date.now();
        this.fallbackTimer = window.setInterval(() => {
          if (token !== this.runToken || this.state !== 'playing') return;
          const now = Date.now();
          this.segmentElapsedMs += now - this.lastTickMs;
          this.lastTickMs = now;
          const pct = Math.min(
            0.95,
            this.segmentElapsedMs / Math.max(1000, this.segmentDurationMs)
          );
          this.callbacks.onProgressChange(pct);
        }, 250);
        return;
      } catch {
        // Fall through to replay segment
      }
    }

    if (this.mode === 'visual-fallback') {
      this.startFallbackSegment(segment, token);
    } else {
      this.playSegment(this.currentIndex, false);
    }
  }

  public stop(): void {
    this.runToken += 1;
    this.clearTimers();
    this.cancelNativeSpeech();
    this.state = 'idle';
    this.segmentElapsedMs = 0;
    this.callbacks.onProgressChange(0);
    this.callbacks.onStateChange('idle');
  }

  public next(): void {
    if (this.segments.length === 0) return;
    const nextIdx = Math.min(this.segments.length - 1, this.currentIndex + 1);
    this.playSegment(nextIdx, true);
  }

  public prev(): void {
    if (this.segments.length === 0) return;
    const prevIdx = Math.max(0, this.currentIndex - 1);
    this.playSegment(prevIdx, false);
  }

  private estimateDurationMs(wordCount: number): number {
    const baseMs = Math.max(2200, (wordCount / WORDS_PER_MINUTE_1X) * 60000);
    return Math.round(baseMs / Math.max(0.6, this.rate));
  }

  private clearTimers(): void {
    if (this.fallbackTimer !== null) {
      window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.keepAliveTimer !== null) {
      window.clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private cancelNativeSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel failure
      }
    }
  }

  public playStudioJingle(kind: 'intro' | 'chapter'): void {
    if (typeof window === 'undefined') return;
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;

    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContextClass();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }

      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const notes =
        kind === 'intro' ? [523.25, 659.25, 783.99] : [440, 587.33];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.11 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.34);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.38);
      });
    } catch {
      // Never block playback if Web Audio is unavailable
    }
  }

  public destroy(): void {
    this.stop();
    if (
      this.voicesBound &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.removeEventListener?.(
        'voiceschanged',
        this.handleVoicesChanged
      );
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
