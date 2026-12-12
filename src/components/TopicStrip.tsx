import { TOPIC_META } from '../constants/topics';
import type { TopicId } from '../types/briefing';

interface TopicStripProps {
  topicOrder: TopicId[];
  enabledTopics: Record<TopicId, boolean>;
  selectedTopic: TopicId | 'all';
  topicCounts: Record<TopicId, number>;
  totalCount: number;
  onSelectTopic: (topic: TopicId | 'all') => void;
}

export function TopicStrip({
  topicOrder,
  enabledTopics,
  selectedTopic,
  topicCounts,
  totalCount,
  onSelectTopic,
}: TopicStripProps) {
  return (
    <nav className="topic-strip-wrap" aria-label="Filter op voetbalrubriek">
      <div className="topic-strip">
        <button
          id="topic-filter-all"
          type="button"
          className={`topic-chip ${selectedTopic === 'all' ? 'topic-chip--active' : ''}`}
          onClick={() => onSelectTopic('all')}
          aria-pressed={selectedTopic === 'all'}
        >
          <span>Alle rubrieken</span>
          <span className="topic-count">{totalCount}</span>
        </button>

        {topicOrder.map((topicId) => {
          if (!enabledTopics[topicId]) return null;
          const meta = TOPIC_META[topicId];
          const count = topicCounts[topicId] ?? 0;
          const isActive = selectedTopic === topicId;

          return (
            <button
              key={topicId}
              id={`topic-filter-${topicId}`}
              type="button"
              className={`topic-chip ${isActive ? 'topic-chip--active' : ''}`}
              onClick={() => onSelectTopic(topicId)}
              aria-pressed={isActive}
            >
              <span>{meta.label}</span>
              <span className="topic-count">{count}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
