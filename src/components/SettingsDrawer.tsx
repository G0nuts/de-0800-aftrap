import { ArrowDown, ArrowUp, RotateCcw, X } from 'lucide-react';
import { BRIEFING_LENGTH_OPTIONS, TOPIC_META } from '../constants/topics';
import type {
  ArchiveIndexEntry,
  BriefingLength,
  TopicId,
  UserPreferences,
} from '../types/briefing';
import type { VoiceOption } from '../utils/speechPlayer';

interface SettingsDrawerProps {
  isOpen: boolean;
  preferences: UserPreferences;
  voices: VoiceOption[];
  archiveList: ArchiveIndexEntry[];
  selectedEditionId: string;
  onClose: () => void;
  onToggleTopic: (topicId: TopicId) => void;
  onMoveTopic: (topicId: TopicId, direction: -1 | 1) => void;
  onChangeLength: (length: BriefingLength) => void;
  onChangeVoice: (voiceURI: string) => void;
  onToggleJingles: (enabled: boolean) => void;
  onToggleMusicBed: (enabled: boolean) => void;
  onTogglePodcastRoundup: (enabled: boolean) => void;
  onToggleAutoScroll: (enabled: boolean) => void;
  onSelectArchive: (editionId: string) => void;
  onResetDefaults: () => void;
}

export function SettingsDrawer({
  isOpen,
  preferences,
  voices,
  archiveList,
  selectedEditionId,
  onClose,
  onToggleTopic,
  onMoveTopic,
  onChangeLength,
  onChangeVoice,
  onToggleJingles,
  onToggleMusicBed,
  onTogglePodcastRoundup,
  onToggleAutoScroll,
  onSelectArchive,
  onResetDefaults,
}: SettingsDrawerProps) {
  if (!isOpen) return null;

  const enabledCount = Object.values(preferences.enabledTopics).filter(Boolean).length;

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer">
        <header className="panel-header">
          <h2 id="settings-title" className="panel-title">
            Jouw voorkeuren
          </h2>
          <button
            id="btn-close-settings"
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Sluit voorkeuren"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="panel-body">
          {/* Topic Ordering & Toggle */}
          <section className="panel-group">
            <h3 className="panel-group-title">Rubrieken & volgorde</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              Kies welke onderwerpen je wilt horen en bepaal de volgorde van jouw
              ochtendjournaal.
            </p>
            <div className="topic-order-list">
              {preferences.topicOrder.map((topicId, index) => {
                const meta = TOPIC_META[topicId];
                const isEnabled = preferences.enabledTopics[topicId];
                const isLastEnabled = isEnabled && enabledCount <= 1;

                return (
                  <div key={topicId} className="topic-order-row">
                    <label className="topic-check-label">
                      <input
                        id={`check-topic-${topicId}`}
                        type="checkbox"
                        checked={isEnabled}
                        disabled={isLastEnabled}
                        onChange={() => onToggleTopic(topicId)}
                      />
                      <span>{meta.label}</span>
                    </label>

                    <div className="reorder-btns">
                      <button
                        id={`btn-move-up-${topicId}`}
                        type="button"
                        className="order-step-btn"
                        disabled={index === 0}
                        onClick={() => onMoveTopic(topicId, -1)}
                        aria-label={`Zet ${meta.label} omhoog`}
                        title="Omhoog"
                      >
                        <ArrowUp size={14} aria-hidden="true" />
                      </button>
                      <button
                        id={`btn-move-down-${topicId}`}
                        type="button"
                        className="order-step-btn"
                        disabled={index === preferences.topicOrder.length - 1}
                        onClick={() => onMoveTopic(topicId, 1)}
                        aria-label={`Zet ${meta.label} omlaag`}
                        title="Omlaag"
                      >
                        <ArrowDown size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Briefing Length */}
          <section className="panel-group">
            <h3 className="panel-group-title">Lengte van het journaal</h3>
            <div className="length-segmented" style={{ width: 'fit-content' }}>
              {BRIEFING_LENGTH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  id={`drawer-length-${opt.id}`}
                  type="button"
                  className={`length-btn ${
                    preferences.briefingLength === opt.id ? 'length-btn--active' : ''
                  }`}
                  onClick={() => onChangeLength(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {
                BRIEFING_LENGTH_OPTIONS.find(
                  (o) => o.id === preferences.briefingLength
                )?.description
              }
            </span>
          </section>

          {/* Voice & Jingles */}
          <section className="panel-group">
            <h3 className="panel-group-title">Stem & audiostijl</h3>
            {voices.length > 0 ? (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                  Nederlandse voorleesstem
                </span>
                <select
                  id="select-tts-voice"
                  className="field-select"
                  value={preferences.voiceURI}
                  onChange={(e) => onChangeVoice(e.target.value)}
                >
                  <option value="">Automatisch beste Nederlandse stem</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="info-box">
                Dit apparaat of deze browser heeft geen ingebouwde Nederlandse
                spreekstem. Het journaal schakelt automatisch over op de{' '}
                <strong>Meelees-modus</strong>; op een gewone laptop of
                smartphone leest de browser wel hardop voor.
              </div>
            )}

            <label className="toggle-row" htmlFor="check-jingles">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Radio-jingles tussen rubrieken
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Kort akoestisch deuntje bij start en wissel van hoofdstuk
                </div>
              </div>
              <input
                id="check-jingles"
                type="checkbox"
                checked={preferences.jinglesEnabled}
                onChange={(e) => onToggleJingles(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--brand-green)' }}
              />
            </label>

            <label className="toggle-row" htmlFor="check-music-bed">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Zacht muziekbedje onder de stem
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Rustig ochtendbedje dat automatisch zachter wordt tijdens het spreken
                </div>
              </div>
              <input
                id="check-music-bed"
                type="checkbox"
                checked={preferences.musicBedEnabled}
                onChange={(e) => onToggleMusicBed(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--brand-green)' }}
              />
            </label>

            <label className="toggle-row" htmlFor="check-podcast-roundup">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Podcast-overzicht in het journaal
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Neem kort mee wat NOS, AD, Kick-off, Ajax Life &amp; Pantelic vandaag
                  bespreken
                </div>
              </div>
              <input
                id="check-podcast-roundup"
                type="checkbox"
                checked={preferences.includePodcastRoundup}
                onChange={(e) => onTogglePodcastRoundup(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--brand-green)' }}
              />
            </label>

            <label className="toggle-row" htmlFor="check-auto-scroll">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Automatisch meescrollen
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Schuif het draaiboek rustig mee naar het actuele bericht tijdens het
                  luisteren
                </div>
              </div>
              <input
                id="check-auto-scroll"
                type="checkbox"
                checked={preferences.autoScrollEnabled}
                onChange={(e) => onToggleAutoScroll(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--brand-green)' }}
              />
            </label>
          </section>

          {/* Archive */}
          {archiveList.length > 0 && (
            <section className="panel-group">
              <h3 className="panel-group-title">7-dagen archief</h3>
              <select
                id="drawer-archive-select"
                className="field-select"
                value={selectedEditionId}
                onChange={(e) => onSelectArchive(e.target.value)}
                aria-label="Kies eerdere ochtendeditie"
              >
                {archiveList.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.dateDisplay} ({entry.newsCount} berichten)
                  </option>
                ))}
              </select>
            </section>
          )}

          {/* Privacy & Reset */}
          <section className="panel-group">
            <h3 className="panel-group-title">Privacy & opslag</h3>
            <div className="info-box">
              Deze webapp gebruikt <strong>geen database</strong> en slaat{' '}
              <strong>geen persoonsgegevens</strong> op. Alleen jouw rubriek- en
              afspeelvoorkeuren blijven lokaal in je eigen browser bewaard.
            </div>
            <button
              id="btn-reset-preferences"
              type="button"
              className="btn btn-secondary"
              onClick={onResetDefaults}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Herstel standaardinstellingen
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
