import { Clock, Pause, Play, Radio, RefreshCw, Share2 } from 'lucide-react';
import { BRIEFING_LENGTH_OPTIONS } from '../constants/topics';
import type { BriefingEdition, BriefingLength } from '../types/briefing';
import type { CountdownStatus } from '../utils/reminder';
import { formatDurationMinutesLabel } from '../utils/scriptBuilder';

interface HeroBriefingCardProps {
  edition: BriefingEdition | null;
  isBriefingPlaying: boolean;
  isBriefingPaused: boolean;
  estimatedSecondsAt1x: number;
  playbackRate: number;
  includedNewsCount: number;
  briefingLength: BriefingLength;
  countdown: CountdownStatus;
  isRefreshing: boolean;
  onTogglePlayBriefing: () => void;
  onRefreshLive: () => void;
  onShareBriefing: () => void;
  onChangeLength: (length: BriefingLength) => void;
}

export function HeroBriefingCard({
  edition,
  isBriefingPlaying,
  isBriefingPaused,
  estimatedSecondsAt1x,
  playbackRate,
  includedNewsCount,
  briefingLength,
  countdown,
  isRefreshing,
  onTogglePlayBriefing,
  onRefreshLive,
  onShareBriefing,
  onChangeLength,
}: HeroBriefingCardProps) {
  const durationLabel = formatDurationMinutesLabel(
    estimatedSecondsAt1x,
    playbackRate
  );
  const generatedTime = edition
    ? new Intl.DateTimeFormat('nl-NL', {
        timeZone: 'Europe/Amsterdam',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(edition.generatedAt))
    : '08:00';

  const activeSources = edition ? edition.sources.filter((s) => s.ok).length : 0;

  return (
    <section className="hero-card" aria-labelledby="hero-heading">
      <div className="hero-body">
        <div>
          <div className="hero-meta-row">
            <span
              className={`edition-badge ${
                edition?.editionType === 'live' ? 'edition-badge--live' : ''
              }`}
            >
              <Radio size={14} aria-hidden="true" />
              {edition?.editionLabel ?? 'Ochtendeditie 08:00'}
            </span>
            <span className="mono-stat">
              {edition ? `${edition.dateDisplay} · ${generatedTime} uur` : 'Laden…'}
            </span>
            {edition && (
              <span className="mono-stat">
                {durationLabel} · {includedNewsCount} berichten · {activeSources}{' '}
                bronnen
              </span>
            )}
          </div>

          <h1 id="hero-heading" className="hero-title" style={{ marginTop: 12 }}>
            Jouw voetbaljournaal van 08:00
          </h1>

          <p className="hero-lead" style={{ marginTop: 10 }}>
            Elke ochtend automatisch bijgepraat over Ajax, Nederlands voetbal,
            Champions League, Europa League, Conference League en Oranje — uit
            betrouwbare Nederlandse sportredacties.
          </p>
        </div>

        <div className="hero-controls">
          <button
            id="btn-play-hero"
            type="button"
            className="btn btn-primary"
            onClick={onTogglePlayBriefing}
            disabled={!edition || includedNewsCount === 0}
          >
            {isBriefingPlaying ? (
              <>
                <Pause size={18} aria-hidden="true" />
                Pauzeer journaal
              </>
            ) : isBriefingPaused ? (
              <>
                <Play size={18} aria-hidden="true" />
                Hervat journaal
              </>
            ) : (
              <>
                <Play size={18} aria-hidden="true" />
                Luister ochtendjournaal ({durationLabel})
              </>
            )}
          </button>

          <button
            id="btn-refresh-live"
            type="button"
            className="btn btn-secondary"
            onClick={onRefreshLive}
            disabled={isRefreshing}
          >
            <RefreshCw
              size={16}
              className={isRefreshing ? 'spin' : undefined}
              aria-hidden="true"
            />
            {isRefreshing ? 'Live nieuws ophalen…' : 'Ververs live nieuws'}
          </button>

          <button
            id="btn-share-briefing"
            type="button"
            className="btn btn-ghost"
            onClick={onShareBriefing}
            disabled={!edition || includedNewsCount === 0}
            title="Kopieer een kort overzicht voor WhatsApp of e-mail"
          >
            <Share2 size={15} aria-hidden="true" />
            Kopieer overzicht
          </button>
        </div>

        <div className="hero-footer-bar">
          <div
            className="length-segmented"
            role="group"
            aria-label="Lengte van het ochtendjournaal"
          >
            {BRIEFING_LENGTH_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                id={`btn-length-${opt.id}`}
                type="button"
                className={`length-btn ${
                  briefingLength === opt.id ? 'length-btn--active' : ''
                }`}
                onClick={() => onChangeLength(opt.id)}
                aria-pressed={briefingLength === opt.id}
                title={opt.description}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="countdown-chip" title="Nederlandse tijd (Europe/Amsterdam)">
            <Clock size={15} aria-hidden="true" />
            <span>
              Volgende 08:00-editie over{' '}
              <strong className="mono-stat">{countdown.formatted}</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="hero-visual">
        <img
          src="/hero-studio.jpg"
          alt="Ochtendstudio met microfoon, espresso en voetbalveldlijnen"
          className="hero-image"
        />
        <div className="hero-visual-caption">
          <span>Automatische 08:00-update zonder database</span>
          <strong className="mono-stat">NL · 100% gratis</strong>
        </div>
      </div>
    </section>
  );
}
