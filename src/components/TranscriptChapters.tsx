import { ExternalLink, Play, Volume2 } from 'lucide-react';
import { TOPIC_META } from '../constants/topics';
import type { ScriptSegment, TopicChapter, TopicId } from '../types/briefing';
import { formatRelativeTimeNl } from '../utils/scriptBuilder';

interface TranscriptChaptersProps {
  chapters: TopicChapter[];
  segments: ScriptSegment[];
  selectedTopic: TopicId | 'all';
  activeSegmentIndex: number;
  isBriefingActive: boolean;
  onPlayFromSegment: (segmentIndex: number) => void;
}

export function TranscriptChapters({
  chapters,
  segments,
  selectedTopic,
  activeSegmentIndex,
  isBriefingActive,
  onPlayFromSegment,
}: TranscriptChaptersProps) {
  const visibleChapters =
    selectedTopic === 'all'
      ? chapters
      : chapters.filter((c) => c.topicId === selectedTopic);

  const segmentIndexMap = new Map<string, number>();
  segments.forEach((seg, idx) => segmentIndexMap.set(seg.id, idx));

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
                              {isCurrent && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    color: 'var(--brand-green)',
                                    fontWeight: 700,
                                  }}
                                >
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
        </div>
      )}
    </section>
  );
}
