import React, { useState } from 'react';
import { AlertTriangle, Info, Megaphone, Wrench, X } from 'lucide-react';
import { useSystemStatus } from '../../hooks/useSystemStatus';

export const SystemAnnouncementBanner: React.FC = () => {
  const { data } = useSystemStatus();
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const announcement = data?.announcement;
  const maintenance = data?.maintenance;

  const currentKey = announcement?.enabled
    ? `${announcement.severity ?? 'INFO'}:${announcement.title ?? ''}:${announcement.message ?? ''}`
    : null;

  const showAnnouncement = Boolean(
    announcement?.enabled &&
      (announcement.title || announcement.message) &&
      dismissedKey !== currentKey,
  );
  const showMaintenance = Boolean(maintenance?.enabled);

  if (!showAnnouncement && !showMaintenance) {
    return null;
  }

  const severity = (announcement?.severity ?? 'INFO').toUpperCase();
  const bannerStyle =
    severity === 'CRITICAL'
      ? 'bg-rose-600 text-white'
      : severity === 'WARNING'
        ? 'bg-amber-500 text-slate-950'
        : 'bg-indigo-600 text-white';

  const BannerIcon =
    severity === 'CRITICAL' ? AlertTriangle : severity === 'WARNING' ? Megaphone : Info;

  return (
    <div className="w-full">
      {showMaintenance && (
        <div className="w-full bg-amber-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2">
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>
            Maintenance Mode Active:{' '}
            {maintenance?.message || 'Scheduled maintenance is in progress.'}
          </span>
        </div>
      )}
      {showAnnouncement && (
        <div
          className={`w-full px-4 py-2 text-xs font-medium flex items-center justify-between gap-3 ${bannerStyle}`}
        >
          <div className="flex items-center gap-2 mx-auto">
            <BannerIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              {announcement?.title && <strong className="mr-1.5">{announcement.title}:</strong>}
              {announcement?.message}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedKey(currentKey)}
            aria-label="Dismiss announcement"
            className="p-1 rounded hover:bg-black/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
