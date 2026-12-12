import { Bell, Calendar, SlidersHorizontal } from 'lucide-react';
import type { ArchiveIndexEntry } from '../types/briefing';

interface HeaderProps {
  dateDisplay: string;
  archiveList: ArchiveIndexEntry[];
  selectedEditionId: string;
  onSelectArchive: (editionId: string) => void;
  onOpenReminder: () => void;
  onOpenSettings: () => void;
  reminderEnabled: boolean;
}

export function Header({
  dateDisplay,
  archiveList,
  selectedEditionId,
  onSelectArchive,
  onOpenReminder,
  onOpenSettings,
  reminderEnabled,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            08:00
          </div>
          <div className="brand-text">
            <span className="brand-title">De 08:00 Aftrap</span>
            <span className="brand-subtitle">
              {dateDisplay || 'Dagelijks Nederlands voetbaljournaal'}
            </span>
          </div>
        </div>

        <div className="header-actions">
          {archiveList.length > 0 && (
            <label className="archive-select-wrap" htmlFor="select-archive-edition">
              <Calendar size={15} aria-hidden="true" />
              <span className="sr-only">Kies ochtendeditie</span>
              <select
                id="select-archive-edition"
                className="archive-select"
                value={selectedEditionId}
                onChange={(e) => onSelectArchive(e.target.value)}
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

          <button
            id="btn-open-reminder"
            type="button"
            className="btn btn-ghost"
            onClick={onOpenReminder}
            aria-label="08:00 Wekker en meldingen instellen"
          >
            <Bell size={16} aria-hidden="true" />
            <span className="btn-label-mobile-hide">
              {reminderEnabled ? '08:00 Wekker aan' : '08:00 Wekker'}
            </span>
          </button>

          <button
            id="btn-open-settings"
            type="button"
            className="btn btn-secondary"
            onClick={onOpenSettings}
            aria-label="Open voorkeuren"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span className="btn-label-mobile-hide">Voorkeuren</span>
          </button>
        </div>
      </div>
    </header>
  );
}
