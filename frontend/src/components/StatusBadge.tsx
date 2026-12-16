import React from 'react';
import { VerificationStatus } from '../types/intelligence';

export const StatusBadge: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  let classes =
    'inline-flex items-center px-gutter-sm py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 ';

  switch (status) {
    case 'Awaiting Verification':
      classes += 'bg-warning-container text-on-warning-container';
      break;
    case 'Blacklist Confirmed':
    case 'Notice Issued':
    case 'Classification Rejected':
    case 'Takedown Requested':
      classes += 'bg-light-error-container text-light-on-error-container';
      break;
    case 'Further Examination':
      classes += 'bg-info-container text-on-info-container';
      break;
    case 'Verified Benign':
      classes += 'bg-success-container text-on-success-container';
      break;
    default:
      classes += 'bg-light-surface-container-low text-light-on-surface-variant';
  }

  return <span className={classes}>{status}</span>;
};

export function riskScoreColorClass(score: number): string {
  if (score >= 85) return 'text-light-error';
  if (score >= 70) return 'text-warning';
  return 'text-light-on-surface';
}
