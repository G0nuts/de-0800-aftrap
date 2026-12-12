import { Bell, CalendarPlus, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import {
  downloadMorningIcs,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  showDutchBriefingNotification,
} from '../utils/reminder';

interface ReminderModalProps {
  isOpen: boolean;
  browserReminderEnabled: boolean;
  latestDateDisplay: string;
  onClose: () => void;
  onToggleBrowserReminder: (enabled: boolean) => void;
}

export function ReminderModal({
  isOpen,
  browserReminderEnabled,
  latestDateDisplay,
  onClose,
  onToggleBrowserReminder,
}: ReminderModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [permission, setPermission] = useState(getNotificationPermissionStatus);

  if (!isOpen) return null;

  const handleDownloadIcs = () => {
    const appUrl =
      typeof window !== 'undefined' ? window.location.origin : 'https://de-0800-aftrap.vercel.app';
    downloadMorningIcs(appUrl);
    setFeedback(
      'Agenda-wekker gedownload! Open het .ics-bestand op je telefoon of computer om elke dag om 08:00 een herinnering te krijgen.'
    );
  };

  const handleToggleNotification = async () => {
    if (browserReminderEnabled) {
      onToggleBrowserReminder(false);
      setFeedback('Browser-melding om 08:00 uitgeschakeld.');
      return;
    }

    const status = await requestNotificationPermission();
    setPermission(status);

    if (status === 'granted') {
      onToggleBrowserReminder(true);
      setFeedback(
        'Browser-melding om 08:00 staat aan (zolang dit tabblad openstaat).'
      );
    } else if (status === 'denied') {
      onToggleBrowserReminder(false);
      setFeedback(
        'Meldingen zijn geblokkeerd in je browserinstellingen. Gebruik liever de agenda-wekker (.ics) hierboven — die werkt altijd!'
      );
    } else if (status === 'unsupported') {
      onToggleBrowserReminder(false);
      setFeedback(
        'Deze browser ondersteunt geen webmeldingen. Gebruik de agenda-wekker (.ics) voor een dagelijks signaal om 08:00.'
      );
    } else {
      setFeedback('Toestemming nog niet verleend.');
    }
  };

  const handleTestNotification = async () => {
    let current = getNotificationPermissionStatus();
    if (current === 'default') {
      current = await requestNotificationPermission();
      setPermission(current);
    }
    if (current !== 'granted') {
      setFeedback(
        'Geef eerst toestemming voor meldingen of gebruik de dagelijkse agenda-wekker (.ics).'
      );
      return;
    }
    const sent = showDutchBriefingNotification(
      'De 08:00 Aftrap staat klaar!',
      `Editie van ${latestDateDisplay || 'vandaag'} — luister direct het laatste voetbalnieuws.`
    );
    setFeedback(
      sent
        ? 'Testmelding verstuurd!'
        : 'Kon geen browsermelding tonen in deze omgeving.'
    );
  };

  return (
    <div
      className="backdrop backdrop--center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <header className="panel-header">
          <h2 id="reminder-modal-title" className="panel-title">
            Elke ochtend om 08:00 ontvangen
          </h2>
          <button
            id="btn-close-reminder"
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Sluit wekkervenster"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="panel-body">
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
            Elke ochtend rond <strong>07:50 Nederlandse tijd</strong> wordt het
            nieuwe voetbaljournaal automatisch klaargezet, zodat het om{' '}
            <strong>08:00 stipt</strong> voor je klaarstaat — zonder dat we jouw
            e-mailadres of andere gegevens opslaan.
          </p>

          <div className="panel-group">
            <h3 className="panel-group-title">1. Dagelijkse agenda-wekker (aanrader)</h3>
            <button
              id="btn-download-ics"
              type="button"
              className="btn btn-primary"
              onClick={handleDownloadIcs}
            >
              <CalendarPlus size={17} aria-hidden="true" />
              Download dagelijkse 08:00 wekker (.ics)
            </button>
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              Werkt direct in Apple Agenda, Google Agenda en Outlook op telefoon
              en laptop met een rechtstreekse luisterlink.
            </span>
          </div>

          <div className="panel-group">
            <h3 className="panel-group-title">2. Melding in deze browser</h3>
            <div className="toggle-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Seintje om 08:00 uur
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Status:{' '}
                  {permission === 'granted'
                    ? browserReminderEnabled
                      ? 'Actief'
                      : 'Uit (wel toegestaan)'
                    : permission === 'denied'
                    ? 'Geblokkeerd in browser'
                    : permission === 'unsupported'
                    ? 'Niet ondersteund'
                    : 'Nog niet ingesteld'}
                </div>
              </div>
              <button
                id="btn-toggle-browser-reminder"
                type="button"
                className="btn btn-secondary"
                onClick={handleToggleNotification}
              >
                <Bell size={15} aria-hidden="true" />
                {browserReminderEnabled ? 'Zet uit' : 'Zet aan'}
              </button>
            </div>

            <button
              id="btn-test-notification"
              type="button"
              className="btn btn-ghost"
              onClick={handleTestNotification}
              style={{ alignSelf: 'flex-start' }}
            >
              Stuur testmelding
            </button>
          </div>

          {feedback && (
            <div className="status-toast status-toast--info" role="status">
              <span>{feedback}</span>
            </div>
          )}

          <div className="info-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontWeight: 700,
                color: 'var(--ink-primary)',
                marginBottom: 4,
              }}
            >
              <Smartphone size={15} aria-hidden="true" />
              Tip: Zet als app op je beginscherm
            </div>
            Open deze pagina op je telefoon via Safari (iPhone: Deel-knop →{' '}
            <em>Zet op beginscherm</em>) of Chrome (Android: menu →{' '}
            <em>App installeren</em>). Zo start je om 08:00 met één tik.
          </div>
        </div>
      </div>
    </div>
  );
}
