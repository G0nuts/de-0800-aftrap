import { Calendar, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroBriefingCard } from './components/HeroBriefingCard';
import { PodcastShelf } from './components/PodcastShelf';
import { ReminderModal } from './components/ReminderModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TopicStrip } from './components/TopicStrip';
import { TranscriptChapters } from './components/TranscriptChapters';
import { DEFAULT_TOPIC_ORDER } from './constants/topics';
import type {
  ArchiveIndexEntry,
  BriefingEdition,
  BriefingLength,
  PlayerMode,
  PodcastEpisode,
  PodcastProgressMap,
  TopicId,
  UserPreferences,
} from './types/briefing';
import {
  getAmsterdamClock,
  getNext0800Status,
  showDutchBriefingNotification,
} from './utils/reminder';
import { buildMorningScript } from './utils/scriptBuilder';
import {
  BriefingSpeechController,
  type SpeechEngineMode,
  type SpeechPlayState,
  type VoiceOption,
} from './utils/speechPlayer';
import {
  loadPodcastProgress,
  loadPreferences,
  resetPreferencesStorage,
  savePodcastProgress,
  savePreferences,
} from './utils/storage';

const SPEED_STEPS = [0.8, 1, 1.25, 1.5];

interface ToastMessage {
  kind: 'success' | 'error' | 'info';
  text: string;
}

async function copyTextReliable(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function App() {
  const [preferences, setPreferences] = useState<UserPreferences>(loadPreferences);
  const [podcastProgress, setPodcastProgress] =
    useState<PodcastProgressMap>(loadPodcastProgress);
  const [edition, setEdition] = useState<BriefingEdition | null>(null);
  const [archiveList, setArchiveList] = useState<ArchiveIndexEntry[]>([]);
  const [selectedEditionId, setSelectedEditionId] = useState<string>('');
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [selectedTopic, setSelectedTopic] = useState<TopicId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isReminderOpen, setIsReminderOpen] = useState<boolean>(false);
  const [countdown, setCountdown] = useState(() => getNext0800Status());

  // Audio / player state
  const [playerMode, setPlayerMode] = useState<PlayerMode>('briefing');
  const [speechState, setSpeechState] = useState<SpeechPlayState>('idle');
  const [speechMode, setSpeechMode] =
    useState<SpeechEngineMode>('visual-fallback');
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(0);
  const [segmentProgress, setSegmentProgress] = useState<number>(0);
  const [voices, setVoices] = useState<VoiceOption[]>([]);

  const [activePodcast, setActivePodcast] = useState<PodcastEpisode | null>(null);
  const [podcastPlaying, setPodcastPlaying] = useState<boolean>(false);
  const [podcastBuffering, setPodcastBuffering] = useState<boolean>(false);
  const [podcastCurrentTime, setPodcastCurrentTime] = useState<number>(0);
  const [podcastDuration, setPodcastDuration] = useState<number>(0);
  const [podcastError, setPodcastError] = useState<string | null>(null);

  const speechControllerRef = useRef<BriefingSpeechController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingResumeTimeRef = useRef<number | null>(null);
  const lastProgressSaveMsRef = useRef<number>(0);

  const builtScript = useMemo(
    () =>
      buildMorningScript(edition, {
        topicOrder: preferences.topicOrder,
        enabledTopics: preferences.enabledTopics,
        briefingLength: preferences.briefingLength,
        includePodcastRoundup: preferences.includePodcastRoundup,
      }),
    [
      edition,
      preferences.topicOrder,
      preferences.enabledTopics,
      preferences.briefingLength,
      preferences.includePodcastRoundup,
    ]
  );

  // Persist user preferences locally (no personal data)
  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  // Persist local podcast progress
  useEffect(() => {
    savePodcastProgress(podcastProgress);
  }, [podcastProgress]);

  const recordEpisodeProgress = useCallback(
    (episodeId: string, currentTime: number, duration: number, completed = false) => {
      const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
      const isDone =
        completed || (safeDuration > 60 && currentTime / safeDuration >= 0.92);
      setPodcastProgress((prev) => ({
        ...prev,
        [episodeId]: {
          currentTime: isDone ? 0 : Math.max(0, Math.floor(currentTime)),
          duration: Math.floor(safeDuration),
          completed: isDone || Boolean(prev[episodeId]?.completed),
          updatedAt: Date.now(),
        },
      }));
    },
    []
  );

  // Compute topic item counts from full edition for TopicStrip
  const topicCounts = useMemo(() => {
    const counts: Record<TopicId, number> = {
      ajax: 0,
      'nederlands-voetbal': 0,
      'champions-league': 0,
      'europa-league': 0,
      'conference-league': 0,
      'nederlands-elftal': 0,
    };
    if (!edition) return counts;
    for (const item of edition.newsItems) {
      for (const topicId of DEFAULT_TOPIC_ORDER) {
        if (item.primaryTopic === topicId || item.topics.includes(topicId)) {
          counts[topicId] += 1;
        }
      }
    }
    return counts;
  }, [edition]);

  // Initial load of daily 08:00 edition + archive index, with smart post-08:00 live upgrade
  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      setLoadingInitial(true);
      setLoadError(null);

      try {
        const [latestRes, indexRes] = await Promise.all([
          fetch('/editions/latest.json', { cache: 'no-store' }),
          fetch('/editions/index.json', { cache: 'no-store' }).catch(() => null),
        ]);

        if (indexRes && indexRes.ok) {
          const parsedIndex = (await indexRes.json()) as ArchiveIndexEntry[];
          if (!cancelled && Array.isArray(parsedIndex)) {
            setArchiveList(parsedIndex);
          }
        }

        if (latestRes.ok) {
          const data = (await latestRes.json()) as BriefingEdition;
          if (!cancelled) {
            setEdition(data);
            setSelectedEditionId(data.id);
            setLoadingInitial(false);

            // If it's past 08:00 NL time and the static snapshot is still from an earlier day,
            // seamlessly refresh in the background via /api/briefing so the user always gets today's news.
            const nlClock = getAmsterdamClock();
            if (nlClock.hour >= 8 && data.id < nlClock.dateId) {
              try {
                const liveRes = await fetch('/api/briefing', { cache: 'no-store' });
                if (liveRes.ok) {
                  const liveData = (await liveRes.json()) as BriefingEdition;
                  if (!cancelled && Array.isArray(liveData.newsItems)) {
                    setEdition(liveData);
                    setSelectedEditionId(liveData.id);
                    setToast({
                      kind: 'info',
                      text: `Ochtendeditie automatisch bijgewerkt naar vandaag (${liveData.dateDisplay}).`,
                    });
                  }
                }
              } catch {
                // Keep static snapshot quietly if live refresh isn't reachable
              }
            }
            return;
          }
        }

        // Fallback to live serverless endpoint if no static edition exists yet
        const liveRes = await fetch('/api/briefing', { cache: 'no-store' });
        if (!liveRes.ok) {
          throw new Error('Kon het voetbaljournaal niet ophalen.');
        }
        const liveData = (await liveRes.json()) as BriefingEdition;
        if (!cancelled) {
          setEdition(liveData);
          setSelectedEditionId(liveData.id);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Laden van de ochtendeditie is mislukt.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingInitial(false);
        }
      }
    }

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize BriefingSpeechController once
  useEffect(() => {
    const controller = new BriefingSpeechController({
      onStateChange: setSpeechState,
      onSegmentChange: setActiveSegmentIndex,
      onProgressChange: setSegmentProgress,
      onModeChange: setSpeechMode,
      onVoicesChange: setVoices,
      onEnded: () => {
        setToast({
          kind: 'info',
          text: 'Ochtendjournaal afgelopen. Zin om verder te luisteren? Klik op een podcast hiernaast!',
        });
      },
    });
    speechControllerRef.current = controller;

    return () => {
      controller.destroy();
      speechControllerRef.current = null;
    };
  }, []);

  // Sync script segments when builtScript changes
  useEffect(() => {
    speechControllerRef.current?.setSegments(builtScript.segments);
  }, [builtScript.segments]);

  // Sync playback rate, voice, jingles, and music bed independently without interrupting playback
  useEffect(() => {
    speechControllerRef.current?.setRate(preferences.playbackRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = preferences.playbackRate;
    }
  }, [preferences.playbackRate]);

  useEffect(() => {
    speechControllerRef.current?.setVoiceURI(preferences.voiceURI);
  }, [preferences.voiceURI]);

  useEffect(() => {
    speechControllerRef.current?.setJinglesEnabled(preferences.jinglesEnabled);
  }, [preferences.jinglesEnabled]);

  useEffect(() => {
    speechControllerRef.current?.setMusicBedEnabled(preferences.musicBedEnabled);
  }, [preferences.musicBedEnabled]);

  // Countdown & local 08:00 browser reminder watcher
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setCountdown(getNext0800Status(now));

      const nlClock = getAmsterdamClock(now);
      if (
        nlClock.hour === 8 &&
        nlClock.minute === 0 &&
        preferences.browserReminderEnabled &&
        preferences.lastNotifiedEditionId !== nlClock.dateId
      ) {
        showDutchBriefingNotification(
          'De 08:00 Aftrap staat klaar!',
          'Jouw dagelijkse voetbaljournaal is zojuist bijgewerkt.'
        );
        setPreferences((prev) => ({
          ...prev,
          lastNotifiedEditionId: nlClock.dateId,
        }));
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [preferences.browserReminderEnabled, preferences.lastNotifiedEditionId]);

  const pausePodcastAudio = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    setPodcastPlaying(false);
    setPodcastBuffering(false);
  }, []);

  const toggleBriefingPlayback = useCallback(() => {
    pausePodcastAudio();
    setPlayerMode('briefing');
    const ctrl = speechControllerRef.current;
    if (!ctrl) return;

    if (ctrl.getState() === 'playing') {
      ctrl.pause();
    } else if (ctrl.getState() === 'paused') {
      ctrl.resume();
    } else {
      ctrl.play();
    }
  }, [pausePodcastAudio]);

  const togglePodcastPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activePodcast) return;
    if (audio.paused) {
      setPodcastBuffering(true);
      void audio.play().catch(() => {
        setPodcastBuffering(false);
        setPodcastError('Afspelen van deze podcastaflevering is mislukt.');
      });
    } else {
      audio.pause();
    }
  }, [activePodcast]);

  // Keyboard shortcuts (Escape closes modals, Space toggles play/pause when idle focus)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSettingsOpen(false);
        setIsReminderOpen(false);
        return;
      }
      if (e.key === ' ' && !isSettingsOpen && !isReminderOpen) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName ?? '';
        if (
          tag === 'INPUT' ||
          tag === 'SELECT' ||
          tag === 'TEXTAREA' ||
          tag === 'BUTTON' ||
          tag === 'A'
        ) {
          return;
        }
        e.preventDefault();
        if (playerMode === 'podcast' && activePodcast) {
          togglePodcastPlayback();
        } else {
          toggleBriefingPlayback();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isSettingsOpen,
    isReminderOpen,
    playerMode,
    activePodcast,
    togglePodcastPlayback,
    toggleBriefingPlayback,
  ]);

  const handlePlayFromSegment = useCallback(
    (segmentIndex: number) => {
      pausePodcastAudio();
      setPlayerMode('briefing');
      speechControllerRef.current?.playSegment(segmentIndex, true);
    },
    [pausePodcastAudio]
  );

  const handlePlayPodcastEpisode = useCallback(
    (episode: PodcastEpisode) => {
      speechControllerRef.current?.stop();
      setPlayerMode('podcast');
      setPodcastError(null);

      const audio = audioRef.current;
      if (!audio) return;

      if (activePodcast?.id === episode.id) {
        if (audio.paused) {
          setPodcastBuffering(true);
          void audio.play().catch(() => {
            setPodcastBuffering(false);
            setPodcastError(
              'Deze aflevering kon niet rechtstreeks worden gestreamd in de browser.'
            );
          });
        } else {
          audio.pause();
        }
        return;
      }

      const saved = podcastProgress[episode.id];
      const resumeAt =
        saved && !saved.completed && saved.currentTime >= 10
          ? saved.currentTime
          : 0;
      pendingResumeTimeRef.current = resumeAt > 0 ? resumeAt : null;

      setActivePodcast(episode);
      setPodcastCurrentTime(resumeAt);
      setPodcastDuration(saved?.duration || episode.durationSeconds || 0);
      setPodcastBuffering(true);

      audio.src = episode.audioUrl;
      audio.playbackRate = preferences.playbackRate;
      audio.load();
      void audio.play().catch(() => {
        setPodcastBuffering(false);
        setPodcastError(
          'Direct afspelen werd geblokkeerd door de bron of browser. Open de aflevering via de bronlink.'
        );
      });
    },
    [activePodcast?.id, podcastProgress, preferences.playbackRate]
  );

  const handleSeekPodcast = useCallback(
    (timeSeconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = timeSeconds;
      setPodcastCurrentTime(timeSeconds);
      if (activePodcast) {
        recordEpisodeProgress(
          activePodcast.id,
          timeSeconds,
          audio.duration || activePodcast.durationSeconds || 0
        );
      }
    },
    [activePodcast, recordEpisodeProgress]
  );

  const handleSkipPodcast = useCallback(
    (deltaSeconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maxTime = Number.isFinite(audio.duration) ? audio.duration : 36000;
      const next = Math.max(0, Math.min(maxTime, audio.currentTime + deltaSeconds));
      audio.currentTime = next;
      setPodcastCurrentTime(next);
      if (activePodcast) {
        recordEpisodeProgress(
          activePodcast.id,
          next,
          audio.duration || activePodcast.durationSeconds || 0
        );
      }
    },
    [activePodcast, recordEpisodeProgress]
  );

  const handleRefreshLive = useCallback(async () => {
    setIsRefreshing(true);
    setToast(null);
    try {
      const res = await fetch('/api/briefing', { cache: 'no-store' });
      const rawText = await res.text();
      let data: (BriefingEdition & { error?: string }) | null = null;
      try {
        data = JSON.parse(rawText) as BriefingEdition & { error?: string };
      } catch {
        data = null;
      }

      if (!res.ok || !data || !Array.isArray(data.newsItems)) {
        throw new Error(
          data?.error ||
            'Het live voetbalnieuws is tijdelijk niet bereikbaar. Probeer het zo opnieuw.'
        );
      }

      setEdition(data);
      setSelectedEditionId(data.id);
      setLoadError(null);
      setToast({
        kind: 'success',
        text: `Live nieuws ververst: ${data.newsItems.length} berichten en ${data.podcastEpisodes.length} podcastafleveringen uit ${
          data.sources.filter((s) => s.ok).length
        } bronnen.`,
      });
    } catch (err) {
      setToast({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Live nieuws ophalen mislukt. Probeer het zo nog eens.',
      });
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleShareBriefing = useCallback(async () => {
    if (!edition) return;
    const lines: string[] = [
      `⚽ De 08:00 Aftrap — ${edition.dateDisplay}`,
      '',
    ];

    for (const chapter of builtScript.chapters) {
      const firstTwo = chapter.segments
        .filter((s) => s.kind === 'news-item' && s.newsItem)
        .slice(0, 2);
      if (firstTwo.length === 0) continue;
      lines.push(`*${chapter.label}*`);
      for (const seg of firstTwo) {
        const item = seg.newsItem!;
        lines.push(`• ${item.title} (${item.sourceName})`);
      }
      lines.push('');
    }

    if (typeof window !== 'undefined') {
      lines.push(`Luister mee: ${window.location.origin}`);
    }

    const copied = await copyTextReliable(lines.join('\n').trim());
    setToast(
      copied
        ? {
            kind: 'success',
            text: 'Ochtendoverzicht gekopieerd! Plak het direct in WhatsApp of e-mail.',
          }
        : {
            kind: 'error',
            text: 'Kopiëren naar het klembord lukte niet in deze browser.',
          }
    );
  }, [edition, builtScript.chapters]);

  const handleSelectArchive = useCallback(
    async (editionId: string) => {
      const entry = archiveList.find((a) => a.id === editionId);
      if (!entry) return;
      try {
        const res = await fetch(entry.path, { cache: 'no-store' });
        if (!res.ok) throw new Error('Archiefeditie niet gevonden.');
        const data = (await res.json()) as BriefingEdition;
        speechControllerRef.current?.stop();
        setEdition(data);
        setSelectedEditionId(data.id);
        setToast({
          kind: 'info',
          text: `Editie van ${data.dateDisplay} geladen.`,
        });
      } catch {
        setToast({
          kind: 'error',
          text: 'Kon deze eerdere ochtendeditie niet openen.',
        });
      }
    },
    [archiveList]
  );

  const handleCycleSpeed = useCallback(() => {
    setPreferences((prev) => {
      const idx = SPEED_STEPS.indexOf(prev.playbackRate);
      const nextRate = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
      return { ...prev, playbackRate: nextRate };
    });
  }, []);

  const handleToggleTopicPref = useCallback((topicId: TopicId) => {
    setPreferences((prev) => {
      const currentlyEnabled = prev.enabledTopics[topicId];
      const enabledCount = Object.values(prev.enabledTopics).filter(Boolean).length;
      if (currentlyEnabled && enabledCount <= 1) {
        return prev;
      }
      return {
        ...prev,
        enabledTopics: {
          ...prev.enabledTopics,
          [topicId]: !currentlyEnabled,
        },
      };
    });
  }, []);

  const handleMoveTopicPref = useCallback((topicId: TopicId, direction: -1 | 1) => {
    setPreferences((prev) => {
      const order = [...prev.topicOrder];
      const idx = order.indexOf(topicId);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= order.length) return prev;
      [order[idx], order[targetIdx]] = [order[targetIdx], order[idx]];
      return { ...prev, topicOrder: order };
    });
  }, []);

  const handleResetDefaults = useCallback(() => {
    const fresh = resetPreferencesStorage();
    setPreferences(fresh);
    setPodcastProgress({});
    setSelectedTopic('all');
    setSearchQuery('');
    setToast({
      kind: 'info',
      text: 'Alle voorkeuren en luisterposities zijn teruggezet naar de standaardinstellingen.',
    });
  }, []);

  const effectiveSelectedTopic: TopicId | 'all' =
    selectedTopic !== 'all' && !preferences.enabledTopics[selectedTopic]
      ? 'all'
      : selectedTopic;

  return (
    <div className="app-shell">
      <Header
        dateDisplay={edition?.dateDisplay ?? ''}
        archiveList={archiveList}
        selectedEditionId={selectedEditionId}
        onSelectArchive={handleSelectArchive}
        onOpenReminder={() => setIsReminderOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        reminderEnabled={preferences.browserReminderEnabled}
      />

      <main className="container main-content">
        {toast && (
          <div className={`status-toast status-toast--${toast.kind}`} role="status">
            <span>{toast.text}</span>
            <button
              type="button"
              className="btn-icon"
              style={{ width: 28, height: 28 }}
              onClick={() => setToast(null)}
              aria-label="Sluit melding"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {loadError && !edition && (
          <div className="status-toast status-toast--error" role="alert">
            <span>{loadError}</span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleRefreshLive}
            >
              Opnieuw proberen
            </button>
          </div>
        )}

        <HeroBriefingCard
          edition={edition}
          isBriefingPlaying={
            playerMode === 'briefing' && speechState === 'playing'
          }
          isBriefingPaused={
            playerMode === 'briefing' && speechState === 'paused'
          }
          estimatedSecondsAt1x={builtScript.estimatedSecondsAt1x}
          playbackRate={preferences.playbackRate}
          includedNewsCount={builtScript.includedNewsCount}
          briefingLength={preferences.briefingLength}
          countdown={countdown}
          isRefreshing={isRefreshing}
          onTogglePlayBriefing={toggleBriefingPlayback}
          onRefreshLive={handleRefreshLive}
          onShareBriefing={handleShareBriefing}
          onChangeLength={(briefingLength: BriefingLength) =>
            setPreferences((prev) => ({ ...prev, briefingLength }))
          }
        />

        <TopicStrip
          topicOrder={preferences.topicOrder}
          enabledTopics={preferences.enabledTopics}
          selectedTopic={effectiveSelectedTopic}
          topicCounts={topicCounts}
          totalCount={edition?.newsItems.length ?? 0}
          onSelectTopic={setSelectedTopic}
        />

        <div className="search-toolbar">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <label htmlFor="input-search-query" className="sr-only">
              Zoek op club, speler of trainer
            </label>
            <input
              id="input-search-query"
              type="search"
              className="search-input"
              placeholder="Zoek op club, speler of trainer (bijv. Ajax, PSV, Feyenoord, Oranje)…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                id="btn-clear-search"
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label="Wis zoekterm"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          {archiveList.length > 0 && (
            <label className="mobile-archive-wrap" htmlFor="select-archive-mobile">
              <Calendar size={15} aria-hidden="true" />
              <span className="sr-only">Kies ochtendeditie</span>
              <select
                id="select-archive-mobile"
                className="archive-select"
                value={selectedEditionId}
                onChange={(e) => handleSelectArchive(e.target.value)}
                aria-label="Kies ochtendeditie uit archief"
              >
                {archiveList.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.dateDisplay}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {loadingInitial && !edition ? (
          <div className="empty-state">
            Ochtendeditie en Nederlandse voetbalpodcasts worden opgehaald…
          </div>
        ) : (
          <div className="editorial-grid">
            <TranscriptChapters
              chapters={builtScript.chapters}
              segments={builtScript.segments}
              openingTeaser={builtScript.openingTeaser}
              podcastHighlights={builtScript.podcastHighlights}
              podcastChapterStartIndex={builtScript.podcastChapterStartIndex}
              usedSourceNames={builtScript.usedSourceNames}
              selectedTopic={effectiveSelectedTopic}
              searchQuery={searchQuery}
              activeSegmentIndex={activeSegmentIndex}
              isBriefingActive={
                playerMode === 'briefing' && speechState !== 'idle'
              }
              autoScrollEnabled={preferences.autoScrollEnabled}
              activePodcastId={activePodcast?.id ?? null}
              isPodcastPlaying={
                playerMode === 'podcast' && podcastPlaying
              }
              onPlayFromSegment={handlePlayFromSegment}
              onPlayPodcastEpisode={handlePlayPodcastEpisode}
              onClearSearch={() => setSearchQuery('')}
            />

            <PodcastShelf
              episodes={edition?.podcastEpisodes ?? []}
              selectedTopic={effectiveSelectedTopic}
              searchQuery={searchQuery}
              activeEpisodeId={activePodcast?.id ?? null}
              isPodcastPlaying={
                playerMode === 'podcast' && podcastPlaying
              }
              podcastProgress={podcastProgress}
              onPlayEpisode={handlePlayPodcastEpisode}
              onClearTopicFilter={() => setSelectedTopic('all')}
              onClearSearch={() => setSearchQuery('')}
            />
          </div>
        )}
      </main>

      <Footer sources={edition?.sources ?? []} />

      <AudioPlayerBar
        mode={playerMode}
        speechState={speechState}
        speechMode={speechMode}
        segments={builtScript.segments}
        activeSegmentIndex={activeSegmentIndex}
        segmentProgress={segmentProgress}
        jinglesEnabled={preferences.jinglesEnabled}
        musicBedEnabled={preferences.musicBedEnabled}
        onToggleBriefing={toggleBriefingPlayback}
        onPrevSegment={() => {
          pausePodcastAudio();
          setPlayerMode('briefing');
          speechControllerRef.current?.prev();
        }}
        onNextSegment={() => {
          pausePodcastAudio();
          setPlayerMode('briefing');
          speechControllerRef.current?.next();
        }}
        onToggleJingles={() =>
          setPreferences((prev) => ({
            ...prev,
            jinglesEnabled: !prev.jinglesEnabled,
          }))
        }
        onToggleMusicBed={() =>
          setPreferences((prev) => ({
            ...prev,
            musicBedEnabled: !prev.musicBedEnabled,
          }))
        }
        activePodcast={activePodcast}
        podcastPlaying={podcastPlaying}
        podcastBuffering={podcastBuffering}
        podcastCurrentTime={podcastCurrentTime}
        podcastDuration={podcastDuration}
        podcastError={podcastError}
        onTogglePodcast={togglePodcastPlayback}
        onSeekPodcast={handleSeekPodcast}
        onSkipPodcast={handleSkipPodcast}
        onSwitchToBriefing={() => {
          pausePodcastAudio();
          setPlayerMode('briefing');
        }}
        playbackRate={preferences.playbackRate}
        onCycleSpeed={handleCycleSpeed}
      />

      <SettingsDrawer
        isOpen={isSettingsOpen}
        preferences={preferences}
        voices={voices}
        archiveList={archiveList}
        selectedEditionId={selectedEditionId}
        onClose={() => setIsSettingsOpen(false)}
        onToggleTopic={handleToggleTopicPref}
        onMoveTopic={handleMoveTopicPref}
        onChangeLength={(briefingLength) =>
          setPreferences((prev) => ({ ...prev, briefingLength }))
        }
        onChangeVoice={(voiceURI) =>
          setPreferences((prev) => ({ ...prev, voiceURI }))
        }
        onToggleJingles={(jinglesEnabled) =>
          setPreferences((prev) => ({ ...prev, jinglesEnabled }))
        }
        onToggleMusicBed={(musicBedEnabled) =>
          setPreferences((prev) => ({ ...prev, musicBedEnabled }))
        }
        onTogglePodcastRoundup={(includePodcastRoundup) =>
          setPreferences((prev) => ({ ...prev, includePodcastRoundup }))
        }
        onToggleAutoScroll={(autoScrollEnabled) =>
          setPreferences((prev) => ({ ...prev, autoScrollEnabled }))
        }
        onSelectArchive={handleSelectArchive}
        onResetDefaults={handleResetDefaults}
      />

      <ReminderModal
        isOpen={isReminderOpen}
        browserReminderEnabled={preferences.browserReminderEnabled}
        latestDateDisplay={edition?.dateDisplay ?? ''}
        onClose={() => setIsReminderOpen(false)}
        onToggleBrowserReminder={(browserReminderEnabled) =>
          setPreferences((prev) => ({ ...prev, browserReminderEnabled }))
        }
      />

      {/* Hidden HTML5 audio element for real MP3 Dutch football podcasts */}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => {
          setPodcastPlaying(true);
          setPodcastBuffering(false);
          setPodcastError(null);
        }}
        onPlaying={() => {
          setPodcastPlaying(true);
          setPodcastBuffering(false);
        }}
        onPause={() => {
          setPodcastPlaying(false);
          setPodcastBuffering(false);
          if (audioRef.current && activePodcast) {
            recordEpisodeProgress(
              activePodcast.id,
              audioRef.current.currentTime,
              audioRef.current.duration || activePodcast.durationSeconds || 0
            );
          }
        }}
        onWaiting={() => setPodcastBuffering(true)}
        onTimeUpdate={() => {
          if (audioRef.current) {
            const ct = audioRef.current.currentTime;
            setPodcastCurrentTime(ct);
            const now = Date.now();
            if (activePodcast && now - lastProgressSaveMsRef.current >= 3000) {
              lastProgressSaveMsRef.current = now;
              recordEpisodeProgress(
                activePodcast.id,
                ct,
                audioRef.current.duration || activePodcast.durationSeconds || 0
              );
            }
          }
        }}
        onLoadedMetadata={() => {
          const audio = audioRef.current;
          if (!audio) return;
          if (Number.isFinite(audio.duration)) {
            setPodcastDuration(audio.duration);
          }
          const resumeAt = pendingResumeTimeRef.current;
          if (
            resumeAt !== null &&
            resumeAt > 0 &&
            (!Number.isFinite(audio.duration) || resumeAt < audio.duration - 5)
          ) {
            audio.currentTime = resumeAt;
            setPodcastCurrentTime(resumeAt);
            pendingResumeTimeRef.current = null;
          }
        }}
        onEnded={() => {
          setPodcastPlaying(false);
          setPodcastBuffering(false);
          if (activePodcast) {
            recordEpisodeProgress(
              activePodcast.id,
              0,
              audioRef.current?.duration || activePodcast.durationSeconds || 0,
              true
            );
          }
        }}
        onError={() => {
          setPodcastPlaying(false);
          setPodcastBuffering(false);
          setPodcastError(
            'Deze podcast-stream kon niet worden geladen.'
          );
        }}
      />
    </div>
  );
}

export default App;
