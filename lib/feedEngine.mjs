import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';

export const TOPIC_PRIORITY = [
  'ajax',
  'champions-league',
  'europa-league',
  'conference-league',
  'nederlands-elftal',
  'nederlands-voetbal',
];

export const NEWS_SOURCES = [
  { id: 'nos', name: 'NOS Voetbal', url: 'https://feeds.nos.nl/nosvoetbal' },
  { id: 'vi', name: 'Voetbal International', url: 'https://www.vi.nl/feed/news.xml' },
  { id: 'vp', name: 'VoetbalPrimeur', url: 'https://www.voetbalprimeur.nl/rss.xml' },
  { id: 'ad', name: 'AD Voetbal', url: 'https://www.ad.nl/voetbal/rss.xml' },
  { id: 'telegraaf', name: 'De Telegraaf', url: 'https://www.telegraaf.nl/sport/voetbal/rss' },
  { id: 'nu-sport', name: 'NU.nl Sport', url: 'https://www.nu.nl/rss/Sport' },
];

export const PODCAST_SOURCES = [
  {
    id: 'nos-voetbalpodcast',
    name: 'NOS Voetbalpodcast',
    publisher: 'NOS / NPO Radio 1',
    url: 'https://podcast.npo.nl/feed/nos-voetbalpodcast.xml',
  },
  {
    id: 'ad-voetbalpodcast',
    name: 'AD Voetbalpodcast',
    publisher: 'Algemeen Dagblad',
    url: 'https://www.omnycontent.com/d/playlist/33dbd2dc-d464-471d-9feb-abae00330078/6b7fd3a5-faa4-49d7-8618-abae007e950b/176c1b6c-c144-48c0-9b70-abae007e950b/podcast.rss',
  },
  {
    id: 'kick-off',
    name: 'Kick-off',
    publisher: 'De Telegraaf',
    url: 'https://www.omnycontent.com/d/playlist/fdd7ab40-270d-4a1e-a257-acd200da1324/f12b3a33-c5e5-4921-bb11-ae030151489d/244539d5-19fe-4548-a2dd-ae03015148c2/podcast.rss',
  },
  {
    id: 'ajax-life',
    name: 'Ajax Life Podcast',
    publisher: 'SV Ajax',
    url: 'https://rss.art19.com/ajax-life',
  },
  {
    id: 'pantelic',
    name: 'Pantelic Podcast',
    publisher: 'FC Afkicken',
    url: 'https://rss.art19.com/pantelic-podcast',
  },
];

const NAMED_ENTITIES = {
  amp: '&',
  apos: "'",
  quot: '"',
  lt: '<',
  gt: '>',
  nbsp: ' ',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  euro: '€',
  euml: 'ë',
  iuml: 'ï',
  ouml: 'ö',
  uuml: 'ü',
  auml: 'ä',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  aacute: 'á',
  agrave: 'à',
  oacute: 'ó',
  uacute: 'ú',
  iacute: 'í',
  ccedil: 'ç',
  ntilde: 'ñ',
  Euml: 'Ë',
  Iuml: 'Ï',
  Ouml: 'Ö',
  Uuml: 'Ü',
  Eacute: 'É',
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  cdataPropName: '#cdata',
  trimValues: true,
  isArray: (name) => name === 'item' || name === 'entry',
});

export function extractValue(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (typeof node === 'object') {
    if (node['#cdata'] != null) return extractValue(node['#cdata']);
    if (node['#text'] != null) return extractValue(node['#text']);
  }
  return '';
}

export function decodeEntities(input) {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_ENTITIES[name] ?? full);
}

export function cleanText(raw, { stripPodcastBoilerplate = false } = {}) {
  let text = extractValue(raw);
  if (!text) return '';
  text = decodeEntities(text);
  // Add spaces around block HTML tags before stripping them
  text = text.replace(/<\/?(p|br|div|li|h[1-6])[^>]*>/gi, ' ');
  text = text.replace(/<[^>]+>/g, '');
  text = decodeEntities(text);

  if (stripPodcastBoilerplate) {
    text = text
      .replace(/See omnystudio\.com\/listener for privacy information\.?/gi, '')
      .replace(/Volg ons ook op Instagram(?: en TikTok)?!?/gi, '')
      .replace(/Maak jouw opstelling in de Ajax Life-app\.?/gi, '')
      .replace(/Krijg \d+% korting bij [^.!?]+[.!?]?/gi, '')
      .replace(/Neem contact op via:\s*\S+/gi, '')
      .replace(/Beluister (?:de )?AD Voetbalpodcast via[^.!?]+[.!?]?/gi, '')
      .replace(/🚨\s*Luister heel de podcast:\s*https?:\/\/\S+/gi, '');
  }

  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function truncateSummary(text, maxLength = 260) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  const sliced = text.slice(0, maxLength);
  const lastSentenceEnd = Math.max(
    sliced.lastIndexOf('. '),
    sliced.lastIndexOf('! '),
    sliced.lastIndexOf('? ')
  );
  if (lastSentenceEnd > 110) {
    return sliced.slice(0, lastSentenceEnd + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function parseDurationSeconds(raw) {
  const val = extractValue(raw).trim();
  if (!val) return null;
  if (/^\d+$/.test(val)) {
    const secs = parseInt(val, 10);
    return Number.isFinite(secs) && secs > 0 ? secs : null;
  }
  const parts = val.split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => !Number.isFinite(p))) return null;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return null;
}

const NON_FOOTBALL_RE =
  /\b(tennis|atp|wta|kyrgios|formule\s*1|f1|verstappen|grand\s*prix|schaatsen|shorttrack|marathonschaatsen|wielrennen|wielrenner|tour\s+de\s+france|vuelta|giro|veldrijden|darts|nba|nfl|nhl|mlb|hockey|hockeyers|hockeyvrouwen|olympisch|handbal|handbalsters|volleybal|volleybalsters|boksen|ufc|golf|motogp|moto\s*gp|snooker|korfbal|honkbal|zwemmen|atletiek|biatlon|alpine|skiën|curling)\b/i;

const EXPLICIT_FOOTBALL_RE =
  /\b(voetbal|eredivisie|keuken kampioen divisie|ajax|feyenoord|psv|champions league|europa league|conference league|knvb|doelpunt|keeper|stadion|elftal|fc\s+[a-z]{2,})\b/i;

const TOPIC_RULES = [
  {
    id: 'ajax',
    pattern:
      /\b(ajax|ajacied|ajacieden|johan cruijff arena|cruijff arena|de toekomst|amsterdammers|godenzonen|jong ajax|pak schaal|pantelic|ajax life)\b/i,
  },
  {
    id: 'champions-league',
    pattern:
      /\b(champions[\s-]+league|miljardenbal|ucl|cl-duel|cl-avond|cl-loting)\b/i,
  },
  {
    id: 'europa-league',
    pattern: /\b(europa[\s-]+league|uel|el-duel|el-avond)\b/i,
  },
  {
    id: 'conference-league',
    pattern: /\b(conference[\s-]+league|uecl)\b/i,
  },
  {
    id: 'nederlands-elftal',
    pattern:
      /\b(nederlands elftal|oranje|oranjeleeuwinnen|oranjevrouwen|jong oranje|bondscoach|koeman|interland|interlands|nations league|wk-kwalificatie|ek-kwalificatie|onsoranje|wk-ticket|ek-ticket|oranje-selectie|zeist)\b/i,
  },
  {
    id: 'nederlands-voetbal',
    pattern:
      /\b(eredivisie|keuken kampioen divisie|kkd|knvb[\s-]+beker|bekertoernooi|bekerduel|johan cruijff schaal|psv|feyenoord|az|fc twente|twente|fc utrecht|utrecht|nec|sparta|go ahead|heerenveen|fc groningen|groningen|nac|willem ii|fortuna sittard|fortuna|pec zwolle|heracles|rkc|almere city|volendam|cambuur|ado den haag|de graafschap|roda jc|excelsior|telstar|vvv-venlo|de kuip|philips stadion|klassieker|coëfficiënt|coëfficiënten|nederlandse clubs|vrouwen eredivisie|eindhovenaren|rotterdammers|tukkers|domstedelingen|alkmaarders|nijmegenaren|nederlands voetbal|supporters|degradatie)\b/i,
  },
];

export function classifyTopics(title, description, sourceId = '') {
  const combined = `${title} ${description}`.trim();
  const hasNonFootball = NON_FOOTBALL_RE.test(combined);
  const hasExplicitFootball = EXPLICIT_FOOTBALL_RE.test(combined);

  // Guard NU.nl Sport (and "Oranje" references in general sports) from hockey/skating/cycling/tennis
  if (hasNonFootball && (sourceId === 'nu-sport' || !hasExplicitFootball)) {
    return { topics: [], primaryTopic: null };
  }
  if (hasNonFootball && /\boranje\b/i.test(combined) && !/\b(voetbal|elftal|koeman|knvb)\b/i.test(combined)) {
    return { topics: [], primaryTopic: null };
  }

  const matched = [];
  for (const rule of TOPIC_RULES) {
    if (rule.pattern.test(combined)) {
      matched.push(rule.id);
    }
  }

  if (matched.length === 0) {
    return { topics: [], primaryTopic: null };
  }

  const primaryTopic =
    TOPIC_PRIORITY.find((topicId) => matched.includes(topicId)) ?? matched[0];

  return { topics: matched, primaryTopic };
}

function classifyPodcastTopics(title, description, showId) {
  const { topics } = classifyTopics(title, description, showId);
  const set = new Set(topics);
  if (showId === 'ajax-life' || showId === 'pantelic') {
    set.add('ajax');
  }
  if (set.size === 0) {
    set.add('nederlands-voetbal');
  }
  return TOPIC_PRIORITY.filter((t) => set.has(t));
}

function normalizeTokens(title) {
  return new Set(
    title
      .toLowerCase()
      .replace(/['’‘"“”.,:!?()[\]-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
  );
}

const STOPWORDS = new Set([
  'het',
  'een',
  'van',
  'voor',
  'met',
  'naar',
  'over',
  'bij',
  'uit',
  'aan',
  'dat',
  'die',
  'dit',
  'ook',
  'niet',
  'maar',
  'zijn',
  'wordt',
  'heeft',
  'tegen',
  'door',
  'onder',
  'meer',
  'nog',
  'wel',
]);

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function deduplicateNews(items) {
  const seenUrls = new Set();
  const kept = [];

  for (const item of items) {
    const cleanUrl = item.url.split('?')[0].toLowerCase();
    if (seenUrls.has(cleanUrl)) continue;

    const tokens = normalizeTokens(item.title);
    const duplicate = kept.find((existing) => {
      const sim = jaccardSimilarity(tokens, existing._tokens);
      return sim >= 0.62;
    });

    if (duplicate) {
      // Keep the item with the richer summary if same story
      if (item.summary.length > duplicate.summary.length + 40) {
        Object.assign(duplicate, { ...item, _tokens: tokens });
      }
      continue;
    }

    seenUrls.add(cleanUrl);
    kept.push({ ...item, _tokens: tokens });
  }

  return kept.map(({ _tokens, ...rest }) => rest);
}

function getEnclosureUrl(item) {
  const enc = item?.enclosure;
  if (Array.isArray(enc)) {
    const audio = enc.find((e) => String(e?.['@_type'] ?? '').includes('audio')) ?? enc[0];
    return audio?.['@_url'] ?? '';
  }
  if (enc && typeof enc === 'object') {
    return enc['@_url'] ?? '';
  }
  return '';
}

function getImageUrl(item, channelImage = '') {
  const itImg = item?.['itunes:image'];
  if (itImg && typeof itImg === 'object' && itImg['@_href']) {
    return itImg['@_href'];
  }
  const mediaThumb = item?.['media:thumbnail'];
  if (mediaThumb && typeof mediaThumb === 'object' && mediaThumb['@_url']) {
    return mediaThumb['@_url'];
  }
  const mediaContent = item?.['media:content'];
  if (Array.isArray(mediaContent)) {
    const img = mediaContent.find((m) => String(m?.['@_type'] ?? '').startsWith('image'));
    if (img?.['@_url']) return img['@_url'];
  } else if (mediaContent && typeof mediaContent === 'object') {
    if (String(mediaContent['@_type'] ?? '').startsWith('image') && mediaContent['@_url']) {
      return mediaContent['@_url'];
    }
  }
  const enc = item?.enclosure;
  if (enc && typeof enc === 'object' && String(enc['@_type'] ?? '').startsWith('image')) {
    return enc['@_url'] ?? '';
  }
  return channelImage || '';
}

function parseIsoDate(raw) {
  const str = extractValue(raw).trim();
  if (!str) return new Date().toISOString();
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function formatAmsterdamDateId(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function formatDutchDateDisplay(date = new Date()) {
  const formatted = new Intl.DateTimeFormat('nl-NL', {
    timeZone: 'Europe/Amsterdam',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

async function fetchXml(url) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'De0800Aftrap/1.0 (+https://github.com/G0nuts/de-0800-aftrap)',
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const xmlText = await response.text();
  return parser.parse(xmlText);
}

async function fetchNewsSource(source) {
  try {
    const parsed = await fetchXml(source.url);
    const channel = parsed?.rss?.channel ?? parsed?.feed;
    const rawItems = channel?.item ?? channel?.entry ?? [];
    const items = Array.isArray(rawItems) ? rawItems : [rawItems];

    const results = [];
    for (const raw of items) {
      const title = cleanText(raw?.title);
      const rawDesc = raw?.description ?? raw?.summary ?? raw?.['content:encoded'];
      const cleanedDesc = cleanText(rawDesc);
      const url = extractValue(raw?.link?.['@_href'] ?? raw?.link).trim();

      if (!title || !url) continue;

      const { topics, primaryTopic } = classifyTopics(title, cleanedDesc, source.id);
      if (!primaryTopic) continue;

      const summary = truncateSummary(cleanedDesc || title, 260);
      const publishedAt = parseIsoDate(raw?.pubDate ?? raw?.published ?? raw?.updated);
      const hash = createHash('sha1').update(url).digest('hex').slice(0, 12);
      const id = `${source.id}-${hash}`;

      results.push({
        id,
        title,
        summary,
        sourceId: source.id,
        sourceName: source.name,
        url,
        publishedAt,
        topics,
        primaryTopic,
        imageUrl: getImageUrl(raw),
      });
    }

    return {
      sourceStatus: {
        id: source.id,
        name: source.name,
        kind: 'news',
        ok: true,
        itemCount: results.length,
      },
      items: results,
    };
  } catch (error) {
    return {
      sourceStatus: {
        id: source.id,
        name: source.name,
        kind: 'news',
        ok: false,
        itemCount: 0,
        error: error instanceof Error ? error.message : 'Onbekende fout',
      },
      items: [],
    };
  }
}

async function fetchPodcastSource(source) {
  try {
    const parsed = await fetchXml(source.url);
    const channel = parsed?.rss?.channel;
    const channelImg =
      channel?.['itunes:image']?.['@_href'] ??
      extractValue(channel?.image?.url) ??
      '';
    const rawItems = channel?.item ?? [];
    const items = (Array.isArray(rawItems) ? rawItems : [rawItems]).slice(0, 3);

    const results = [];
    for (const raw of items) {
      const title = cleanText(raw?.title);
      const audioUrl = getEnclosureUrl(raw);
      if (!title || !audioUrl) continue;

      const description = truncateSummary(
        cleanText(raw?.description ?? raw?.['itunes:summary'], {
          stripPodcastBoilerplate: true,
        }),
        280
      );
      const link = extractValue(raw?.link).trim() || source.url;
      const publishedAt = parseIsoDate(raw?.pubDate);
      const durationSeconds = parseDurationSeconds(raw?.['itunes:duration']);
      const imageUrl = getImageUrl(raw, channelImg);
      const topics = classifyPodcastTopics(title, description, source.id);
      const hash = createHash('sha1').update(audioUrl).digest('hex').slice(0, 12);
      const id = `${source.id}-${hash}`;

      results.push({
        id,
        showId: source.id,
        showName: source.name,
        publisher: source.publisher,
        title,
        description,
        audioUrl,
        link,
        imageUrl,
        publishedAt,
        durationSeconds,
        topics,
      });
    }

    return {
      sourceStatus: {
        id: source.id,
        name: source.name,
        kind: 'podcast',
        ok: true,
        itemCount: results.length,
      },
      episodes: results,
    };
  } catch (error) {
    return {
      sourceStatus: {
        id: source.id,
        name: source.name,
        kind: 'podcast',
        ok: false,
        itemCount: 0,
        error: error instanceof Error ? error.message : 'Onbekende fout',
      },
      episodes: [],
    };
  }
}

function selectBalancedNews(deduplicatedItems, maxItems = 42) {
  // Sort newest first
  const sorted = [...deduplicatedItems].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // Guarantee representation for topics that have items
  const chosen = [];
  const chosenIds = new Set();

  for (const topicId of TOPIC_PRIORITY) {
    const matching = sorted.filter(
      (item) =>
        !chosenIds.has(item.id) &&
        (item.primaryTopic === topicId || item.topics.includes(topicId))
    );
    for (const item of matching.slice(0, 5)) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  for (const item of sorted) {
    if (chosen.length >= maxItems) break;
    if (!chosenIds.has(item.id)) {
      chosen.push(item);
      chosenIds.add(item.id);
    }
  }

  return chosen.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export async function buildLiveBriefing({ editionType = 'morning-0800', now = new Date() } = {}) {
  const [newsResults, podcastResults] = await Promise.all([
    Promise.all(NEWS_SOURCES.map(fetchNewsSource)),
    Promise.all(PODCAST_SOURCES.map(fetchPodcastSource)),
  ]);

  const rawNews = newsResults
    .flatMap((r) => r.items)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const deduplicated = deduplicateNews(rawNews);
  const newsItems = selectBalancedNews(deduplicated, 42);

  const podcastEpisodes = podcastResults
    .flatMap((r) => r.episodes)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const sources = [
    ...newsResults.map((r) => r.sourceStatus),
    ...podcastResults.map((r) => r.sourceStatus),
  ];

  const id = formatAmsterdamDateId(now);
  const dateDisplay = formatDutchDateDisplay(now);
  const editionLabel =
    editionType === 'live' ? 'Live ververst' : 'Ochtendeditie 08:00';

  return {
    id,
    editionType,
    editionLabel,
    generatedAt: now.toISOString(),
    dateDisplay,
    newsItems,
    podcastEpisodes,
    sources,
  };
}
