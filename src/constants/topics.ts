import type { BriefingLength, TopicId, UserPreferences } from '../types/briefing';

export const DEFAULT_TOPIC_ORDER: TopicId[] = [
  'ajax',
  'nederlands-voetbal',
  'champions-league',
  'europa-league',
  'conference-league',
  'nederlands-elftal',
];

export interface TopicMeta {
  id: TopicId;
  label: string;
  shortLabel: string;
  shortLead: string;
  spokenLead: string;
  emptyNotice: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export const TOPIC_META: Record<TopicId, TopicMeta> = {
  ajax: {
    id: 'ajax',
    label: 'Ajax',
    shortLabel: 'Ajax',
    shortLead: 'het nieuws rond Ajax',
    spokenLead: 'We kijken naar het nieuws rond Ajax.',
    emptyNotice: 'Over Ajax waren er het afgelopen etmaal geen grote nieuwe meldingen.',
    badgeBg: '#FDECEC',
    badgeText: '#9F1239',
    badgeBorder: '#F7C6CF',
  },
  'nederlands-voetbal': {
    id: 'nederlands-voetbal',
    label: 'Nederlands voetbal',
    shortLabel: 'NL Voetbal',
    shortLead: 'het Nederlandse voetbal',
    spokenLead: 'Door naar het Nederlandse voetbal.',
    emptyNotice: 'In het Nederlandse clubvoetbal bleef het relatief rustig.',
    badgeBg: '#E7F3EC',
    badgeText: '#145335',
    badgeBorder: '#BBE0CC',
  },
  'champions-league': {
    id: 'champions-league',
    label: 'Champions League',
    shortLabel: 'Champions League',
    shortLead: 'de Champions League',
    spokenLead: 'Dan de Champions League.',
    emptyNotice: 'Over de Champions League verschenen vandaag weinig nieuwe berichten.',
    badgeBg: '#E9EFFC',
    badgeText: '#1E3A8A',
    badgeBorder: '#C2D4F8',
  },
  'europa-league': {
    id: 'europa-league',
    label: 'Europa League',
    shortLabel: 'Europa League',
    shortLead: 'de Europa League',
    spokenLead: 'Verder met de Europa League.',
    emptyNotice: 'Over de Europa League was er vandaag weinig aanvullend nieuws.',
    badgeBg: '#FFF2E5',
    badgeText: '#9A3412',
    badgeBorder: '#F8D3AE',
  },
  'conference-league': {
    id: 'conference-league',
    label: 'Conference League',
    shortLabel: 'Conference League',
    shortLead: 'de Conference League',
    spokenLead: 'Door naar de Conference League.',
    emptyNotice: 'In de Conference League waren er vandaag geen nieuwe meldingen.',
    badgeBg: '#E7F6F2',
    badgeText: '#0F5247',
    badgeBorder: '#B6E2D7',
  },
  'nederlands-elftal': {
    id: 'nederlands-elftal',
    label: 'Nederlands elftal',
    shortLabel: 'Oranje',
    shortLead: 'het Nederlands elftal',
    spokenLead: 'Het nieuws rond het Nederlands elftal.',
    emptyNotice: 'Rondom Oranje waren er het afgelopen etmaal geen opvallende berichten.',
    badgeBg: '#FFF0E0',
    badgeText: '#B4410A',
    badgeBorder: '#F5CFA8',
  },
};

export const BRIEFING_LENGTH_OPTIONS: Array<{
  id: BriefingLength;
  label: string;
  description: string;
  maxPerTopic: number;
}> = [
  {
    id: 'kort',
    label: 'Kort',
    description: '~2 min · de 2 hoofdberichten per rubriek',
    maxPerTopic: 2,
  },
  {
    id: 'standaard',
    label: 'Standaard',
    description: '~4 min · de 3 belangrijkste berichten per rubriek',
    maxPerTopic: 3,
  },
  {
    id: 'uitgebreid',
    label: 'Uitgebreid',
    description: '~7 min · tot 5 berichten per rubriek',
    maxPerTopic: 5,
  },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  topicOrder: [...DEFAULT_TOPIC_ORDER],
  enabledTopics: {
    ajax: true,
    'nederlands-voetbal': true,
    'champions-league': true,
    'europa-league': true,
    'conference-league': true,
    'nederlands-elftal': true,
  },
  briefingLength: 'standaard',
  playbackRate: 1,
  voiceURI: '',
  jinglesEnabled: true,
  musicBedEnabled: true,
  includePodcastRoundup: true,
  autoScrollEnabled: true,
  browserReminderEnabled: false,
  lastNotifiedEditionId: '',
};
