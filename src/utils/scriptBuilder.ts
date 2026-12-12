import { BRIEFING_LENGTH_OPTIONS, TOPIC_META } from '../constants/topics';
import type {
  BriefingEdition,
  BuiltScript,
  NewsItem,
  PodcastEpisode,
  ScriptSegment,
  TopicChapter,
  TopicId,
  UserPreferences,
} from '../types/briefing';

const WORDS_PER_MINUTE_1X = 145;

const FRICTION_RE =
  /\b(crisis|ruzie|ruziet|woedend|onwaardig|schande|kritiek|kritisch|botsing|uithaal|hekelt|zeperd|wanprestatie|schrik|rode kaart|stunt|ontslag|boos|paniek|rel|pijnlijk|dramatisch|gevaarlijk|waarschuwing|streng|clausule)\b/i;

const IMPACT_RE =
  /\b(transfer|miljoen|contract|blessure|geblesseerd|oproepen|akkoord|officieel|primeur|elftal van de week|topscorer|record|degradatie|kampioen|titelstrijd|beker|ontknoping|rentree|fit|basisplaats|gepasseerd)\b/i;

const QUOTE_RE = /['‘][^'’]{6,}['’]/;

interface ScoredNewsItem {
  item: NewsItem;
  heatScore: number;
  heatReasons: string[];
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function cleanDisplayText(raw: string): string {
  return raw
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanPodcastEpisodeTitle(rawTitle: string, showName: string): string {
  let title = cleanDisplayText(rawTitle);
  // Strip leading episode markers like "#595 - " or "S9E116: "
  title = title.replace(/^#\d+\s*[-–:]\s*/i, '');
  title = title.replace(/^S\d+E\d+\s*[-–:]\s*/i, '');
  // Strip trailing "| Pantelic Podcast | S09E16" or "I Pantelic Podcast I S09E16"
  const escapedShow = showName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  title = title.replace(
    new RegExp(`\\s*[|I]\\s*${escapedShow}(?:\\s*[|I]\\s*S\\d+E\\d+)?\\s*$`, 'i'),
    ''
  );
  title = title.replace(/\s*[|I]\s*S\d+E\d+\s*$/i, '');
  return title.trim() || cleanDisplayText(rawTitle);
}

/**
 * Past uitspraakregels toe voor Nederlandse browserspraak (TTS),
 * zonder zichtbare koppen of samenvattingen in de interface aan te passen.
 */
export function toSpokenDutch(raw: string): string {
  return cleanDisplayText(raw)
    .replace(/\s*\|\s*/g, ', ')
    .replace(/\bNU\.nl\b/g, 'nu punt nl')
    .replace(/\bKNVB\b/g, 'K N V B')
    .replace(/\bPSV\b/g, 'P S V')
    .replace(/\bAZ\b/g, 'A Z')
    .replace(/\bNEC\b/g, 'N E C')
    .replace(/\bKKD\b/g, 'K K D')
    .replace(/\bUEFA\b/g, 'U E F A')
    .replace(/\bSTVV\b/g, 'S T V V')
    .replace(/\bVAR\b/g, 'V A R')
    .replace(/\bVI\b/g, 'V I')
    .replace(/\bAD\b/g, 'A D')
    .replace(/\bNOS\b/g, 'N O S')
    .replace(/\bEK\b/g, 'E K')
    .replace(/\bWK\b/g, 'W K')
    .replace(/\bMVP\b/g, 'M V P')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreNewsHeat(item: NewsItem): ScoredNewsItem {
  const combined = `${item.title} ${item.summary}`;
  let score = 0;
  const reasons: string[] = [];

  if (FRICTION_RE.test(combined)) {
    score += 2.5;
    reasons.push('Ophef');
  }
  if (QUOTE_RE.test(item.title)) {
    score += 2.0;
    reasons.push('Citaat');
  }
  if (IMPACT_RE.test(combined)) {
    score += 1.5;
    reasons.push('Nieuws');
  }

  const publishedMs = new Date(item.publishedAt).getTime();
  if (Number.isFinite(publishedMs)) {
    const ageHours = Math.max(0, (Date.now() - publishedMs) / 3600000);
    if (ageHours < 4) {
      score += 1.5;
    } else if (ageHours < 12) {
      score += 0.8;
    }
  }

  return { item, heatScore: score, heatReasons: reasons };
}

function formatSourceLead(sourceName: string, indexInChapter: number): string {
  const templates = [
    `Bij ${sourceName}:`,
    `${sourceName} meldt:`,
    `In ${sourceName}:`,
    `Op ${sourceName}:`,
  ];
  return templates[indexInChapter % templates.length];
}

function formatItemSpeech(item: NewsItem, indexInChapter: number): string {
  const spokenSource = toSpokenDutch(item.sourceName);
  const lead = formatSourceLead(spokenSource, indexInChapter);
  const title = cleanDisplayText(item.title).replace(/[.!?]+$/, '');
  const summary = cleanDisplayText(item.summary);

  const summaryDiffers =
    summary.length > 25 &&
    summary.toLowerCase() !== title.toLowerCase() &&
    !summary.toLowerCase().startsWith(title.toLowerCase().slice(0, 35));

  const rawLine = summaryDiffers
    ? `${lead} ${title}. ${summary}`
    : `${lead} ${title}.`;
  return toSpokenDutch(rawLine);
}

function formatChapterTransition(
  topicId: TopicId,
  index: number,
  totalTopics: number,
  hasPodcastRoundup: boolean
): string {
  const meta = TOPIC_META[topicId];
  if (index === 0) {
    return `We beginnen bij ${meta.shortLead}.`;
  }
  if (index === totalTopics - 1) {
    return hasPodcastRoundup
      ? `Tot slot van het nieuws: ${meta.shortLead}.`
      : `Tot slot ${meta.shortLead}.`;
  }
  const middleTemplates = [
    `Dan ${meta.shortLead}.`,
    `Door naar ${meta.shortLead}.`,
    `Verder met ${meta.shortLead}.`,
  ];
  return middleTemplates[(index - 1) % middleTemplates.length];
}

function shortenHeadlineForTeaser(rawTitle: string, maxLen = 84): string {
  const cleaned = cleanDisplayText(rawTitle).replace(/[.!?]+$/, '');
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 45 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function concisePodcastNote(description: string, maxLen = 165): string {
  const cleaned = cleanDisplayText(description);
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const firstStop = Math.max(
    cleaned.indexOf('. '),
    cleaned.indexOf('! '),
    cleaned.indexOf('? ')
  );
  if (firstStop > 35 && firstStop <= maxLen) {
    return cleaned.slice(0, firstStop + 1).trim();
  }
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function selectPodcastHighlights(
  episodes: PodcastEpisode[],
  activeTopicIds: TopicId[],
  briefingLength: UserPreferences['briefingLength']
): PodcastEpisode[] {
  const maxShows =
    briefingLength === 'kort' ? 3 : briefingLength === 'standaard' ? 4 : 5;
  const activeSet = new Set(activeTopicIds);

  const matching = episodes.filter((ep) =>
    ep.topics.some((t) => activeSet.has(t))
  );
  const pool = matching.length > 0 ? matching : episodes;

  const picked: PodcastEpisode[] = [];
  const seenShows = new Set<string>();
  for (const ep of pool) {
    if (seenShows.has(ep.showId)) continue;
    seenShows.add(ep.showId);
    picked.push(ep);
    if (picked.length >= maxShows) break;
  }
  return picked;
}

export function buildMorningScript(
  edition: BriefingEdition | null,
  preferences: Pick<
    UserPreferences,
    'topicOrder' | 'enabledTopics' | 'briefingLength' | 'includePodcastRoundup'
  >
): BuiltScript {
  if (!edition) {
    return {
      segments: [],
      chapters: [],
      openingTeaser: '',
      podcastChapterStartIndex: null,
      podcastHighlights: [],
      usedSourceNames: [],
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
  const topicBuckets: Array<{ topicId: TopicId; items: ScoredNewsItem[] }> = [];

  for (const topicId of activeTopicIds) {
    const primaryMatches = edition.newsItems
      .filter((item) => item.primaryTopic === topicId && !usedNewsIds.has(item.id))
      .map(scoreNewsHeat)
      .sort(
        (a, b) =>
          b.heatScore - a.heatScore ||
          new Date(b.item.publishedAt).getTime() -
            new Date(a.item.publishedAt).getTime()
      );

    const secondaryMatches = edition.newsItems
      .filter(
        (item) =>
          item.primaryTopic !== topicId &&
          item.topics.includes(topicId) &&
          !usedNewsIds.has(item.id)
      )
      .map(scoreNewsHeat)
      .sort(
        (a, b) =>
          b.heatScore - a.heatScore ||
          new Date(b.item.publishedAt).getTime() -
            new Date(a.item.publishedAt).getTime()
      );

    const selected = [...primaryMatches, ...secondaryMatches].slice(0, maxPerTopic);
    for (const scored of selected) {
      usedNewsIds.add(scored.item.id);
    }
    topicBuckets.push({ topicId, items: selected });
  }

  // Determine the single hottest lead story across all included buckets
  let topScored: ScoredNewsItem | null = null;
  let topTopicId: TopicId | null = null;
  for (const bucket of topicBuckets) {
    for (const scored of bucket.items) {
      if (!topScored || scored.heatScore > topScored.heatScore) {
        topScored = scored;
        topTopicId = bucket.topicId;
      }
    }
  }

  // Pick podcast roundup highlights if enabled
  const pickedPodcasts = preferences.includePodcastRoundup
    ? selectPodcastHighlights(
        edition.podcastEpisodes,
        activeTopicIds,
        preferences.briefingLength
      )
    : [];
  const hasPodcastRoundup = pickedPodcasts.length > 0;

  const segments: ScriptSegment[] = [];
  const chapters: TopicChapter[] = [];
  const usedSourcesSet = new Set<string>();

  const totalSelectedNews = topicBuckets.reduce((sum, b) => sum + b.items.length, 0);

  // Placeholder intro segment (finalized after total word count is known)
  const introIndex = 0;
  segments.push({
    id: 'segment-intro',
    kind: 'intro',
    headline: `Ochtendeditie — ${edition.dateDisplay}`,
    spokenText: '',
    wordCount: 0,
  });

  topicBuckets.forEach((bucket, bucketIndex) => {
    const meta = TOPIC_META[bucket.topicId];
    const chapterStartIndex = segments.length;
    const chapterSegments: ScriptSegment[] = [];

    const transition = formatChapterTransition(
      bucket.topicId,
      bucketIndex,
      topicBuckets.length,
      hasPodcastRoundup
    );
    const chapterLeadText =
      bucket.items.length > 0 ? transition : `${transition} ${meta.emptyNotice}`;

    const chapterIntroSeg: ScriptSegment = {
      id: `chapter-${bucket.topicId}`,
      kind: 'chapter-intro',
      topicId: bucket.topicId,
      topicLabel: meta.label,
      headline: meta.label,
      spokenText: toSpokenDutch(chapterLeadText),
      wordCount: countWords(chapterLeadText),
    };
    segments.push(chapterIntroSeg);
    chapterSegments.push(chapterIntroSeg);

    bucket.items.forEach((scored, idx) => {
      const { item, heatReasons } = scored;
      usedSourcesSet.add(item.sourceName);
      const spokenText = formatItemSpeech(item, idx);
      const isLeadStory = topScored?.item.id === item.id;

      const newsSeg: ScriptSegment = {
        id: `news-${bucket.topicId}-${item.id}`,
        kind: 'news-item',
        topicId: bucket.topicId,
        topicLabel: meta.label,
        newsItem: item,
        isLeadStory,
        heatReasons,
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
  });

  // Podcast roundup chapter ("Wat bespreken de podcasts vandaag?")
  let podcastChapterStartIndex: number | null = null;
  const podcastHighlights: ScriptSegment[] = [];

  if (hasPodcastRoundup) {
    podcastChapterStartIndex = segments.length;
    const podcastIntroText =
      'En dit bespreken de bekende Nederlandse voetbalpodcasts vandaag.';
    segments.push({
      id: 'chapter-podcasts-intro',
      kind: 'podcast-intro',
      headline: 'Wat bespreken de podcasts vandaag?',
      spokenText: toSpokenDutch(podcastIntroText),
      wordCount: countWords(podcastIntroText),
    });

    pickedPodcasts.forEach((ep, idx) => {
      usedSourcesSet.add(ep.showName);
      const cleanEpTitle = cleanPodcastEpisodeTitle(ep.title, ep.showName);
      const note = concisePodcastNote(ep.description, 165);
      const lead =
        idx === 0
          ? `In ${ep.showName}:`
          : idx % 2 === 1
          ? `Bij ${ep.showName}:`
          : `Verder in ${ep.showName}:`;

      const spokenRaw = note
        ? `${lead} ${cleanEpTitle}. ${note}`
        : `${lead} ${cleanEpTitle}.`;
      const spokenText = toSpokenDutch(spokenRaw);

      const podSeg: ScriptSegment = {
        id: `podcast-roundup-${ep.id}`,
        kind: 'podcast-highlight',
        podcastEpisode: ep,
        headline: `${ep.showName} — ${cleanEpTitle}`,
        spokenText,
        wordCount: countWords(spokenText),
      };
      segments.push(podSeg);
      podcastHighlights.push(podSeg);
    });
  }

  const usedSourceNames = Array.from(usedSourcesSet);
  const spokenSourcesList =
    usedSourceNames.length > 1
      ? `${usedSourceNames.slice(0, -1).map(toSpokenDutch).join(', ')} en ${toSpokenDutch(
          usedSourceNames[usedSourceNames.length - 1]
        )}`
      : usedSourceNames[0]
      ? toSpokenDutch(usedSourceNames[0])
      : '';

  const outroText = spokenSourcesList
    ? `Bronnen in dit journaal: ${spokenSourcesList}. Alle hele artikelen en podcastafleveringen staan direct voor je klaar. Fijne dag en tot morgenochtend acht uur!`
    : 'Dat was het journaal van De 08:00 Aftrap. Fijne dag en tot morgenochtend acht uur!';

  segments.push({
    id: 'segment-outro',
    kind: 'outro',
    headline: 'Bronnen & afsluiting',
    spokenText: outroText,
    wordCount: countWords(outroText),
  });

  // Build crisp opening teaser from top story (+ optional second distinct topic story)
  let secondaryTeaserItem: ScoredNewsItem | null = null;
  for (const bucket of topicBuckets) {
    if (bucket.topicId === topTopicId) continue;
    if (bucket.items[0]) {
      if (
        !secondaryTeaserItem ||
        bucket.items[0].heatScore > secondaryTeaserItem.heatScore
      ) {
        secondaryTeaserItem = bucket.items[0];
      }
    }
  }

  let openingTeaser = '';
  if (topScored) {
    const firstPart = shortenHeadlineForTeaser(topScored.item.title, 78);
    if (secondaryTeaserItem) {
      const secondPart = shortenHeadlineForTeaser(
        secondaryTeaserItem.item.title,
        68
      );
      openingTeaser = `Vandaag onder meer: ${firstPart} — en ${secondPart}`;
    } else {
      openingTeaser = `Vandaag onder meer: ${firstPart}`;
    }
  }

  const bodyWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
  const approxMinutes = Math.max(
    1,
    Math.round((bodyWords + 32) / WORDS_PER_MINUTE_1X)
  );
  const minutePhrase =
    approxMinutes === 1 ? 'ongeveer één minuut' : `ongeveer ${approxMinutes} minuten`;

  const spokenIntro =
    totalSelectedNews > 0 && openingTeaser
      ? toSpokenDutch(
          `Goedemorgen. ${edition.dateDisplay}, De 08:00 Aftrap. ${openingTeaser}. In ${minutePhrase} ben je helemaal bij.`
        )
      : totalSelectedNews > 0
      ? toSpokenDutch(
          `Goedemorgen. ${edition.dateDisplay}, De 08:00 Aftrap. In ${minutePhrase} ben je helemaal bij over het laatste voetbalnieuws.`
        )
      : toSpokenDutch(
          `Goedemorgen. ${edition.dateDisplay}, De 08:00 Aftrap. Op dit moment zijn er voor jouw geselecteerde rubrieken nog geen nieuwe berichten binnengekomen.`
        );

  segments[introIndex] = {
    ...segments[introIndex],
    spokenText: spokenIntro,
    wordCount: countWords(spokenIntro),
  };

  const totalWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
  const estimatedSecondsAt1x = Math.max(
    30,
    Math.round((totalWords / WORDS_PER_MINUTE_1X) * 60)
  );

  return {
    segments,
    chapters,
    openingTeaser,
    podcastChapterStartIndex,
    podcastHighlights,
    usedSourceNames,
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
