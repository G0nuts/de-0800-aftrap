import { CheckCircle2, ExternalLink, Headphones, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { TOPIC_META } from '../constants/topics';
import type {
  PodcastEpisode,
  PodcastProgressMap,
  TopicId,
} from '../types/briefing';
import { formatDurationClock, formatRelativeTimeNl } from '../utils/scriptBuilder';

interface PodcastShelfProps {
  episodes: PodcastEpisode[];
  selectedTopic: TopicId | 'all';
  searchQuery: string;
  activeEpisodeId: string | null;
  isPodcastPlaying: boolean;
  podcastProgress: PodcastProgressMap;
  onPlayEpisode: (episode: PodcastEpisode) => void;
  onClearTopicFilter: () => void;
  onClearSearch: () => void;
}

const SHOW_INITIALS: Record<string, string> = {
  'nos-voetbalpodcast': 'NOS',
  'ad-voetbalpodcast': 'AD',
  'kick-off': 'KO',
  'ajax-life': 'AL',
  pantelic: 'PP',
};

function PodcastArtwork({ episode }: { episode: PodcastEpisode }) {
  const [broken, setBroken] = useState(false);

  if (!episode.imageUrl || broken) {
    return (
      <div className="podcast-art-fallback" aria-hidden="true">
        {SHOW_INITIALS[episode.showId] ?? 'NL'}
      </div>
    );
  }

  return (
    <img
      src={episode.imageUrl}
      alt={`Omslag van ${episode.showName}`}
      className="podcast-art"
      loading="lazy"
      onError={() => setBroken(true)}
    />
  );
}

export function PodcastShelf({
  episodes,
  selectedTopic,
  searchQuery,
  activeEpisodeId,
  isPodcastPlaying,
  podcastProgress,
  onPlayEpisode,
  onClearTopicFilter,
  onClearSearch,
}: PodcastShelfProps) {
  const [selectedShow, setSelectedShow] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const shows = Array.from(
    new Map(episodes.map((ep) => [ep.showId, ep.showName])).entries()
  );

  const filteredByTopic =
    selectedTopic === 'all'
      ? episodes
      : episodes.filter((ep) => ep.topics.includes(selectedTopic));

  const filteredByShow =
    selectedShow === 'all'
      ? filteredByTopic
      : filteredByTopic.filter((ep) => ep.showId === selectedShow);

  const visibleEpisodes = normalizedQuery
    ? filteredByShow.filter((ep) =>
        `${ep.title} ${ep.description} ${ep.showName}`
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : filteredByShow;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="podcast-shelf" aria-labelledby="podcasts-heading">
      <div className="section-header" style={{ marginBottom: 4 }}>
        <h2 id="podcasts-heading" className="section-title">
          Bekende Nederlandse podcasts
        </h2>
        <span className="section-meta">Direct luisteren</span>
      </div>

      {shows.length > 1 && (
        <div
          className="show-filter-row"
          role="group"
          aria-label="Filter op podcastshow"
        >
          <button
            id="show-filter-all"
            type="button"
            className={`show-pill ${selectedShow === 'all' ? 'show-pill--active' : ''}`}
            onClick={() => setSelectedShow('all')}
          >
            Alle shows
          </button>
          {shows.map(([showId, showName]) => (
            <button
              key={showId}
              id={`show-filter-${showId}`}
              type="button"
              className={`show-pill ${
                selectedShow === showId ? 'show-pill--active' : ''
              }`}
              onClick={() => setSelectedShow(showId)}
            >
              {showName}
            </button>
          ))}
        </div>
      )}

      {visibleEpisodes.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 10px' }}>
            Geen afleveringen gevonden voor de huidige filtercombinatie.
          </p>
          <button
            id="btn-reset-podcast-filters"
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSelectedShow('all');
              onClearTopicFilter();
              onClearSearch();
            }}
          >
            Toon alle afleveringen
          </button>
        </div>
      ) : (
        visibleEpisodes.map((ep) => {
          const isCurrent = activeEpisodeId === ep.id;
          const isPlayingThis = isCurrent && isPodcastPlaying;
          const isExpanded = Boolean(expandedIds[ep.id]);
          const durationText = ep.durationSeconds
            ? formatDurationClock(ep.durationSeconds)
            : 'Audio';

          const saved = podcastProgress[ep.id];
          const totalDur = saved?.duration || ep.durationSeconds || 0;
          const hasResumePoint = Boolean(
            saved && !saved.completed && saved.currentTime >= 10
          );
          const progressPct =
            saved && totalDur > 0
              ? Math.min(100, Math.round((saved.currentTime / totalDur) * 100))
              : 0;

          return (
            <article
              key={ep.id}
              className={`podcast-card ${
                isCurrent ? 'podcast-card--playing' : ''
              }`}
            >
              <div className="podcast-card-head">
                <PodcastArtwork episode={ep} />
                <div className="podcast-info">
                  <div className="podcast-show-line">
                    <span className="podcast-show-name">{ep.showName}</span>
                    <span>·</span>
                    <span className="mono-stat">{durationText}</span>
                    <span>·</span>
                    <span>{formatRelativeTimeNl(ep.publishedAt)}</span>
                    {saved?.completed && (
                      <span className="podcast-completed-badge">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        Beluisterd
                      </span>
                    )}
                  </div>
                  <h3 className="podcast-title">{ep.title}</h3>
                </div>
              </div>

              {ep.description && (
                <div>
                  <p
                    className={`podcast-desc ${
                      isExpanded ? 'podcast-desc--expanded' : ''
                    }`}
                  >
                    {ep.description}
                  </p>
                  {ep.description.length > 110 && (
                    <button
                      type="button"
                      className="podcast-more-btn"
                      onClick={() => toggleExpand(ep.id)}
                    >
                      {isExpanded ? 'Minder tonen' : 'Lees samenvatting'}
                    </button>
                  )}
                </div>
              )}

              {hasResumePoint && saved && (
                <div className="podcast-saved-progress">
                  <div className="podcast-saved-track">
                    <div
                      className="podcast-saved-fill"
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                  <span className="mono-stat">
                    Verder bij {formatDurationClock(saved.currentTime)}
                  </span>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ep.topics.slice(0, 3).map((topicId) => {
                  const meta = TOPIC_META[topicId];
                  if (!meta) return null;
                  return (
                    <span
                      key={topicId}
                      className="topic-badge"
                      style={{
                        backgroundColor: meta.badgeBg,
                        color: meta.badgeText,
                        borderColor: meta.badgeBorder,
                        fontSize: '0.72rem',
                        padding: '2px 8px',
                      }}
                    >
                      {meta.shortLabel}
                    </span>
                  );
                })}
              </div>

              <div className="podcast-card-foot">
                <button
                  id={`btn-play-podcast-${ep.id}`}
                  type="button"
                  className={`podcast-play-btn ${
                    isPlayingThis ? 'podcast-play-btn--active' : ''
                  }`}
                  onClick={() => onPlayEpisode(ep)}
                >
                  {isPlayingThis ? (
                    <>
                      <Pause size={14} aria-hidden="true" />
                      Pauzeer aflevering
                    </>
                  ) : (
                    <>
                      <Play size={14} aria-hidden="true" />
                      {isCurrent
                        ? 'Hervat aflevering'
                        : hasResumePoint
                        ? `Hervat (${formatDurationClock(saved!.currentTime)})`
                        : 'Beluister'}
                    </>
                  )}
                </button>

                <a
                  href={ep.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="external-link"
                >
                  <Headphones size={13} aria-hidden="true" />
                  Bronpagina
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })
      )}
    </aside>
  );
}
