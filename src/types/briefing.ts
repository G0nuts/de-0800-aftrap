export type TopicId =
  | 'ajax'
  | 'nederlands-voetbal'
  | 'champions-league'
  | 'europa-league'
  | 'conference-league'
  | 'nederlands-elftal';

export type BriefingLength = 'kort' | 'standaard' | 'uitgebreid';

export type PlayerMode = 'briefing' | 'podcast';

export interface SourceStatus {
  id: string;
  name: string;
  kind: 'news' | 'podcast';
  ok: boolean;
  itemCount: number;
  error?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  url: string;
  publishedAt: string;
  topics: TopicId[];
  primaryTopic: TopicId;
  imageUrl?: string;
}

export interface PodcastEpisode {
  id: string;
  showId: string;
  showName: string;
  publisher: string;
  title: string;
  description: string;
  audioUrl: string;
  link: string;
  imageUrl?: string;
  publishedAt: string;
  durationSeconds: number | null;
  topics: TopicId[];
}

export interface BriefingEdition {
  id: string;
  editionType: 'morning-0800' | 'live';
  editionLabel: string;
  generatedAt: string;
  dateDisplay: string;
  newsItems: NewsItem[];
  podcastEpisodes: PodcastEpisode[];
  sources: SourceStatus[];
}

export interface ArchiveIndexEntry {
  id: string;
  dateDisplay: string;
  editionLabel: string;
  generatedAt: string;
  newsCount: number;
  podcastCount: number;
  path: string;
}

export interface ScriptSegment {
  id: string;
  kind:
    | 'intro'
    | 'chapter-intro'
    | 'news-item'
    | 'podcast-intro'
    | 'podcast-highlight'
    | 'outro';
  topicId?: TopicId;
  topicLabel?: string;
  newsItem?: NewsItem;
  podcastEpisode?: PodcastEpisode;
  isLeadStory?: boolean;
  heatReasons?: string[];
  headline?: string;
  spokenText: string;
  wordCount: number;
}

export interface TopicChapter {
  topicId: TopicId;
  label: string;
  itemCount: number;
  startSegmentIndex: number;
  segments: ScriptSegment[];
}

export interface BuiltScript {
  segments: ScriptSegment[];
  chapters: TopicChapter[];
  openingTeaser: string;
  podcastChapterStartIndex: number | null;
  podcastHighlights: ScriptSegment[];
  usedSourceNames: string[];
  totalWords: number;
  estimatedSecondsAt1x: number;
  includedNewsCount: number;
}

export interface PodcastProgressEntry {
  currentTime: number;
  duration: number;
  completed: boolean;
  updatedAt: number;
}

export type PodcastProgressMap = Record<string, PodcastProgressEntry>;

export interface UserPreferences {
  topicOrder: TopicId[];
  enabledTopics: Record<TopicId, boolean>;
  briefingLength: BriefingLength;
  playbackRate: number;
  voiceURI: string;
  jinglesEnabled: boolean;
  musicBedEnabled: boolean;
  includePodcastRoundup: boolean;
  autoScrollEnabled: boolean;
  browserReminderEnabled: boolean;
  lastNotifiedEditionId: string;
}
