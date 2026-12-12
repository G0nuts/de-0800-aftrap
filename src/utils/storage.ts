import { DEFAULT_PREFERENCES, DEFAULT_TOPIC_ORDER } from '../constants/topics';
import type { TopicId, UserPreferences } from '../types/briefing';

const STORAGE_KEY = 'de-0800-aftrap:prefs:v1';

const VALID_TOPICS = new Set<TopicId>(DEFAULT_TOPIC_ORDER);

export function loadPreferences(): UserPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PREFERENCES };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;

    // Validate topicOrder so all 6 topics are present exactly once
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
    // Guarantee at least one topic stays enabled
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

export function resetPreferencesStorage(): UserPreferences {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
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
