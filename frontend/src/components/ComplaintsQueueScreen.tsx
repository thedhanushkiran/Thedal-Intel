import React, { useMemo, useState } from 'react';
import {
  ComplaintInvestigation,
  JurisdictionUnit,
  TimeframeOption,
} from '../types/intelligence';
import { Icon } from './Icon';
import { riskScoreColorClass, StatusBadge } from './StatusBadge';

export type QueueFilterTab = 'all' | 'unassigned' | 'awaiting' | 'high-risk';

interface ComplaintsQueueScreenProps {
  complaints: ComplaintInvestigation[];
  searchQuery: string;
  jurisdiction: JurisdictionUnit;
  timeframe: TimeframeOption;
  selectedId: string;
  onSelectComplaint: (id: string) => void;
  onOpenDossier: (id: string) => void;
  onAssignAnalyst: (complaintIds: string[], analyst: string) => void;
  onOpenImportModal: () => void;
  isDemoData: boolean;
  analystOptions?: string[];
  initialTab?: QueueFilterTab;
  initialCategory?: string;
}

const EMPTY_ANALYST_OPTIONS: string[] = [];

export const ComplaintsQueueScreen: React.FC<ComplaintsQueueScreenProps> = ({
  complaints,
  searchQuery,
  jurisdiction,
  timeframe,
  selectedId,
  onSelectComplaint,
  onOpenDossier,
  onAssignAnalyst,
  onOpenImportModal,
  isDemoData,
  analystOptions = EMPTY_ANALYST_OPTIONS,
  initialTab = 'all',
  initialCategory = 'All Fraud Categories',
}) => {
  const [activeTab, setActiveTab] = useState<QueueFilterTab>(initialTab);
  const [fraudCategory, setFraudCategory] = useState<string>(initialCategory);
  const [riskBand, setRiskBand] = useState<string>('All Risk Bands');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkAnalyst, setBulkAnalyst] = useState('');
  const pageSize = 6;
  const hasBackendData = complaints.some((complaint) => complaint.backendRecord);

  React.useEffect(() => {
    setCheckedIds((previous) => previous.filter((id) => complaints.some((c) => c.id === id)));
  }, [complaints]);

  React.useEffect(() => {
    if (analystOptions.length > 0 && !analystOptions.includes(bulkAnalyst)) {
      setBulkAnalyst(analystOptions[0]);
    } else if (analystOptions.length === 0 && bulkAnalyst) {
      setBulkAnalyst('');
    }
    if (!isDemoData) setBulkModalOpen(false);
  }, [analystOptions, bulkAnalyst, isDemoData]);

  React.useEffect(() => {
    if (!isDemoData) {
      setActiveTab('all');
      setFraudCategory('All Fraud Categories');
      setRiskBand('All Risk Bands');
      setPage(1);
    }
  }, [isDemoData]);

  // Sync external initialTab/initialCategory changes when navigated from Overview CTA
  React.useEffect(() => {
    setActiveTab(initialTab);
    setPage(1);
  }, [initialTab]);

  React.useEffect(() => {
    setFraudCategory(initialCategory);
    setPage(1);
  }, [initialCategory]);

  const filteredComplaints = useMemo(() => {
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
      if (activeTab === 'unassigned' && c.assignedAnalyst !== 'Unassigned') {
        return false;
      }
      if (activeTab === 'awaiting' && c.verificationStatus !== 'Awaiting Verification') {
        return false;
      }
      if (activeTab === 'high-risk' && c.riskScore < 75) {
        return false;
      }
      if (fraudCategory !== 'All Fraud Categories' && c.classification !== fraudCategory) {
        return false;
      }
      if (riskBand === 'Critical (80–100)' && c.riskScore < 80) return false;
      if (riskBand === 'High (60–79)' && (c.riskScore < 60 || c.riskScore > 79)) return false;
      if (riskBand === 'Medium (40–59)' && (c.riskScore < 40 || c.riskScore > 59)) return false;

      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.primaryDomain.toLowerCase().includes(q) ||
        c.resolvedIp.toLowerCase().includes(q) ||
        c.vpa.toLowerCase().includes(q) ||
        c.unit.toLowerCase().includes(q) ||
        c.classification.toLowerCase().includes(q)
      );
    });
  }, [complaints, jurisdiction, timeframe, activeTab, fraudCategory, riskBand, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredComplaints.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filteredComplaints.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedComplaint =
    complaints.find((c) => c.id === selectedId) || visibleRows[0] || complaints[0];

  const allVisibleChecked =
    visibleRows.length > 0 && visibleRows.every((r) => checkedIds.includes(r.id));

  const toggleAllVisible = () => {
    if (allVisibleChecked) {
      setCheckedIds((prev) => prev.filter((id) => !visibleRows.some((r) => r.id === id)));
    } else {
      const next = new Set(checkedIds);
      visibleRows.forEach((r) => next.add(r.id));
      setCheckedIds(Array.from(next));
    }
  };

  const toggleRowCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const unassignedCount = complaints.filter((c) => c.assignedAnalyst === 'Unassigned').length;
  const awaitingCount = complaints.filter(
    (c) => c.verificationStatus === 'Awaiting Verification'
  ).length;
  const highRiskCount = complaints.filter((c) => c.riskScore >= 75).length;
  const noticeCount = complaints.filter(
    (c) => c.verificationStatus === 'Notice Issued' || c.verificationStatus === 'Takedown Requested'
  ).length;
  const recentIngestionCount = complaints.filter(
    (c) => c.timeframeBucket === 'Last 24 Hours'
  ).length;
  const categories = Array.from(
    new Set(
      complaints
        .map((complaint) => complaint.classification)
        .filter((category) => category && category !== 'Unclassified')
    )
  );
  const assignmentDisabled = !isDemoData;

  return (
    <>
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            NCRP Complaints &amp; Triage Queue
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Saved complaint records and indicators extracted during ingestion. Assessment and assignment data are not stored.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onOpenImportModal}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <Icon name="upload_file" className="text-[18px]" />
            <span>Import NCRP Batch</span>
          </button>
          <button
            type="button"
            disabled={assignmentDisabled || checkedIds.length === 0}
            onClick={() => setBulkModalOpen(true)}
            className={`inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded font-label text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 ${
              assignmentDisabled || checkedIds.length === 0
                ? 'bg-light-surface-dim text-light-outline cursor-not-allowed'
                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
            }`}
          >
            <Icon name="person_add" className="text-[18px]" />
            <span>Assign Selected ({checkedIds.length})</span>
          </button>
        </div>
      </div>

      {/* Queue Summary Strip (4 Cards) */}
      <section
        aria-label="Queue summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Active Complaint Queue
            </h2>
            <Icon name="inbox" className="text-[18px] text-light-primary shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {complaints.length.toLocaleString('en-IN')}
            </p>
            <p className="font-body text-body-sm text-success tabular-nums">
              {recentIngestionCount} ingested in the last 24 hours
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Critical &amp; High Risk
            </h2>
            <Icon name="gpp_maybe" className="text-[18px] text-light-error shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-error tabular-nums">
              {hasBackendData ? 'Not assessed' : highRiskCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Weighted score ≥ 75
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Awaiting Analyst Triage
            </h2>
            <Icon name="pending_actions" className="text-[18px] text-warning shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-warning tabular-nums">
              {hasBackendData ? 'Not tracked' : awaitingCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Median wait: 22 mins
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-sm text-light-on-surface-variant">
              Sec 91 Notices Pending
            </h2>
            <Icon name="gavel" className="text-[18px] text-info shrink-0" />
          </header>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {hasBackendData ? 'Not tracked' : noticeCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Verified &amp; ready for issue
            </p>
          </div>
        </article>
      </section>

      {/* Investigation Filter Bar & Queue Tabs */}
      <section
        aria-label="Queue filters"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-wrap items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Complaint queue views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => {
              setActiveTab('all');
              setPage(1);
            }}
            className={`px-gutter-sm py-1.5 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'all'
                ? 'bg-light-primary-tint text-light-on-primary-tint'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            All Complaints ({filteredComplaints.length})
          </button>
          <button
            type="button"
            role="tab"
            disabled={!isDemoData}
            aria-selected={activeTab === 'unassigned'}
            onClick={() => {
              setActiveTab('unassigned');
              setPage(1);
            }}
            className={`px-gutter-sm py-1.5 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'unassigned'
                ? 'bg-light-primary-tint text-light-on-primary-tint'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Unassigned ({hasBackendData ? 'not tracked' : unassignedCount})
          </button>
          <button
            type="button"
            role="tab"
            disabled={!isDemoData}
            aria-selected={activeTab === 'awaiting'}
            onClick={() => {
              setActiveTab('awaiting');
              setPage(1);
            }}
            className={`px-gutter-sm py-1.5 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'awaiting'
                ? 'bg-light-primary-tint text-light-on-primary-tint'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Awaiting Verification ({hasBackendData ? 'not tracked' : awaitingCount})
          </button>
          <button
            type="button"
            role="tab"
            disabled={!isDemoData}
            aria-selected={activeTab === 'high-risk'}
            onClick={() => {
              setActiveTab('high-risk');
              setPage(1);
            }}
            className={`px-gutter-sm py-1.5 rounded font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'high-risk'
                ? 'bg-light-primary-tint text-light-on-primary-tint'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            High-Risk ({hasBackendData ? 'not assessed' : highRiskCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            aria-label="Filter by fraud category"
            value={fraudCategory}
            onChange={(e) => {
              setFraudCategory(e.target.value);
              setPage(1);
            }}
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="All Fraud Categories">All Fraud Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by risk band"
            value={riskBand}
            disabled={hasBackendData}
            onChange={(e) => {
              setRiskBand(e.target.value);
              setPage(1);
            }}
            className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option>All Risk Bands</option>
            <option>Critical (80–100)</option>
            <option>High (60–79)</option>
            <option>Medium (40–59)</option>
          </select>
        </div>
      </section>

      {/* Main Workspace Split: Selectable Complaints Table (8 cols) + Quick-Triage Panel (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Selectable NCRP Complaints Table */}
        <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="w-10 px-gutter-md py-gutter-sm">
                    <input
                      type="checkbox"
                      checked={allVisibleChecked}
                      onChange={toggleAllVisible}
                      aria-label="Select all visible complaints"
                      className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                    />
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-sm py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Complaint &amp; Unit
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-sm py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Primary Indicator
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-sm py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Amount
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-sm py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Risk
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-sm py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right"
                  >
                    Dossier
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant"
                    >
                      {hasBackendData && activeTab === 'awaiting'
                        ? 'Verification status is not stored for these complaint records.'
                        : hasBackendData && activeTab === 'high-risk'
                        ? 'Risk scores are not available for these complaint records.'
                        : 'No complaints match the active filters.'}
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((item) => {
                    const isSelected = selectedComplaint?.id === item.id;
                    const isChecked = checkedIds.includes(item.id);
                    return (
                      <tr
                        key={item.id}
                        aria-selected={isSelected}
                        onClick={() => onSelectComplaint(item.id)}
                        className={`cursor-pointer transition-colors duration-state-change ${
                          isSelected
                            ? 'bg-light-surface-container hover:bg-light-surface-container-high'
                            : 'hover:bg-light-surface-container-low'
                        }`}
                      >
                        <td
                          className="px-gutter-md py-gutter-sm"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRowCheck(item.id)}
                            aria-label={`Select ${item.id}`}
                            className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-sm">
                          <p className="font-mono text-mono-sm text-light-on-surface font-medium tabular-nums whitespace-nowrap">
                            {item.id}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                            {item.reportedShort}
                          </p>
                        </td>
                        <td className="px-gutter-sm py-gutter-sm">
                          <p className="font-mono text-mono-sm text-light-primary whitespace-nowrap">
                            {item.primaryDomain}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                            {item.classification}
                          </p>
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                          {item.amountFormatted}
                        </td>
                        <td
                          className={`px-gutter-sm py-gutter-sm font-label text-label-lg tabular-nums whitespace-nowrap ${
                            item.backendRecord
                              ? 'text-light-on-surface-variant'
                              : riskScoreColorClass(item.riskScore)
                          }`}
                        >
                          {item.backendRecord ? 'Not assessed' : `${item.riskScore}%`}
                        </td>
                        <td className="px-gutter-sm py-gutter-sm">
                          <StatusBadge status={item.verificationStatus} />
                        </td>
                        <td
                          className="px-gutter-md py-gutter-sm text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenDossier(item.id)}
                            className="font-label text-label-sm text-light-primary hover:underline"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-gutter-md py-gutter-sm border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Showing {visibleRows.length} of {filteredComplaints.length} complaints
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

        {/* Contextual Quick-Triage Panel (4 cols) */}
        {selectedComplaint && (
          <aside className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-md">
            <header className="border-b border-light-outline-variant pb-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Selected Complaint Preview
                </p>
                <h2 className="font-title text-title-md text-light-on-surface font-mono tabular-nums mt-0.5 truncate">
                  {selectedComplaint.id}
                </h2>
              </div>
              <span
                className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm shrink-0 ${
                  selectedComplaint.backendRecord
                    ? 'bg-light-surface-container-low text-light-on-surface-variant'
                    : selectedComplaint.riskScore >= 75
                    ? 'bg-light-error-container text-light-on-error-container'
                    : 'bg-success-container text-on-success-container'
                }`}
              >
                {selectedComplaint.backendRecord ? 'Risk not assessed' : `${selectedComplaint.riskScore}% Risk`}
              </span>
            </header>

            <dl className="grid grid-cols-[110px_1fr] gap-y-2 gap-x-gutter-sm text-body-sm">
              <dt className="text-light-on-surface-variant">District Unit</dt>
              <dd className="font-body text-light-on-surface font-bold">
                {selectedComplaint.unit}
              </dd>
              <dt className="text-light-on-surface-variant">Disputed Loss</dt>
              <dd className="font-label text-light-on-surface tabular-nums">
                {selectedComplaint.amountFormatted} ({selectedComplaint.paymentMethods[0] || 'UPI'})
              </dd>
              <dt className="text-light-on-surface-variant">Classification</dt>
              <dd className="font-body text-light-on-surface">
                {selectedComplaint.classification} (
                {selectedComplaint.backendRecord ? 'AI assessment unavailable' : `${selectedComplaint.aiConfidence}% AI`})
              </dd>
              <dt className="text-light-on-surface-variant">Blacklist Hits</dt>
              <dd
                className={`font-label ${
                  selectedComplaint.backendRecord
                    ? 'text-light-on-surface-variant'
                    : selectedComplaint.blacklistHitsSummary === 'No Blacklist Matches'
                    ? 'text-success'
                    : 'text-light-error'
                }`}
              >
                {selectedComplaint.blacklistHitsSummary}
              </dd>
            </dl>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Extracted Indicators
              </p>
              <div className="p-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-primary break-all">
                {selectedComplaint.primaryDomain}
              </div>
              <div className="p-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface break-all">
                {selectedComplaint.vpa}
              </div>
              <div className="p-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface tabular-nums">
                {selectedComplaint.resolvedIp} ({selectedComplaint.asn})
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-light-on-surface">
                  Assigned Analyst
                </span>
                <select
                  value={selectedComplaint.assignedAnalyst}
                  onChange={(e) => onAssignAnalyst([selectedComplaint.id], e.target.value)}
                  disabled={assignmentDisabled || analystOptions.length === 0}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Unassigned">Unassigned</option>
                  {analystOptions.map((analyst) => (
                    <option key={analyst} value={analyst}>
                      {analyst}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => onOpenDossier(selectedComplaint.id)}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
              >
                <Icon name="open_in_new" className="text-[18px]" />
                <span>Open Full Investigation Dossier</span>
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Bulk Assign Analyst Modal */}
      {bulkModalOpen && isDemoData && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-assign-title"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl w-full max-w-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 id="bulk-assign-title" className="font-headline text-headline-sm text-light-on-surface">
                Assign Selected Complaints ({checkedIds.length})
              </h2>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </header>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Assign {checkedIds.length} selected NCRP complaint(s) to an investigating officer:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {checkedIds.map((id) => (
                <span
                  key={id}
                  className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface"
                >
                  {id}
                </span>
              ))}
            </div>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-light-on-surface">Target Analyst</span>
              <select
                value={bulkAnalyst}
                onChange={(e) => setBulkAnalyst(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-2 font-body text-body-sm text-light-on-surface"
              >
                {analystOptions.map((analyst) => (
                  <option key={analyst} value={analyst}>
                    {analyst}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onAssignAnalyst(checkedIds, bulkAnalyst);
                  setBulkModalOpen(false);
                }}
                className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
              >
                Confirm Assignment
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
