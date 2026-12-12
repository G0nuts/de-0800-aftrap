export interface SourceStatus {
  id: string;
  name: string;
  kind: 'news' | 'podcast';
  ok: boolean;
  itemCount: number;
  error?: string;
}

export interface RawNewsItem {
  id: string;
  title: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  url: string;
  publishedAt: string;
  topics: string[];
  primaryTopic: string;
  imageUrl?: string;
}

export interface RawPodcastEpisode {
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
  topics: string[];
}

export interface RawBriefingEdition {
  id: string;
  editionType: 'morning-0800' | 'live';
  editionLabel: string;
  generatedAt: string;
  dateDisplay: string;
  newsItems: RawNewsItem[];
  podcastEpisodes: RawPodcastEpisode[];
  sources: SourceStatus[];
}

export function buildLiveBriefing(options?: {
  editionType?: 'morning-0800' | 'live';
  now?: Date;
}): Promise<RawBriefingEdition>;
