import {
  ExternalLink,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  PlayerMode,
  PodcastEpisode,
  ScriptSegment,
} from '../types/briefing';
import { formatDurationClock } from '../utils/scriptBuilder';
import type { SpeechEngineMode, SpeechPlayState } from '../utils/speechPlayer';

interface AudioPlayerBarProps {
  mode: PlayerMode;
  // Briefing state
  speechState: SpeechPlayState;
  speechMode: SpeechEngineMode;
  segments: ScriptSegment[];
  activeSegmentIndex: number;
  segmentProgress: number;
  jinglesEnabled: boolean;
  musicBedEnabled: boolean;
  onToggleBriefing: () => void;
  onPrevSegment: () => void;
  onNextSegment: () => void;
  onToggleJingles: () => void;
  onToggleMusicBed: () => void;
  // Podcast state
  activePodcast: PodcastEpisode | null;
  podcastPlaying: boolean;
  podcastBuffering: boolean;
  podcastCurrentTime: number;
  podcastDuration: number;
  podcastError: string | null;
  onTogglePodcast: () => void;
  onSeekPodcast: (timeSeconds: number) => void;
  onSkipPodcast: (deltaSeconds: number) => void;
  onSwitchToBriefing: () => void;
  // Shared
  playbackRate: number;
  onCycleSpeed: () => void;
}

export function AudioPlayerBar({
  mode,
  speechState,
  speechMode,
  segments,
  activeSegmentIndex,
  segmentProgress,
  jinglesEnabled,
  musicBedEnabled,
  onToggleBriefing,
  onPrevSegment,
  onNextSegment,
  onToggleJingles,
  onToggleMusicBed,
  activePodcast,
  podcastPlaying,
  podcastBuffering,
  podcastCurrentTime,
  podcastDuration,
  podcastError,
  onTogglePodcast,
  onSeekPodcast,
  onSkipPodcast,
  onSwitchToBriefing,
  playbackRate,
  onCycleSpeed,
}: AudioPlayerBarProps) {
  const isBriefing = mode === 'briefing' || !activePodcast;
  const isPlaying = isBriefing ? speechState === 'playing' : podcastPlaying;

  const currentSegment = segments[activeSegmentIndex];
  const overallBriefingPct =
    segments.length > 0
      ? Math.min(
          100,
          Math.round(
            ((activeSegmentIndex + segmentProgress) / segments.length) * 100
          )
        )
      : 0;

  const effectivePodcastDuration =
    podcastDuration > 0
      ? podcastDuration
      : activePodcast?.durationSeconds ?? 0;

  return (
    <div className="player-dock" role="region" aria-label="Audiospeler">
      {!isBriefing && podcastError && activePodcast && (
        <div className="player-error-bar">
          <span>{podcastError}</span>
          <a
            href={activePodcast.link}
            target="_blank"
            rel="noopener noreferrer"
            className="external-link"
            style={{ color: '#8b1414' }}
          >
            Open bij {activePodcast.showName}
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      )}

      <div className="player-inner">
        {/* Track / Segment Info */}
        <div className="player-now">
          <div
            className={`player-eq ${isPlaying ? 'player-eq--active' : ''}`}
            aria-hidden="true"
          >
            <span className="eq-bar" />
            <span className="eq-bar" />
            <span className="eq-bar" />
          </div>

          <div className="player-meta">
            {isBriefing ? (
              <>
                <span className="player-kicker">
                  Ochtendjournaal ·{' '}
                  {speechMode === 'tts'
                    ? 'Nederlandse spreekstem'
                    : 'Meelees-modus (zonder apparaatstem)'}
                </span>
                <span className="player-title">
                  {currentSegment?.headline || 'Klaar om af te spelen'}
                </span>
              </>
            ) : (
              <>
                <span className="player-kicker">
                  Podcast · {activePodcast?.showName}
                </span>
                <span className="player-title">{activePodcast?.title}</span>
              </>
            )}
          </div>
        </div>

        {/* Transport Controls */}
        <div className="player-controls">
          {isBriefing ? (
            <>
              <button
                id="btn-player-prev"
                type="button"
                className="btn-icon"
                onClick={onPrevSegment}
                disabled={segments.length === 0 || activeSegmentIndex <= 0}
                aria-label="Vorig onderdeel"
                title="Vorig onderdeel"
              >
                <SkipBack size={16} aria-hidden="true" />
              </button>

              <button
                id="btn-player-toggle"
                type="button"
                className="player-main-btn"
                onClick={onToggleBriefing}
                disabled={segments.length === 0}
                aria-label={isPlaying ? 'Pauzeer journaal' : 'Speel journaal af'}
              >
                {isPlaying ? (
                  <Pause size={18} aria-hidden="true" />
                ) : (
                  <Play size={18} aria-hidden="true" />
                )}
              </button>

              <button
                id="btn-player-next"
                type="button"
                className="btn-icon"
                onClick={onNextSegment}
                disabled={
                  segments.length === 0 ||
                  activeSegmentIndex >= segments.length - 1
                }
                aria-label="Volgend onderdeel"
                title="Volgend onderdeel"
              >
                <SkipForward size={16} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <button
                id="btn-player-back15"
                type="button"
                className="btn-icon"
                onClick={() => onSkipPodcast(-15)}
                aria-label="15 seconden terug"
                title="15 seconden terug"
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>

              <button
                id="btn-player-toggle"
                type="button"
                className="player-main-btn"
                onClick={onTogglePodcast}
                aria-label={
                  isPlaying ? 'Pauzeer aflevering' : 'Speel aflevering af'
                }
              >
                {podcastBuffering ? (
                  <Loader2 size={18} className="spin" aria-hidden="true" />
                ) : isPlaying ? (
                  <Pause size={18} aria-hidden="true" />
                ) : (
                  <Play size={18} aria-hidden="true" />
                )}
              </button>

              <button
                id="btn-player-fwd15"
                type="button"
                className="btn-icon"
                onClick={() => onSkipPodcast(15)}
                aria-label="15 seconden vooruit"
                title="15 seconden vooruit"
              >
                <RotateCw size={16} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {/* Timeline & Speed */}
        <div className="player-timeline">
          {isBriefing ? (
            <div className="player-progress-row">
              <span className="mono-stat">
                {segments.length > 0
                  ? `${activeSegmentIndex + 1}/${segments.length}`
                  : '0/0'}
              </span>
              <div
                className="player-track-bar"
                role="progressbar"
                aria-valuenow={overallBriefingPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Voortgang ochtendjournaal"
              >
                <div
                  className="player-track-fill"
                  style={{ width: `${overallBriefingPct}%` }}
                />
              </div>
              <span className="mono-stat">{overallBriefingPct}%</span>
            </div>
          ) : (
            <div className="player-progress-row">
              <span className="mono-stat">
                {formatDurationClock(podcastCurrentTime)}
              </span>
              <input
                id="range-podcast-seek"
                type="range"
                className="player-range"
                min={0}
                max={Math.max(1, Math.floor(effectivePodcastDuration))}
                value={Math.min(
                  Math.floor(podcastCurrentTime),
                  Math.max(1, Math.floor(effectivePodcastDuration))
                )}
                onChange={(e) => onSeekPodcast(Number(e.target.value))}
                aria-label="Spoel podcastaflevering door"
              />
              <span className="mono-stat">
                {formatDurationClock(effectivePodcastDuration)}
              </span>
            </div>
          )}

          <div className="player-aux-row">
            {isBriefing ? (
              <>
                <button
                  id="btn-player-music-bed"
                  type="button"
                  className={`speed-btn ${musicBedEnabled ? 'speed-btn--active' : ''}`}
                  onClick={onToggleMusicBed}
                  aria-pressed={musicBedEnabled}
                  title={
                    musicBedEnabled
                      ? 'Zacht achtergrondbedje uitschakelen'
                      : 'Zacht achtergrondbedje inschakelen'
                  }
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Music size={13} aria-hidden="true" />
                    Bedje {musicBedEnabled ? 'aan' : 'uit'}
                  </span>
                </button>

                <button
                  id="btn-player-jingles"
                  type="button"
                  className="speed-btn"
                  onClick={onToggleJingles}
                  title={
                    jinglesEnabled
                      ? 'Studio-jingles uitschakelen'
                      : 'Studio-jingles inschakelen'
                  }
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    {jinglesEnabled ? (
                      <Volume2 size={13} aria-hidden="true" />
                    ) : (
                      <VolumeX size={13} aria-hidden="true" />
                    )}
                    Jingles {jinglesEnabled ? 'aan' : 'uit'}
                  </span>
                </button>
              </>
            ) : (
              <button
                id="btn-player-to-briefing"
                type="button"
                className="speed-btn"
                onClick={onSwitchToBriefing}
              >
                Terug naar 08:00 journaal
              </button>
            )}

            <button
              id="btn-player-speed"
              type="button"
              className="speed-btn"
              onClick={onCycleSpeed}
              aria-label={`Afspeelsnelheid ${playbackRate} keer`}
              title="Wissel afspeelsnelheid"
            >
              {playbackRate}×
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
