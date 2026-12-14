import { DEFAULT_PREFERENCES, DEFAULT_TOPIC_ORDER } from '../constants/topics';
import type {
  PodcastProgressEntry,
  PodcastProgressMap,
  TopicId,
  UserPreferences,
} from '../types/briefing';

const STORAGE_KEY = 'de-0800-aftrap:prefs:v1';
const PROGRESS_KEY = 'de-0800-aftrap:podcast-progress:v1';
const MAX_SAVED_EPISODES = 40;

const VALID_TOPICS = new Set<TopicId>(DEFAULT_TOPIC_ORDER);

export function loadPreferences(): UserPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PREFERENCES };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;

    const incomingOrder = Array.isArray(parsed.topicOrder)
      ? parsed.topicOrder.filter((t): t is TopicId => VALID_TOPICS.has(t as TopicId))
      : [];
    const dedupedOrder = Array.from(new Set(incomingOrder));
    for (const topic of DEFAULT_TOPIC_ORDER) {
      if (!dedupedOrder.includes(topic)) {
        dedupedOrder.push(topic);
      }
    }

    const enabledTopics: Record<TopicId, boolean> = {
      ...DEFAULT_PREFERENCES.enabledTopics,
    };
    if (parsed.enabledTopics && typeof parsed.enabledTopics === 'object') {
      for (const topic of DEFAULT_TOPIC_ORDER) {
        if (typeof parsed.enabledTopics[topic] === 'boolean') {
          enabledTopics[topic] = parsed.enabledTopics[topic];
        }
      }
    }
    if (!Object.values(enabledTopics).some(Boolean)) {
      enabledTopics.ajax = true;
    }

    const briefingLength =
      parsed.briefingLength === 'kort' ||
      parsed.briefingLength === 'standaard' ||
      parsed.briefingLength === 'uitgebreid'
        ? parsed.briefingLength
        : DEFAULT_PREFERENCES.briefingLength;

    const playbackRate =
      typeof parsed.playbackRate === 'number' &&
      parsed.playbackRate >= 0.75 &&
      parsed.playbackRate <= 1.6
        ? parsed.playbackRate
        : DEFAULT_PREFERENCES.playbackRate;

    return {
      topicOrder: dedupedOrder,
      enabledTopics,
      briefingLength,
      playbackRate,
      voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
      jinglesEnabled:
        typeof parsed.jinglesEnabled === 'boolean'
          ? parsed.jinglesEnabled
          : DEFAULT_PREFERENCES.jinglesEnabled,
      musicBedEnabled:
        typeof parsed.musicBedEnabled === 'boolean'
          ? parsed.musicBedEnabled
          : DEFAULT_PREFERENCES.musicBedEnabled,
      includePodcastRoundup:
        typeof parsed.includePodcastRoundup === 'boolean'
          ? parsed.includePodcastRoundup
          : DEFAULT_PREFERENCES.includePodcastRoundup,
      autoScrollEnabled:
        typeof parsed.autoScrollEnabled === 'boolean'
          ? parsed.autoScrollEnabled
          : DEFAULT_PREFERENCES.autoScrollEnabled,
      browserReminderEnabled:
        typeof parsed.browserReminderEnabled === 'boolean'
          ? parsed.browserReminderEnabled
          : DEFAULT_PREFERENCES.browserReminderEnabled,
      lastNotifiedEditionId:
        typeof parsed.lastNotifiedEditionId === 'string'
          ? parsed.lastNotifiedEditionId
          : '',
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadPodcastProgress(): PodcastProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<PodcastProgressEntry>>;
    if (!parsed || typeof parsed !== 'object') return {};

    const clean: PodcastProgressMap = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry.currentTime === 'number' &&
        Number.isFinite(entry.currentTime) &&
        entry.currentTime >= 0
      ) {
        clean[id] = {
          currentTime: entry.currentTime,
          duration:
            typeof entry.duration === 'number' && Number.isFinite(entry.duration)
              ? entry.duration
              : 0,
          completed: Boolean(entry.completed),
          updatedAt:
            typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function savePodcastProgress(map: PodcastProgressMap): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Object.entries(map)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_SAVED_EPISODES);
    window.localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage errors
  }
}

export function resetPreferencesStorage(): UserPreferences {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(PROGRESS_KEY);
    } catch {
      // Ignore
    }
  }
  return {
    ...DEFAULT_PREFERENCES,
    topicOrder: [...DEFAULT_TOPIC_ORDER],
    enabledTopics: { ...DEFAULT_PREFERENCES.enabledTopics },
  };
}
