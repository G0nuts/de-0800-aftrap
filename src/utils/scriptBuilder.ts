import { BRIEFING_LENGTH_OPTIONS, TOPIC_META } from '../constants/topics';
import type {
  BriefingEdition,
  BuiltScript,
  NewsItem,
  ScriptSegment,
  TopicChapter,
  TopicId,
  UserPreferences,
} from '../types/briefing';

const WORDS_PER_MINUTE_1X = 145;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatSourceLead(sourceName: string, indexInChapter: number): string {
  const templates = [
    `Volgens ${sourceName}`,
    `${sourceName} meldt`,
    `Bij ${sourceName} valt te lezen`,
    `Ook ${sourceName} bericht`,
  ];
  return templates[indexInChapter % templates.length];
}

function formatItemSpeech(item: NewsItem, indexInChapter: number): string {
  const lead = formatSourceLead(item.sourceName, indexInChapter);
  const title = cleanSpeechText(item.title).replace(/[.!?]+$/, '');
  const summary = cleanSpeechText(item.summary);

  const summaryDiffers =
    summary.length > 25 &&
    summary.toLowerCase() !== title.toLowerCase() &&
    !summary.toLowerCase().startsWith(title.toLowerCase().slice(0, 35));

  if (summaryDiffers) {
    return `${lead}: ${title}. ${summary}`;
  }
  return `${lead}: ${title}.`;
}

export function buildMorningScript(
  edition: BriefingEdition | null,
  preferences: Pick<
    UserPreferences,
    'topicOrder' | 'enabledTopics' | 'briefingLength'
  >
): BuiltScript {
  if (!edition) {
    return {
      segments: [],
      chapters: [],
      totalWords: 0,
      estimatedSecondsAt1x: 0,
      includedNewsCount: 0,
    };
  }

  const lengthSpec =
    BRIEFING_LENGTH_OPTIONS.find((o) => o.id === preferences.briefingLength) ??
    BRIEFING_LENGTH_OPTIONS[1];
  const maxPerTopic = lengthSpec.maxPerTopic;

  const activeTopicIds: TopicId[] = preferences.topicOrder.filter(
    (topicId) => preferences.enabledTopics[topicId]
  );

  const usedNewsIds = new Set<string>();
  const topicBuckets: Array<{ topicId: TopicId; items: NewsItem[] }> = [];

  for (const topicId of activeTopicIds) {
    const primaryMatches = edition.newsItems.filter(
      (item) => item.primaryTopic === topicId && !usedNewsIds.has(item.id)
    );
    const secondaryMatches = edition.newsItems.filter(
      (item) =>
        item.primaryTopic !== topicId &&
        item.topics.includes(topicId) &&
        !usedNewsIds.has(item.id)
    );

    const selected = [...primaryMatches, ...secondaryMatches].slice(0, maxPerTopic);
    for (const item of selected) {
      usedNewsIds.add(item.id);
    }
    topicBuckets.push({ topicId, items: selected });
  }

  const activeTopicLabels = activeTopicIds.map((id) => TOPIC_META[id].label);
  const topicListSpoken =
    activeTopicLabels.length > 1
      ? `${activeTopicLabels.slice(0, -1).join(', ')} en ${
          activeTopicLabels[activeTopicLabels.length - 1]
        }`
      : activeTopicLabels[0] ?? 'het laatste voetbalnieuws';

  const segments: ScriptSegment[] = [];
  const chapters: TopicChapter[] = [];

  const totalSelectedNews = topicBuckets.reduce((sum, b) => sum + b.items.length, 0);

  // Intro placeholder first, then refine exact estimated minutes once total words are known
  const introIndex = 0;
  segments.push({
    id: 'segment-intro',
    kind: 'intro',
    headline: `Ochtendeditie — ${edition.dateDisplay}`,
    spokenText: '',
    wordCount: 0,
  });

  for (const bucket of topicBuckets) {
    const meta = TOPIC_META[bucket.topicId];
    const chapterStartIndex = segments.length;
    const chapterSegments: ScriptSegment[] = [];

    const chapterLeadText =
      bucket.items.length > 0
        ? meta.spokenLead
        : `${meta.spokenLead} ${meta.emptyNotice}`;

    const chapterIntroSeg: ScriptSegment = {
      id: `chapter-${bucket.topicId}`,
      kind: 'chapter-intro',
      topicId: bucket.topicId,
      topicLabel: meta.label,
      headline: meta.label,
      spokenText: chapterLeadText,
      wordCount: countWords(chapterLeadText),
    };
    segments.push(chapterIntroSeg);
    chapterSegments.push(chapterIntroSeg);

    bucket.items.forEach((item, idx) => {
      const spokenText = formatItemSpeech(item, idx);
      const newsSeg: ScriptSegment = {
        id: `news-${bucket.topicId}-${item.id}`,
        kind: 'news-item',
        topicId: bucket.topicId,
        topicLabel: meta.label,
        newsItem: item,
        headline: item.title,
        spokenText,
        wordCount: countWords(spokenText),
      };
      segments.push(newsSeg);
      chapterSegments.push(newsSeg);
    });

    chapters.push({
      topicId: bucket.topicId,
      label: meta.label,
      itemCount: bucket.items.length,
      startSegmentIndex: chapterStartIndex,
      segments: chapterSegments,
    });
  }

  const outroText =
    edition.podcastEpisodes.length > 0
      ? 'Dat was jouw voetbaljournaal van De 08:00 Aftrap. Zin om nog even door te luisteren? Hieronder staan de nieuwste afleveringen van bekende Nederlandse voetbalpodcasts direct voor je klaar. Fijne dag en tot morgenochtend acht uur!'
      : 'Dat was jouw voetbaljournaal van De 08:00 Aftrap. Fijne dag gewenst en tot morgenochtend acht uur!';

  segments.push({
    id: 'segment-outro',
    kind: 'outro',
    headline: 'Afsluiting & doorluisteren',
    spokenText: outroText,
    wordCount: countWords(outroText),
  });

  // Compute words before finalizing intro so the spoken duration estimate is accurate
  const bodyWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
  const approxMinutes = Math.max(
    1,
    Math.round((bodyWords + 35) / WORDS_PER_MINUTE_1X)
  );
  const minutePhrase = approxMinutes === 1 ? 'ongeveer één minuut' : `ongeveer ${approxMinutes} minuten`;

  const introText =
    totalSelectedNews > 0
      ? `Goedemorgen! Welkom bij De 08:00 Aftrap van ${edition.dateDisplay}. In ${minutePhrase} ben je helemaal bij over ${topicListSpoken}.`
      : `Goedemorgen! Welkom bij De 08:00 Aftrap van ${edition.dateDisplay}. Op dit moment zijn er voor jouw geselecteerde rubrieken nog geen nieuwe berichten binnengekomen.`;

  segments[introIndex] = {
    ...segments[introIndex],
    spokenText: introText,
    wordCount: countWords(introText),
  };

  const totalWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
  const estimatedSecondsAt1x = Math.max(
    30,
    Math.round((totalWords / WORDS_PER_MINUTE_1X) * 60)
  );

  return {
    segments,
    chapters,
    totalWords,
    estimatedSecondsAt1x,
    includedNewsCount: totalSelectedNews,
  };
}

export function formatDurationClock(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || !Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '0:00';
  }
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationMinutesLabel(
  secondsAt1x: number,
  playbackRate = 1
): string {
  const adjusted = secondsAt1x / Math.max(0.5, playbackRate);
  const mins = Math.max(1, Math.round(adjusted / 60));
  return `~${mins} min`;
}

export function formatRelativeTimeNl(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 2) return 'zojuist';
  if (diffMins < 60) return `${diffMins} min geleden`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} uur geleden`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'gisteren';
  if (diffDays < 7) return `${diffDays} dagen geleden`;
  return new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}
