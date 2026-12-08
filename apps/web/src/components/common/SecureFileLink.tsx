import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { issueFileDownloadLink } from '../../lib/platform-api';

interface SecureFileLinkProps {
  objectId: string;
  label?: string;
  purpose?: string;
}

export const SecureFileLink: React.FC<SecureFileLinkProps> = ({
  objectId,
  label = 'Download',
  purpose = 'download',
}) => {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    try {
      const res = await issueFileDownloadLink(objectId, purpose);
      window.open(res.data.data.url, '_blank', 'noopener,noreferrer');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleDownload}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-50"
    >
      <Download className="w-3.5 h-3.5" />
      <span>{busy ? 'Preparing...' : label}</span>
    </button>
  );
};
