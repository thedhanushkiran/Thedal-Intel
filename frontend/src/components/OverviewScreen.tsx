import React, { useMemo, useState } from 'react';
import {
  ActivityFeedItem,
  ComplaintInvestigation,
  JurisdictionUnit,
  TimeframeOption,
} from '../types/intelligence';
import { Icon } from './Icon';
import { riskScoreColorClass, StatusBadge } from './StatusBadge';

interface OverviewScreenProps {
  complaints: ComplaintInvestigation[];
  activityFeed: ActivityFeedItem[];
  searchQuery: string;
  jurisdiction: JurisdictionUnit;
  timeframe: TimeframeOption;
  isDemoData: boolean;
  onInspectComplaint: (id: string) => void;
  onOpenVerificationQueue: () => void;
  onExportDailyBrief: () => void;
  onFilterByCategory: (category: string) => void;
}

type QueueTab = 'all' | 'awaiting' | 'blacklisted';

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  complaints,
  activityFeed,
  searchQuery,
  jurisdiction,
  timeframe,
  isDemoData,
  onInspectComplaint,
  onOpenVerificationQueue,
  onExportDailyBrief,
  onFilterByCategory,
}) => {
  const [queueTab, setQueueTab] = useState<QueueTab>('all');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  React.useEffect(() => {
    setQueueTab('all');
    setPage(1);
  }, [isDemoData]);

  // Base filtered by jurisdiction, timeframe, and top search bar
  const scopedComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      if (jurisdiction !== 'All Tamil Nadu Units' && c.jurisdiction !== jurisdiction) {
        return false;
      }
      if (timeframe === 'Last 24 Hours' && c.timeframeBucket !== 'Last 24 Hours') {
        return false;
      }
      if (
        timeframe === 'Last 7 Days' &&
        c.timeframeBucket !== 'Last 24 Hours' &&
        c.timeframeBucket !== 'Last 7 Days'
      ) {
        return false;
      }
      if (timeframe === 'Last 30 Days' && c.timeframeBucket === 'All Time') {
        return false;
      }
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.primaryDomain.toLowerCase().includes(q) ||
        c.resolvedIp.toLowerCase().includes(q) ||
        c.vpa.toLowerCase().includes(q) ||
        c.evidenceSha256.toLowerCase().includes(q) ||
        c.classification.toLowerCase().includes(q)
      );
    });
  }, [complaints, jurisdiction, timeframe, searchQuery]);

  const isLiveData = complaints.some((complaint) => complaint.backendRecord);
  const uniqueDomains = new Set(
    scopedComplaints
      .filter((complaint) => complaint.primaryDomain !== 'Not identified')
      .map((complaint) => complaint.primaryDomain)
  ).size;
  const repeatedDomainCount = Array.from(
    scopedComplaints.reduce((counts, complaint) => {
      if (complaint.primaryDomain !== 'Not identified') {
        counts.set(complaint.primaryDomain, (counts.get(complaint.primaryDomain) ?? 0) + 1);
      }
      return counts;
    }, new Map<string, number>())
  ).filter(([, count]) => count > 1).length;
  const recentIngestionCount = complaints.filter(
    (complaint) => complaint.timeframeBucket === 'Last 24 Hours'
  ).length;

  const totalProcessedDisplay = scopedComplaints.length.toLocaleString('en-IN');
  const extractedIndicatorsDisplay = scopedComplaints
    .reduce((total, complaint) => total + (complaint.backendRecord?.indicators.length ?? 0), 0)
    .toLocaleString('en-IN');
  const highRiskCount = isLiveData
    ? 'Not assessed'
    : isDemoData
    ? scopedComplaints.filter((complaint) => complaint.riskScore >= 75).length
    : 0;
  const awaitingHeaderBadge = isLiveData
    ? 'Not tracked'
    : scopedComplaints.filter((c) => c.verificationStatus === 'Awaiting Verification').length;
  const blacklistedTabCount = isLiveData
    ? 'Not checked'
    : scopedComplaints.filter(
        (c) =>
          c.verificationStatus === 'Blacklist Confirmed' ||
          c.verificationStatus === 'Notice Issued' ||
          c.blacklistChecks.some((b) => b.matched)
      ).length;

  const tableRows = useMemo(() => {
    const filtered = scopedComplaints.filter((c) => {
      if (queueTab === 'awaiting') {
        return c.verificationStatus === 'Awaiting Verification';
      }
      if (queueTab === 'blacklisted') {
        return (
          c.verificationStatus === 'Blacklist Confirmed' ||
          c.verificationStatus === 'Notice Issued' ||
          c.blacklistChecks.some((b) => b.matched)
        );
      }
      return true;
    });
    return filtered;
  }, [scopedComplaints, queueTab]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = tableRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const threatBreakdown = Array.from(
    scopedComplaints.reduce((counts, complaint) => {
      if (!complaint.backendRecord && complaint.classification !== 'Unclassified') {
        counts.set(
          complaint.classification,
          (counts.get(complaint.classification) ?? 0) + 1
        );
      }
      return counts;
    }, new Map<string, number>())
  ).map(([categoryKey, count], index) => ({
    label: categoryKey,
    categoryKey,
    count,
    pct: scopedComplaints.length === 0 ? 0 : Math.round((count / scopedComplaints.length) * 100),
    barClass: ['bg-light-primary', 'bg-light-error', 'bg-warning', 'bg-info'][index % 4],
  }));

  const toneClass = (tone: ActivityFeedItem['tone']) => {
    if (tone === 'error') return 'text-light-error';
    if (tone === 'warning') return 'text-warning';
    if (tone === 'success') return 'text-success';
    return 'text-info';
  };

  return (
    <>
      {/* Page Title & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Cyber Intelligence Overview
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isDemoData
              ? 'Fictional seed records for demonstration only.'
              : 'Saved complaints and extracted indicators from the backend API.'}
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onExportDailyBrief}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <Icon name="download" className="text-[18px]" />
            <span>Export Daily Brief</span>
          </button>
          <button
            type="button"
            onClick={onOpenVerificationQueue}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <Icon name="fact_check" className="text-[18px]" />
            <span>
              {isDemoData
                ? `Open Verification Queue (${awaitingHeaderBadge})`
                : 'Open Complaint Queue'}
            </span>
          </button>
        </div>
      </div>

      {/* Primary KPI Row (4 Cards) */}
      <section
        aria-label="Primary operational metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Complaints in Current View
            </h2>
            <Icon name="assignment_turned_in" className="text-[18px] text-light-primary shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {totalProcessedDisplay}
            </p>
            <p className="font-body text-body-sm text-success tabular-nums">
              {recentIngestionCount} ingested in the last 24 hours
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Extracted Indicators
            </h2>
            <Icon name="hub" className="text-[18px] text-light-primary shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {extractedIndicatorsDisplay}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {isDemoData
                ? 'Indicator details are not part of the demo seed'
                : 'Deterministically extracted from complaint rows'}
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              High-Risk Investigations
            </h2>
            <Icon name="gpp_maybe" className="text-[18px] text-light-error shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-error tabular-nums">
              {highRiskCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {isLiveData
                ? 'Risk assessment not available from the complaint API'
                : isDemoData
                ? 'Fictional demo scores'
                : 'No saved complaint data'}
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Verification Status
            </h2>
            <Icon name="pending_actions" className="text-[18px] text-warning shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-warning tabular-nums">
              {awaitingHeaderBadge}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {isLiveData
                ? 'Verification status is not stored'
                : isDemoData
                ? 'Fictional demo statuses'
                : 'No saved complaint data'}
            </p>
          </div>
        </article>
      </section>

      {/* Secondary Domain & Blacklist KPI Row (3 Cards) */}
      <section
        aria-label="Domain and blacklist intelligence metrics"
        className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Unique Domains
            </h2>
            <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-1">
              {uniqueDomains}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Based on complaint indicators in the current view
            </p>
          </div>
          <div className="w-10 h-10 rounded bg-light-surface-container-low flex items-center justify-center text-light-primary shrink-0">
            <Icon name="language" className="text-[20px]" />
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Previously Reported Domains
            </h2>
            <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-1">
              {repeatedDomainCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Repeated in complaint records in the current view
            </p>
          </div>
          <div className="w-10 h-10 rounded bg-warning-container flex items-center justify-center text-on-warning-container shrink-0">
            <Icon name="history" className="text-[20px]" />
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-label text-label-lg text-light-on-surface-variant">
              Confirmed Blacklist Matches
            </h2>
            <p className="font-headline text-headline-md text-light-error tabular-nums mt-1">
              {isLiveData
                ? 'Not checked'
                : scopedComplaints.reduce(
                    (total, complaint) =>
                      total + complaint.blacklistChecks.filter((hit) => hit.matched).length,
                    0
                  )}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {isLiveData
                ? 'Blacklist lookup is not connected'
                : isDemoData
                ? 'Fictional demo checks'
                : 'No saved complaint data'}
            </p>
          </div>
          <div className="w-10 h-10 rounded bg-light-error-container flex items-center justify-center text-light-on-error-container shrink-0">
            <Icon name="block" className="text-[20px]" />
          </div>
        </article>
      </section>

      {/* Main Workspace Split: Priority Queue Table (8 cols) + Recent Activity & Risk Breakdown (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/*         Complaint Queue Table */}
        <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
          <div className="px-gutter-md py-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Priority Investigation Queue
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {isLiveData
                  ? 'Saved complaints; risk scores are not available from the current API.'
                  : isDemoData
                  ? 'Fictional demo cases sorted by sample risk scores.'
                  : 'Saved complaints appear here when available.'}
              </p>
            </div>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  setQueueTab('all');
                  setPage(1);
                }}
                className={`px-gutter-sm py-1 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                  queueTab === 'all'
                    ? 'bg-light-primary-tint text-light-on-primary-tint'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                All ({scopedComplaints.length})
              </button>
              <button
                type="button"
                disabled={!isDemoData}
                onClick={() => {
                  setQueueTab('awaiting');
                  setPage(1);
                }}
                className={`px-gutter-sm py-1 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                  queueTab === 'awaiting'
                    ? 'bg-light-primary-tint text-light-on-primary-tint'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                Awaiting Verification ({awaitingHeaderBadge})
              </button>
              <button
                type="button"
                disabled={!isDemoData}
                onClick={() => {
                  setQueueTab('blacklisted');
                  setPage(1);
                }}
                className={`px-gutter-sm py-1 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                  queueTab === 'blacklisted'
                    ? 'bg-light-primary-tint text-light-on-primary-tint'
                    : isLiveData
                    ? 'text-light-outline cursor-not-allowed'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                {isLiveData
                  ? 'Blacklist (not checked)'
                  : `Blacklisted (${blacklistedTabCount})`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Complaint Ref
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Primary Domain
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Classification
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Risk Score
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Verification
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right"
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant"
                    >
                      No investigations match the active search or unit filter.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => onInspectComplaint(item.id)}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface tabular-nums whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary whitespace-nowrap">
                        {item.primaryDomain}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface">
                        {item.classification}
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm font-label text-label-lg tabular-nums whitespace-nowrap ${
                          item.backendRecord
                            ? 'text-light-on-surface-variant'
                            : riskScoreColorClass(item.riskScore)
                        }`}
                      >
                        {item.backendRecord ? 'Not assessed' : `${item.riskScore} / 100`}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <StatusBadge status={item.verificationStatus} />
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectComplaint(item.id);
                          }}
                          className="font-label text-label-sm text-light-primary hover:underline"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-gutter-md py-gutter-sm border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Showing {paginatedRows.length} of {tableRows.length} complaints
              (Page {safePage} of {totalPages})
            </span>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`px-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm ${
                  safePage <= 1
                    ? 'text-light-outline cursor-not-allowed'
                    : 'text-light-on-surface hover:bg-light-surface'
                }`}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className={`px-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm ${
                  safePage >= totalPages
                    ? 'text-light-outline cursor-not-allowed'
                    : 'text-light-on-surface hover:bg-light-surface'
                }`}
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Contextual Right Panel: Recent Intelligence Activity & Threat Distribution */}
        <aside className="xl:col-span-4 flex flex-col gap-gutter-md">
          {/* Recent Intelligence Activity */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                Recent Intelligence Activity
              </h2>
              <span className="font-label text-label-sm text-light-outline shrink-0">
                {isDemoData ? 'Demo Feed' : 'Not connected'}
              </span>
            </header>
            <ul className="flex flex-col gap-gutter-md">
              {activityFeed.length === 0 && (
                <li className="font-body text-body-sm text-light-on-surface-variant">
                  No activity feed is available from the backend.
                </li>
              )}
              {activityFeed.slice(0, 5).map((act) => (
                <li key={act.id} className="flex items-start gap-gutter-sm">
                  <Icon name={act.icon} className={`text-[18px] mt-0.5 shrink-0 ${toneClass(act.tone)}`} />
                  <div className="min-w-0">
                    <p className="font-body text-body-sm text-light-on-surface">
                      {act.message}{' '}
                      {act.complaintId && (
                        <button
                          type="button"
                          onClick={() => onInspectComplaint(act.complaintId!)}
                          className="font-mono text-mono-sm text-light-primary hover:underline ml-1"
                        >
                          View
                        </button>
                      )}
                    </p>
                    <p className="font-mono text-mono-sm text-light-outline tabular-nums mt-0.5">
                      {act.timestamp}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Threat Category Breakdown */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                Active Threat Categories
              </h2>
              <span className="font-label text-label-sm text-light-outline tabular-nums shrink-0">
                {isLiveData
                  ? 'Not classified'
                  : isDemoData
                  ? `${scopedComplaints.length} demo cases`
                  : 'No saved cases'}
              </span>
            </header>
            <div className="flex flex-col gap-gutter-sm">
              {isLiveData ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Threat categories are not classified by the current complaint API.
                </p>
              ) : threatBreakdown.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {isDemoData ? 'No sample categories are available.' : 'No saved complaint data.'}
                </p>
              ) : threatBreakdown.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onFilterByCategory(item.categoryKey)}
                  className="text-left group"
                >
                  <div className="flex justify-between font-body text-body-sm mb-1">
                    <span className="text-light-on-surface group-hover:text-light-primary transition-colors">
                      {item.label}
                    </span>
                    <span className="font-label text-light-on-surface tabular-nums">
                      {item.pct}% ({item.count})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
                    <div
                      className={`h-full ${item.barClass} rounded-full`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
};
