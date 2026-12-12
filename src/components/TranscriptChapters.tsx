import { ExternalLink, Headphones, Pause, Play, Sparkles, Volume2 } from 'lucide-react';
import { TOPIC_META } from '../constants/topics';
import type {
  PodcastEpisode,
  ScriptSegment,
  TopicChapter,
  TopicId,
} from '../types/briefing';
import {
  cleanPodcastEpisodeTitle,
  formatRelativeTimeNl,
} from '../utils/scriptBuilder';

interface TranscriptChaptersProps {
  chapters: TopicChapter[];
  segments: ScriptSegment[];
  openingTeaser: string;
  podcastHighlights: ScriptSegment[];
  podcastChapterStartIndex: number | null;
  usedSourceNames: string[];
  selectedTopic: TopicId | 'all';
  activeSegmentIndex: number;
  isBriefingActive: boolean;
  activePodcastId: string | null;
  isPodcastPlaying: boolean;
  onPlayFromSegment: (segmentIndex: number) => void;
  onPlayPodcastEpisode: (episode: PodcastEpisode) => void;
}

export function TranscriptChapters({
  chapters,
  segments,
  openingTeaser,
  podcastHighlights,
  podcastChapterStartIndex,
  usedSourceNames,
  selectedTopic,
  activeSegmentIndex,
  isBriefingActive,
  activePodcastId,
  isPodcastPlaying,
  onPlayFromSegment,
  onPlayPodcastEpisode,
}: TranscriptChaptersProps) {
  const visibleChapters =
    selectedTopic === 'all'
      ? chapters
      : chapters.filter((c) => c.topicId === selectedTopic);

  const visiblePodcastHighlights =
    selectedTopic === 'all'
      ? podcastHighlights
      : podcastHighlights.filter(
          (seg) => seg.podcastEpisode?.topics.includes(selectedTopic)
        );

  const segmentIndexMap = new Map<string, number>();
  segments.forEach((seg, idx) => segmentIndexMap.set(seg.id, idx));

  const isIntroPlaying = isBriefingActive && activeSegmentIndex === 0;

  return (
    <section aria-labelledby="draaiboek-heading">
      <div className="section-header">
        <h2 id="draaiboek-heading" className="section-title">
          Draaiboek van het journaal
        </h2>
        <span className="section-meta">
          Klik op een bericht om vanaf dat punt te luisteren
        </span>
      </div>

      {selectedTopic === 'all' && openingTeaser && (
        <div
          className={`intro-lead-card ${
            isIntroPlaying ? 'intro-lead-card--active' : ''
          }`}
        >
          <div className="intro-lead-top">
            <span className="intro-lead-kicker">Vandaag in dit journaal</span>
            <button
              id="btn-play-intro-teaser"
              type="button"
              className="news-play-inline"
              onClick={() => onPlayFromSegment(0)}
            >
              <Play size={13} aria-hidden="true" />
              Speel vanaf begin
            </button>
          </div>
          <p className="intro-lead-text">{openingTeaser}</p>
        </div>
      )}

      {visibleChapters.length === 0 ? (
        <div className="empty-state">
          Er zijn op dit moment geen actieve rubrieken geselecteerd. Open{' '}
          <strong>Voorkeuren</strong> om rubrieken aan te zetten.
        </div>
      ) : (
        <div className="chapters-stack">
          {visibleChapters.map((chapter) => {
            const meta = TOPIC_META[chapter.topicId];
            const newsSegments = chapter.segments.filter(
              (s) => s.kind === 'news-item' && s.newsItem
            );

            return (
              <article key={chapter.topicId} className="chapter-card">
                <header className="chapter-header">
                  <div className="chapter-header-left">
                    <span
                      className="topic-badge"
                      style={{
                        backgroundColor: meta.badgeBg,
                        color: meta.badgeText,
                        borderColor: meta.badgeBorder,
                      }}
                    >
                      {meta.label}
                    </span>
                    <span className="chapter-count">
                      {newsSegments.length}{' '}
                      {newsSegments.length === 1 ? 'bericht' : 'berichten'}
                    </span>
                  </div>

                  <button
                    id={`btn-play-chapter-${chapter.topicId}`}
                    type="button"
                    className="chapter-play-btn"
                    onClick={() => onPlayFromSegment(chapter.startSegmentIndex)}
                  >
                    <Play size={13} aria-hidden="true" />
                    Start vanaf hier
                  </button>
                </header>

                <div className="chapter-items">
                  {newsSegments.length === 0 ? (
                    <div className="news-row">
                      <p className="news-summary">{meta.emptyNotice}</p>
                    </div>
                  ) : (
                    newsSegments.map((seg) => {
                      const item = seg.newsItem!;
                      const segIndex = segmentIndexMap.get(seg.id) ?? 0;
                      const isCurrent =
                        isBriefingActive && activeSegmentIndex === segIndex;

                      return (
                        <div
                          key={seg.id}
                          className={`news-row ${
                            isCurrent ? 'news-row--active' : ''
                          }`}
                        >
                          <div className="news-row-top">
                            <span className="news-source-wrap">
                              <span className="source-tag">{item.sourceName}</span>
                              {seg.isLeadStory && (
                                <span className="lead-story-tag">
                                  <Sparkles size={11} aria-hidden="true" />
                                  Hoofdpunt
                                </span>
                              )}
                              {isCurrent && (
                                <span className="speaking-now-tag">
                                  <Volume2 size={13} aria-hidden="true" />
                                  Nu aan het woord
                                </span>
                              )}
                            </span>
                            <span>{formatRelativeTimeNl(item.publishedAt)}</span>
                          </div>

                          <button
                            id={`btn-play-item-${item.id}`}
                            type="button"
                            className="news-title-btn"
                            onClick={() => onPlayFromSegment(segIndex)}
                          >
                            {item.title}
                          </button>

                          {item.summary &&
                            item.summary.toLowerCase() !==
                              item.title.toLowerCase() && (
                              <p className="news-summary">{item.summary}</p>
                            )}

                          <div className="news-actions">
                            <button
                              type="button"
                              className="news-play-inline"
                              onClick={() => onPlayFromSegment(segIndex)}
                            >
                              <Play size={13} aria-hidden="true" />
                              Speel vanaf dit bericht
                            </button>

                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="external-link"
                            >
                              Lees bij {item.sourceName}
                              <ExternalLink size={13} aria-hidden="true" />
                            </a>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </article>
            );
          })}

          {visiblePodcastHighlights.length > 0 &&
            podcastChapterStartIndex !== null && (
              <article
                className="chapter-card"
                aria-labelledby="podcast-roundup-heading"
              >
                <header className="chapter-header">
                  <div className="chapter-header-left">
                    <span
                      id="podcast-roundup-heading"
                      className="topic-badge"
                      style={{
                        backgroundColor: '#E7F3EC',
                        color: '#145335',
                        borderColor: '#BBE0CC',
                      }}
                    >
                      <Headphones size={13} aria-hidden="true" />
                      Wat bespreken de podcasts vandaag?
                    </span>
                    <span className="chapter-count">
                      {visiblePodcastHighlights.length}{' '}
                      {visiblePodcastHighlights.length === 1 ? 'show' : 'shows'}
                    </span>
                  </div>

                  <button
                    id="btn-play-chapter-podcasts"
                    type="button"
                    className="chapter-play-btn"
                    onClick={() => {
                      const firstSeg = visiblePodcastHighlights[0];
                      const targetIndex =
                        selectedTopic === 'all'
                          ? podcastChapterStartIndex
                          : segmentIndexMap.get(firstSeg.id) ??
                            podcastChapterStartIndex;
                      onPlayFromSegment(targetIndex);
                    }}
                  >
                    <Play size={13} aria-hidden="true" />
                    Start vanaf hier
                  </button>
                </header>

                <div className="chapter-items">
                  {visiblePodcastHighlights.map((seg) => {
                    const ep = seg.podcastEpisode!;
                    const segIndex = segmentIndexMap.get(seg.id) ?? 0;
                    const isCurrent =
                      isBriefingActive && activeSegmentIndex === segIndex;
                    const isPlayingThisMp3 =
                      activePodcastId === ep.id && isPodcastPlaying;
                    const cleanTitle = cleanPodcastEpisodeTitle(
                      ep.title,
                      ep.showName
                    );

                    return (
                      <div
                        key={seg.id}
                        className={`news-row ${
                          isCurrent ? 'news-row--active' : ''
                        }`}
                      >
                        <div className="news-row-top">
                          <span className="news-source-wrap">
                            <span className="source-tag">{ep.showName}</span>
                            {isCurrent && (
                              <span className="speaking-now-tag">
                                <Volume2 size={13} aria-hidden="true" />
                                Nu aan het woord
                              </span>
                            )}
                          </span>
                          <span>{formatRelativeTimeNl(ep.publishedAt)}</span>
                        </div>

                        <button
                          id={`btn-play-roundup-${ep.id}`}
                          type="button"
                          className="news-title-btn"
                          onClick={() => onPlayFromSegment(segIndex)}
                        >
                          {cleanTitle}
                        </button>

                        {ep.description && (
                          <p className="news-summary">{ep.description}</p>
                        )}

                        <div className="news-actions">
                          <button
                            type="button"
                            className="news-play-inline"
                            onClick={() => onPlayFromSegment(segIndex)}
                          >
                            <Play size={13} aria-hidden="true" />
                            Speel in journaal
                          </button>

                          <button
                            id={`btn-jump-podcast-${ep.id}`}
                            type="button"
                            className="podcast-jump-btn"
                            onClick={() => onPlayPodcastEpisode(ep)}
                          >
                            {isPlayingThisMp3 ? (
                              <>
                                <Pause size={13} aria-hidden="true" />
                                Pauzeer aflevering
                              </>
                            ) : (
                              <>
                                <Headphones size={13} aria-hidden="true" />
                                Luister hele aflevering
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            )}
        </div>
      )}

      {usedSourceNames.length > 0 && (
        <div className="sources-credit-bar">
          <strong>Bronvermelding van deze uitzending:</strong>{' '}
          {usedSourceNames.join(' · ')}
        </div>
      )}
    </section>
  );
}
