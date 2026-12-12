export interface CountdownStatus {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  isPast0800Today: boolean;
}

function getAmsterdamTimeParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

export function getNext0800Status(now = new Date()): CountdownStatus {
  const nl = getAmsterdamTimeParts(now);
  const secondsToday = nl.hour * 3600 + nl.minute * 60 + nl.second;
  const target0800 = 8 * 3600;

  let diffSeconds: number;
  let isPast0800Today = false;

  if (secondsToday < target0800) {
    diffSeconds = target0800 - secondsToday;
  } else {
    isPast0800Today = true;
    diffSeconds = 24 * 3600 - secondsToday + target0800;
  }

  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;

  const formatted = `${String(hours).padStart(2, '0')}u ${String(minutes).padStart(
    2,
    '0'
  )}m ${String(seconds).padStart(2, '0')}s`;

  return {
    hours,
    minutes,
    seconds,
    formatted,
    isPast0800Today,
  };
}

export function getAmsterdamClock(now = new Date()): {
  dateId: string;
  hour: number;
  minute: number;
} {
  const nl = getAmsterdamTimeParts(now);
  const dateId = `${nl.year}-${String(nl.month).padStart(2, '0')}-${String(
    nl.day
  ).padStart(2, '0')}`;
  return { dateId, hour: nl.hour, minute: nl.minute };
}

export function buildMorningIcsContent(appUrl: string): string {
  const nl = getAmsterdamTimeParts(new Date());
  const dtStart = `${nl.year}${String(nl.month).padStart(2, '0')}${String(
    nl.day
  ).padStart(2, '0')}T080000`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//De 08:00 Aftrap//Dagelijkse Voetbalpodcast//NL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:de-0800-aftrap-daily-${nl.year}@de0800aftrap.nl`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Europe/Amsterdam:${dtStart}`,
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:De 08:00 Aftrap — Dagelijkse Voetbalpodcast',
    `DESCRIPTION:Jouw ochtendjournaal over Ajax, Nederlands voetbal, Europees voetbal en Oranje staat klaar. Luister direct via: ${appUrl}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Jouw 08:00 voetbalpodcast staat klaar!',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadMorningIcs(appUrl: string): void {
  const content = buildMorningIcsContent(appUrl);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'de-0800-aftrap-wekker.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export type BrowserNotificationSupport =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export function getNotificationPermissionStatus(): BrowserNotificationSupport {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<BrowserNotificationSupport> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function showDutchBriefingNotification(
  title: string,
  body: string
): boolean {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    new Notification(title, {
      body,
      icon: '/favicon.svg',
      tag: 'de-0800-aftrap-morning',
    });
    return true;
  } catch {
    return false;
  }
}
