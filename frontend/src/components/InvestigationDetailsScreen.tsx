import React, { useState, useEffect } from 'react';
import {
  ApiRiskAssessment,
  ComplaintInvestigation,
  CorrelatedComplaint,
  DecisionType,
  EvidenceArtifact,
} from '../types/intelligence';
import { getCorrelatedComplaints, getDomainIntelligence } from '../services/api';
import { Icon } from './Icon';
import { StatusBadge } from './StatusBadge';
import { WebsiteCapturePreview } from './WebsiteCapturePreview';

interface InvestigationDetailsScreenProps {
  complaint: ComplaintInvestigation;
  onBackToQueue: () => void;
  onDraftSec91: () => void;
  onRequestTakedown: () => void;
  onViewEvidence: (artifact: EvidenceArtifact) => void;
  onRecordDecision: (params: {
    complaintId: string;
    decision: DecisionType;
    modifiedCategory?: string;
    remarks: string;
    attachedEvidence: string;
  }) => void;
  onOpenCorrelatedComplaint: (complaintId: number) => void;
  onExportComplaint: (complaintId: number) => Promise<void>;
  fraudCategories: string[];
}

export const InvestigationDetailsScreen: React.FC<InvestigationDetailsScreenProps> = ({
  complaint,
  onBackToQueue,
  onDraftSec91,
  onRequestTakedown,
  onViewEvidence,
  onRecordDecision,
  onOpenCorrelatedComplaint,
  onExportComplaint,
  fraudCategories,
}) => {
  const [decision, setDecision] = useState<DecisionType>('accept');
  const [modifiedCategory, setModifiedCategory] = useState<string>(complaint.classification);
  const [remarks, setRemarks] = useState<string>('');
  const [attachedEvidence, setAttachedEvidence] = useState<string>(
    complaint.evidenceRefs.length > 0
      ? `${complaint.evidenceRefs.map((e) => e.id).join(', ')} (All ${complaint.evidenceRefs.length} linked)`
      : 'No captured artifacts linked'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [riskAssessment, setRiskAssessment] = useState<ApiRiskAssessment | null>(null);
  const [riskLoading, setRiskLoading] = useState(false);
  const [riskError, setRiskError] = useState<string | null>(null);
  const [correlationLookups, setCorrelationLookups] = useState<
    Record<
      number,
      {
        status: 'loading' | 'loaded' | 'error';
        complaints: CorrelatedComplaint[];
        error?: string;
      }
    >
  >({});

  useEffect(() => {
    setDecision('accept');
    setModifiedCategory(complaint.classification);
    setRemarks('');
    setAttachedEvidence(
      complaint.evidenceRefs.length > 0
        ? `${complaint.evidenceRefs.map((e) => e.id).join(', ')} (All ${complaint.evidenceRefs.length} linked)`
        : 'No captured artifacts linked'
    );
    setExporting(false);
    setRiskAssessment(null);
    setRiskLoading(false);
    setRiskError(null);
    setCorrelationLookups({});
  }, [complaint]);

  const riskDomain = complaint.backendRecord?.indicators.find(
    (indicator) => indicator.kind === 'domain'
  )?.normalizedValue;

  const handleRunRiskAnalysis = async () => {
    if (!riskDomain) return;
    setRiskLoading(true);
    setRiskError(null);
    try {
      const result = await getDomainIntelligence(riskDomain);
      setRiskAssessment(result.risk_assessment);
    } catch (error) {
      setRiskError(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setRiskLoading(false);
    }
  };

  const handleCheckCorrelations = async (indicatorId: number) => {
    setCorrelationLookups((previous) => ({
      ...previous,
      [indicatorId]: {
        status: 'loading',
        complaints: previous[indicatorId]?.complaints ?? [],
      },
    }));
    try {
      const related = await getCorrelatedComplaints(indicatorId);
      setCorrelationLookups((previous) => ({
        ...previous,
        [indicatorId]: { status: 'loaded', complaints: related },
      }));
    } catch (error) {
      setCorrelationLookups((previous) => ({
        ...previous,
        [indicatorId]: {
          status: 'error',
          complaints: [],
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      }));
    }
  };

  const handleExport = async () => {
    const complaintId = complaint.backendRecord?.id;
    if (complaintId === undefined) return;
    setExporting(true);
    try {
      await onExportComplaint(complaintId);
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRecordDecision({
      complaintId: complaint.id,
      decision,
      modifiedCategory: decision === 'modify' ? modifiedCategory : undefined,
      remarks,
      attachedEvidence,
    });
  };

  const matchedCount = complaint.blacklistChecks.filter((b) => b.matched).length;
  const riskLabel = complaint.backendRecord
    ? riskAssessment
      ? `${riskAssessment.risk_level.toUpperCase()} Risk (${riskAssessment.score})`
      : 'Risk not assessed'
    : complaint.riskScore >= 85
      ? `Critical Risk (${complaint.riskScore}%)`
      : complaint.riskScore >= 70
      ? `High Risk (${complaint.riskScore}%)`
      : `Low Risk (${complaint.riskScore}%)`;

  const riskBadgeClasses = complaint.backendRecord
    ? riskAssessment && ['high', 'critical'].includes(riskAssessment.risk_level)
      ? 'bg-light-error-container text-light-on-error-container'
      : 'bg-light-surface-container-low text-light-on-surface-variant'
    : complaint.riskScore >= 75
      ? 'bg-light-error-container text-light-on-error-container'
      : 'bg-success-container text-on-success-container';

  const statusTextColor =
    complaint.verificationStatus === 'Not recorded'
      ? 'text-light-on-surface-variant'
      : complaint.verificationStatus === 'Awaiting Verification'
      ? 'text-warning'
      : complaint.verificationStatus === 'Verified Benign'
      ? 'text-success'
      : 'text-light-error';

  return (
    <>
      {/* Contextual Breadcrumb & Case Header */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
            <button
              type="button"
              onClick={onBackToQueue}
              className="text-light-primary hover:underline flex items-center gap-1"
            >
              <Icon name="arrow_back" className="text-[16px]" />
              <span>NCRP Complaints</span>
            </button>
            <span>/</span>
            <span className="font-mono text-mono-sm text-light-on-surface">{complaint.id}</span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm mt-1">
            <h1 className="font-headline text-headline-md text-light-on-surface font-mono tabular-nums">
              {complaint.id}
            </h1>
            <span
              role="status"
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${riskBadgeClasses}`}
            >
              {riskLabel}
            </span>
            <StatusBadge status={complaint.verificationStatus} />
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant">
            Classification:{' '}
            <strong className="text-light-on-surface">{complaint.classification}</strong> · Unit:{' '}
            {complaint.jurisdiction} · Reported:{' '}
            <span className="font-mono text-mono-sm tabular-nums">{complaint.reportedAt}</span> ·
            Disputed Amount:{' '}
            <span className="font-label tabular-nums text-light-on-surface">
              {complaint.amountFormatted}
            </span>
          </p>
        </div>

        {complaint.backendRecord ? (
          <div className="flex flex-col items-start gap-gutter-xs">
            <p className="max-w-xs font-body text-body-sm text-light-on-surface-variant">
              Notice and enforcement actions are not connected to the backend.
            </p>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-white font-label text-label-lg hover:opacity-90 disabled:opacity-50"
            >
              <Icon name="download" className="text-[18px]" />
              <span>{exporting ? 'Preparing annexure…' : 'Export case annexure'}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onDraftSec91}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <Icon name="gavel" className="text-[18px]" />
              <span>Draft Sec 91 Notice</span>
            </button>
            <button
              type="button"
              onClick={onRequestTakedown}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-error text-light-on-error font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0"
            >
              <Icon name="block" className="text-[18px]" />
              <span>Request Domain Takedown</span>
            </button>
          </div>
        )}
      </div>

      {/* 12-Column Investigation Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Left / Main Forensic Column (8 cols) */}
        <div className="xl:col-span-8 flex flex-col gap-gutter-md">
          {/* Extracted URLs & Domains */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Extracted URLs &amp; Domains
              </h2>
              <span className="font-label text-label-sm text-light-outline">
                {complaint.backendRecord
                  ? `${complaint.backendRecord.indicators.length} Indicators`
                  : '4 Indicators'}
              </span>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Original Reported URL
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('orig', complaint.originalUrl)}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    {copiedKey === 'orig' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-mono-sm text-light-primary break-all text-balance mt-1">
                  {complaint.originalUrl}
                </p>
              </div>

              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Final Redirect URL
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('redir', complaint.finalRedirectUrl)}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    {copiedKey === 'redir' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-mono-sm text-light-error break-all text-balance mt-1">
                  {complaint.finalRedirectUrl}
                </p>
              </div>

              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Resolved IPv4 / Origin
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('ip', complaint.resolvedIp)}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    {copiedKey === 'ip' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-mono-sm text-light-on-surface tabular-nums mt-1">
                  {complaint.resolvedIp} ({complaint.asn} / Origin {complaint.originCountry})
                </p>
              </div>

              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Extracted Payment VPA
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('vpa', complaint.vpa)}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    {copiedKey === 'vpa' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono text-mono-sm text-light-on-surface mt-1">
                  {complaint.vpa}
                </p>
              </div>
            </div>
          </section>

          {/* Website Screenshot & Capture Metadata */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Website Screenshot &amp; Capture Record
              </h2>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                {complaint.captureTimestamp}
              </span>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start">
              <div className="md:col-span-7 border border-light-outline-variant rounded overflow-hidden bg-light-surface-container-low">
                <WebsiteCapturePreview complaint={complaint} />
              </div>
              <div className="md:col-span-5 flex flex-col gap-gutter-sm">
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Captured Page Title
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface font-bold mt-0.5">
                    {complaint.capturedPageTitle}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    HTTP Status &amp; Redirects
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface tabular-nums mt-0.5">
                    {complaint.httpStatus}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Evidence SHA-256 Hash
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy('sha', complaint.evidenceSha256)}
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      {copiedKey === 'sha' ? 'Copied' : 'Copy Hash'}
                    </button>
                  </div>
                  <p className="font-mono text-mono-sm text-light-on-surface break-all mt-0.5">
                    {complaint.evidenceSha256}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Domain Registration (WHOIS) & DNS / Hosting Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
              <header className="border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Domain Registration (WHOIS)
                </h2>
              </header>
              <dl className="grid grid-cols-[120px_1fr] gap-y-2 gap-x-gutter-sm text-body-sm">
                <dt className="text-light-on-surface-variant">Registrar</dt>
                <dd className="font-body text-light-on-surface font-bold min-w-0">
                  {complaint.whois.registrar}
                </dd>
                <dt className="text-light-on-surface-variant">Registered On</dt>
                <dd
                  className={`font-mono text-mono-sm tabular-nums min-w-0 ${
                    complaint.whois.priorNcrpReports > 0 ? 'text-light-error' : 'text-light-on-surface'
                  }`}
                >
                  {complaint.whois.registeredOn} ({complaint.whois.ageLabel})
                </dd>
                <dt className="text-light-on-surface-variant">Expires On</dt>
                <dd className="font-mono text-mono-sm text-light-on-surface tabular-nums min-w-0">
                  {complaint.whois.expiresOn}
                </dd>
                <dt className="text-light-on-surface-variant">Registrant</dt>
                <dd className="font-body text-light-on-surface min-w-0">
                  {complaint.whois.registrant}
                </dd>
                <dt className="text-light-on-surface-variant">Prior NCRP Reports</dt>
                <dd
                  className={`font-label tabular-nums min-w-0 ${
                    complaint.whois.priorNcrpReports > 0 ? 'text-light-error' : 'text-success'
                  }`}
                >
                  {complaint.whois.priorNcrpReports} linked complaints
                </dd>
              </dl>
            </section>

            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
              <header className="border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">
                  DNS &amp; Hosting Details
                </h2>
              </header>
              <dl className="grid grid-cols-[120px_1fr] gap-y-2 gap-x-gutter-sm text-body-sm">
                <dt className="text-light-on-surface-variant">Hosting Provider</dt>
                <dd className="font-body text-light-on-surface font-bold min-w-0">
                  {complaint.dns.hostingProvider}
                </dd>
                <dt className="text-light-on-surface-variant">ASN / Country</dt>
                <dd className="font-mono text-mono-sm text-light-on-surface tabular-nums min-w-0">
                  {complaint.dns.asnCountry}
                </dd>
                <dt className="text-light-on-surface-variant">Nameservers</dt>
                <dd className="font-mono text-mono-sm text-light-on-surface min-w-0 truncate">
                  {complaint.dns.nameservers}
                </dd>
                <dt className="text-light-on-surface-variant">SSL Certificate</dt>
                <dd className="font-body text-light-on-surface min-w-0">
                  {complaint.dns.sslCertificate}
                </dd>
                <dt className="text-light-on-surface-variant">MX / SPF Record</dt>
                <dd className="font-mono text-mono-sm text-light-on-surface min-w-0">
                  {complaint.dns.mxSpfRecord}
                </dd>
              </dl>
            </section>
          </div>

          {/* Blacklist Intelligence */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Blacklist Intelligence
              </h2>
              <span
                className={`font-label text-label-sm ${
                  complaint.backendRecord
                    ? 'text-light-on-surface-variant'
                    : matchedCount > 0
                    ? 'text-light-error'
                    : 'text-success'
                }`}
              >
                {complaint.backendRecord ? 'Not checked' : `${matchedCount} Confirmed Matches`}
              </span>
            </header>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
              {complaint.blacklistChecks.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No blacklist check results are available for this complaint.
                </p>
              ) : complaint.blacklistChecks.map((hit) => (
                <div
                  key={hit.source}
                  className={`p-gutter-sm rounded ${
                    hit.matched
                      ? 'bg-light-error-container text-light-on-error-container'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
                  }`}
                >
                  <p className="font-label text-label-sm">{hit.source}</p>
                  <p className="font-body text-body-sm font-bold mt-0.5">{hit.status}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Payment Intelligence & Website Red Flags */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
              <header className="border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Payment Methods &amp; Red Flags
                </h2>
              </header>
              <div className="flex flex-wrap gap-gutter-xs">
                {complaint.paymentMethods.map((pm) => (
                  <span
                    key={pm}
                    className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container text-light-on-surface font-label text-label-sm"
                  >
                    {pm}
                  </span>
                ))}
              </div>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface mt-1">
                {complaint.paymentRedFlags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-gutter-xs">
                    <Icon
                      name={flag.severity === 'error' ? 'error' : 'warning'}
                      className={`text-[16px] mt-0.5 shrink-0 ${
                        flag.severity === 'error' ? 'text-light-error' : 'text-warning'
                      }`}
                    />
                    <span>{flag.text}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
              <header className="border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">Website Red Flags</h2>
              </header>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-surface">
                {complaint.websiteRedFlags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-gutter-xs">
                    <Icon
                      name={flag.severity === 'error' ? 'error' : 'warning'}
                      className={`text-[16px] mt-0.5 shrink-0 ${
                        flag.severity === 'error' ? 'text-light-error' : 'text-warning'
                      }`}
                    />
                    <span>{flag.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Case Audit Trail (visible after actions or initial ingest) */}
          {complaint.auditLog.length > 0 && (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
              <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Investigation Audit Log
                </h2>
                <span className="font-label text-label-sm text-light-outline">
                  {complaint.auditLog.length} Entries
                </span>
              </header>
              <ul className="divide-y divide-light-outline-variant">
                {complaint.auditLog.map((entry) => (
                  <li key={entry.id} className="py-2 flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="font-label text-label-lg text-light-on-surface">
                        {entry.action}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant ml-2">
                        by {entry.actor}
                      </span>
                      {entry.notes && (
                        <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                          Remarks: {entry.notes}
                        </p>
                      )}
                    </div>
                    <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                      {entry.timestamp}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right Contextual Panel (4 cols): Risk Visualisation, AI Explanation, Evidence & Human Verification */}
        <aside className="xl:col-span-4 flex flex-col gap-gutter-md">
          {complaint.backendRecord && (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
              <header className="border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Original Complaint Record
                </h2>
                <p className="font-mono text-mono-sm text-light-on-surface-variant">
                  {complaint.backendRecord.sourceFilename} · row {complaint.backendRecord.sourceRowNumber}
                </p>
              </header>
              <p className="font-body text-body-sm text-light-on-surface whitespace-pre-wrap break-words">
                {complaint.backendRecord.crimeAdditionalInformation || 'No complaint narrative supplied.'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant whitespace-pre-wrap break-words">
                {complaint.backendRecord.suspectDetails
                  ? `Suspect details: ${complaint.backendRecord.suspectDetails}`
                  : 'No suspect details supplied.'}
              </p>
              <div className="border-t border-light-outline-variant pt-gutter-sm">
                <h3 className="font-label text-label-sm text-light-on-surface-variant">
                  Deterministically extracted indicators
                </h3>
                {complaint.backendRecord.indicators.length === 0 ? (
                  <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
                    No indicators were extracted.
                  </p>
                ) : (
                  <ul className="mt-1 flex flex-col gap-1">
                    {complaint.backendRecord.indicators.map((indicator, index) => (
                      <li
                        key={`${indicator.id}-${index}`}
                        className="font-body text-body-sm text-light-on-surface break-words"
                      >
                        <p className="font-mono text-mono-sm break-all">
                          {indicator.kind}: {indicator.value}
                        </p>
                        <button
                          type="button"
                          disabled={correlationLookups[indicator.id]?.status === 'loading'}
                          onClick={() => handleCheckCorrelations(indicator.id)}
                          className="mt-1 font-label text-label-sm text-light-primary hover:underline disabled:opacity-50"
                        >
                          {correlationLookups[indicator.id]?.status === 'loading'
                            ? 'Checking linked complaints…'
                            : correlationLookups[indicator.id]?.status === 'loaded'
                            ? 'Refresh linked complaints'
                            : 'Check linked complaints'}
                        </button>
                        {correlationLookups[indicator.id]?.status === 'error' && (
                          <p role="alert" className="mt-1 text-light-error">
                            {correlationLookups[indicator.id].error}
                          </p>
                        )}
                        {correlationLookups[indicator.id]?.status === 'loaded' && (
                          <div className="mt-1">
                            <p className="text-light-on-surface-variant">
                              This indicator also appears in{' '}
                              {correlationLookups[indicator.id].complaints.length} other{' '}
                              {correlationLookups[indicator.id].complaints.length === 1
                                ? 'complaint'
                                : 'complaints'}
                              .
                            </p>
                            {correlationLookups[indicator.id].complaints.length > 0 && (
                              <ul className="mt-1 flex flex-col gap-1">
                                {correlationLookups[indicator.id].complaints.map((related) => (
                                  <li key={related.id}>
                                    <button
                                      type="button"
                                      onClick={() => onOpenCorrelatedComplaint(related.id)}
                                      className="font-label text-label-sm text-light-primary hover:underline"
                                    >
                                      {related.reference_id || `Complaint ${related.id}`} ·{' '}
                                      {related.id}
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {complaint.backendRecord && (
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-md">
              <header className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Explainable Risk Assessment
                </h2>
                <button
                  type="button"
                  onClick={handleRunRiskAnalysis}
                  disabled={!riskDomain || riskLoading}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-primary text-white font-label text-label-sm hover:opacity-90 disabled:opacity-50"
                >
                  {riskLoading ? 'Running passive checks…' : 'Run passive analysis'}
                </button>
              </header>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Analysis uses the complaint&apos;s extracted domain and runs only when requested.
                Results are not saved to the complaint record.
              </p>
              {!riskDomain && (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No domain indicator is available for analysis.
                </p>
              )}
              {riskError && (
                <p role="alert" className="font-body text-body-sm text-light-error">
                  Passive analysis failed: {riskError}
                </p>
              )}
              {riskAssessment ? (
                <div className="flex flex-col gap-gutter-sm">
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div className="p-gutter-sm rounded bg-light-surface-container-low">
                      <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                        {riskAssessment.score}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Deterministic weighted score
                      </p>
                    </div>
                    <div className="p-gutter-sm rounded bg-light-surface-container-low">
                      <p className="font-label text-label-lg text-light-on-surface capitalize">
                        {riskAssessment.risk_level}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Level · {riskAssessment.confidence} confidence
                      </p>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-label text-label-lg text-light-on-surface">
                      Score factors
                    </h3>
                    {riskAssessment.factors.length === 0 ? (
                      <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
                        No risk factors were returned by the passive checks.
                      </p>
                    ) : (
                      <ul className="mt-1 flex flex-col gap-gutter-xs">
                        {riskAssessment.factors.map((factor) => (
                          <li
                            key={factor.factor}
                            className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant"
                          >
                            <div className="flex items-start justify-between gap-gutter-sm">
                              <span className="font-label text-label-sm text-light-on-surface">
                                {factor.label}
                              </span>
                              <span className="font-mono text-mono-sm text-light-on-surface tabular-nums whitespace-nowrap">
                                +{factor.weight}
                              </span>
                            </div>
                            <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
                              {factor.evidence}
                            </p>
                            <p className="mt-1 font-mono text-mono-sm text-light-outline break-all">
                              Factor: {factor.factor}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <p className="border-t border-light-outline-variant pt-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                    {riskAssessment.disclaimer}
                  </p>
                </div>
              ) : (
                !riskError && (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Risk is not assessed yet. Run passive analysis to retrieve the deterministic
                    score and its factor-by-factor evidence.
                  </p>
                )
              )}
            </section>
          )}

          {/* Risk Visualisation Card */}
          <section className={`bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-md ${complaint.backendRecord ? 'hidden' : ''}`}>
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                Weighted Risk Assessment
              </h2>
              <span
                className={`px-gutter-sm py-0.5 rounded-sm font-label text-label-sm shrink-0 ${riskBadgeClasses}`}
              >
                {complaint.backendRecord
                  ? 'Not assessed'
                  : complaint.riskScore >= 85
                  ? 'Critical'
                  : complaint.riskScore >= 70
                  ? 'High'
                  : 'Low'}
              </span>
            </header>

            <div className="flex items-baseline justify-between">
              <div>
                <p
                  className={`font-headline text-headline-lg tabular-nums ${
                    complaint.riskScore >= 75 ? 'text-light-error' : 'text-light-on-surface'
                  }`}
                >
                  {complaint.backendRecord ? 'Not assessed' : `${complaint.riskScore}%`}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Weighted Risk Score
                </p>
              </div>
              <div className="text-right">
                <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {complaint.backendRecord ? 'Not assessed' : `${complaint.aiConfidence}%`}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">AI Confidence</p>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <div>
                <div className="flex justify-between font-body text-body-sm mb-1">
                  <span className="text-light-on-surface">
                    Website Risk
                    {complaint.backendRecord
                      ? ' (not assessed)'
                      : ` (${complaint.websiteFlagsCount} flags)`}
                  </span>
                  <span
                    className={`font-label tabular-nums ${
                      complaint.websiteRisk >= 75 ? 'text-light-error' : 'text-light-on-surface'
                    }`}
                  >
                    {complaint.backendRecord ? 'Not assessed' : `${complaint.websiteRisk}%`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      complaint.websiteRisk >= 75 ? 'bg-light-error' : 'bg-light-primary'
                    }`}
                    style={{ width: `${complaint.websiteRisk}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-body text-body-sm mb-1">
                  <span className="text-light-on-surface">
                    Payment Risk
                    {complaint.backendRecord
                      ? ' (not assessed)'
                      : ` (${complaint.paymentFlagsCount} flags)`}
                  </span>
                  <span
                    className={`font-label tabular-nums ${
                      complaint.paymentRisk >= 75 ? 'text-light-error' : 'text-light-on-surface'
                    }`}
                  >
                    {complaint.backendRecord ? 'Not assessed' : `${complaint.paymentRisk}%`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-low overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      complaint.paymentRisk >= 75 ? 'bg-light-error' : 'bg-light-primary'
                    }`}
                    style={{ width: `${complaint.paymentRisk}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between font-body text-body-sm">
              <span className="text-light-on-surface-variant">Human Verification Status</span>
              <span className={`font-label ${statusTextColor}`}>
                {complaint.verificationStatus}
              </span>
            </div>
          </section>

          {/* Analysis Summary & Evidence References */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
            <header className="border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">
                {complaint.backendRecord ? 'Analysis Summary' : 'AI Forensic Explanation'}
              </h2>
            </header>
            <p className="font-body text-body-sm text-light-on-surface text-pretty">
              {complaint.aiExplanation}
            </p>
            <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Evidence References
              </p>
              {complaint.evidenceRefs.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {complaint.backendRecord
                    ? 'No evidence capture service is connected for this record.'
                    : 'Automated evidence bundle queued for archival.'}
                </p>
              ) : (
                complaint.evidenceRefs.map((evd) => (
                  <button
                    key={evd.id}
                    type="button"
                    onClick={() => onViewEvidence(evd)}
                    className="text-left font-mono text-mono-sm text-light-primary hover:underline"
                  >
                    {evd.id} · {evd.title}
                  </button>
                ))
              )}
            </div>
          </section>

          {/* Human Verification Controls */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-md">
            <header className="border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">Human Verification</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                Analyst sign-off required before enforcement action.
              </p>
            </header>

            {complaint.backendRecord ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Verification decisions are not persisted by the current API. This complaint remains
                awaiting an authorized analyst review.
              </p>
            ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm">
              <fieldset className="flex flex-col gap-gutter-xs">
                <legend className="font-label text-label-lg text-light-on-surface mb-1">
                  Verification Decision
                </legend>
                <label className="flex items-center gap-gutter-sm p-2 rounded border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer">
                  <input
                    type="radio"
                    name="decision"
                    value="accept"
                    checked={decision === 'accept'}
                    onChange={() => setDecision('accept')}
                    className="text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">
                    Accept Classification ({complaint.classification})
                  </span>
                </label>

                <label className="flex items-center gap-gutter-sm p-2 rounded border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer">
                  <input
                    type="radio"
                    name="decision"
                    value="reject"
                    checked={decision === 'reject'}
                    onChange={() => setDecision('reject')}
                    className="text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">
                    Reject Classification
                  </span>
                </label>

                <label className="flex items-center gap-gutter-sm p-2 rounded border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer">
                  <input
                    type="radio"
                    name="decision"
                    value="modify"
                    checked={decision === 'modify'}
                    onChange={() => setDecision('modify')}
                    className="text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">
                    Modify Classification
                  </span>
                </label>

                {decision === 'modify' && (
                  <select
                    aria-label="Modified fraud classification"
                    value={modifiedCategory}
                    onChange={(e) => setModifiedCategory(e.target.value)}
                    className="mt-1 w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface"
                  >
                    {fraudCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}

                <label className="flex items-center gap-gutter-sm p-2 rounded border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer">
                  <input
                    type="radio"
                    name="decision"
                    value="examine"
                    checked={decision === 'examine'}
                    onChange={() => setDecision('examine')}
                    className="text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">
                    Requires Further Examination
                  </span>
                </label>

                <label className="flex items-center gap-gutter-sm p-2 rounded border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer">
                  <input
                    type="radio"
                    name="decision"
                    value="benign"
                    checked={decision === 'benign'}
                    onChange={() => setDecision('benign')}
                    className="text-light-primary focus:ring-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">
                    Benign / False Positive
                  </span>
                </label>
              </fieldset>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-light-on-surface">
                  Reviewer Remarks
                </span>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter forensic rationale, Section 91 target, or escalation notes..."
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-light-on-surface">
                  Attach Supporting Evidence
                </span>
                <select
                  value={attachedEvidence}
                  onChange={(e) => setAttachedEvidence(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  {complaint.evidenceRefs.length > 0 ? (
                    <>
                      <option
                        value={`${complaint.evidenceRefs.map((e) => e.id).join(', ')} (All ${complaint.evidenceRefs.length} linked)`}
                      >
                        {complaint.evidenceRefs.map((e) => e.id).join(', ')} (All{' '}
                        {complaint.evidenceRefs.length} linked)
                      </option>
                      <option value={`${complaint.evidenceRefs[0].id} (Screenshot & DOM only)`}>
                        {complaint.evidenceRefs[0].id} (Screenshot &amp; DOM only)
                      </option>
                    </>
                  ) : (
                    <option value="Automated Hash Bundle">Automated Hash Bundle</option>
                  )}
                </select>
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change mt-1"
              >
                <Icon name="verified_user" className="text-[18px]" />
                <span>Record Analyst Decision</span>
              </button>
            </form>
            )}
          </section>
        </aside>
      </div>
    </>
  );
};
