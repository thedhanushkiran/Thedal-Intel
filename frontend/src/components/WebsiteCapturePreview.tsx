import React, { useState } from 'react';
import { ComplaintInvestigation } from '../types/intelligence';
import { Icon } from './Icon';

interface WebsiteCapturePreviewProps {
  complaint: ComplaintInvestigation;
}

export const WebsiteCapturePreview: React.FC<WebsiteCapturePreviewProps> = ({ complaint }) => {
  const [imgFailed, setImgFailed] = useState(false);

  // Reset error state when complaint changes
  React.useEffect(() => {
    setImgFailed(false);
  }, [complaint.id]);

  if (complaint.screenshotUrl && !imgFailed) {
    return (
      <img
        src={complaint.screenshotUrl}
        alt={complaint.screenshotAlt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-56 object-cover"
      />
    );
  }

  if (complaint.backendRecord) {
    return (
      <div className="w-full h-56 bg-light-surface-container-low flex items-center justify-center p-4 text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          No website capture is available for this complaint.
        </p>
      </div>
    );
  }

  // Seamless forensic DOM reconstruction fallback (zero broken images)
  return (
    <div className="w-full h-56 bg-light-surface-container-low flex flex-col justify-between p-3 select-none">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon name="public" className="text-[14px] text-light-outline shrink-0" />
          <span className="font-mono text-mono-sm text-light-on-surface truncate">
            {complaint.originalUrl}
          </span>
        </div>
        <span className="font-mono text-mono-sm text-light-error shrink-0">HTTP 200</span>
      </div>

      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-headline text-body-sm font-bold text-light-on-surface truncate">
            {complaint.capturedPageTitle}
          </span>
          <span className="font-mono text-mono-sm text-warning shrink-0">
            {complaint.amountFormatted}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-mono-sm font-mono text-light-on-surface-variant">
          <div className="p-1.5 rounded bg-light-surface-container-low border border-light-outline-variant truncate">
            Target VPA: {complaint.vpa}
          </div>
          <div className="p-1.5 rounded bg-light-surface-container-low border border-light-outline-variant truncate">
            Origin IP: {complaint.resolvedIp}
          </div>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="font-body text-body-sm text-light-error">
            {complaint.websiteRedFlags[0]?.text || 'Suspected credential/payment harvest form'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-mono-sm text-light-outline">
        <span>DOM Forensic Snapshot</span>
        <span>{complaint.captureTimestamp}</span>
      </div>
    </div>
  );
};
