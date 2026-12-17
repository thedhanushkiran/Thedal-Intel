import React, { useState } from 'react';
import {
  ComplaintInvestigation,
  IssuedActionRecord,
  NavSectionId,
  SystemNotification,
} from '../types/intelligence';
import { Icon } from './Icon';
import { riskScoreColorClass, StatusBadge } from './StatusBadge';

interface SpecialistModulesProps {
  section: NavSectionId;
  complaints: ComplaintInvestigation[];
  searchQuery: string;
  notifications: SystemNotification[];
  issuedActions: IssuedActionRecord[];
  onInspectComplaint: (id: string) => void;
  onMarkNotificationRead: (id: string) => void;
}

export const SpecialistModules: React.FC<SpecialistModulesProps> = ({
  section,
  complaints,
  searchQuery,
  notifications,
  issuedActions,
  onInspectComplaint,
  onMarkNotificationRead,
}) => {
  const [syncInterval, setSyncInterval] = useState('5 minutes');
  const [autoFlagThreshold, setAutoFlagThreshold] = useState('75');
  const [savedNotice, setSavedNotice] = useState(false);

  const q = searchQuery.trim().toLowerCase();
  const filtered = complaints.filter(
    (c) =>
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.primaryDomain.toLowerCase().includes(q) ||
      c.vpa.toLowerCase().includes(q) ||
      c.resolvedIp.toLowerCase().includes(q) ||
      c.evidenceSha256.toLowerCase().includes(q)
  );

  if (section === 'indicator-explorer') {
    const indicatorRows = filtered.flatMap((c) =>
      c.backendRecord
        ? c.backendRecord.indicators.map((indicator, index) => ({
            key: `${c.id}-${indicator.kind}-${indicator.normalizedValue}-${index}`,
            val: indicator.value,
            type: indicator.kind,
            meta: `${indicator.sourceField}, row ${indicator.sourceRowNumber}`,
            cid: c.id,
          }))
        : [
            { key: `${c.id}-dom`, val: c.primaryDomain, type: 'Domain', meta: c.whois.registrar, cid: c.id },
            { key: `${c.id}-vpa`, val: c.vpa, type: 'Payment VPA', meta: c.paymentMethods[0] || 'UPI', cid: c.id },
            { key: `${c.id}-ip`, val: c.resolvedIp, type: 'IPv4 Origin', meta: `${c.asn} (${c.originCountry})`, cid: c.id },
          ]
    );
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Indicator Explorer
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Browse indicators extracted from saved complaint rows. Cross-complaint correlation is not available yet.
          </p>
        </div>
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Indicator Value
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Source / Metadata
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Linked Case
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right">
                    Dossier
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {indicatorRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant">
                      No extracted indicators are available for the current complaint records.
                    </td>
                  </tr>
                ) : indicatorRows.map((row) => (
                  <tr key={row.key} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary">
                      {row.val}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface">
                      {row.type}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant">
                      {row.meta}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {row.cid}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <button
                        type="button"
                        onClick={() => onInspectComplaint(row.cid)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (section === 'domain-intelligence') {
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Domain Intelligence &amp; WHOIS Telemetry
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype view; domain registration and abuse-profile data are not connected.
          </p>
        </div>
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Domain</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Registrar</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Registered</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Prior Reports</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">SSL / Origin</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered
                  .filter((c) => !c.backendRecord || c.primaryDomain !== 'Not identified')
                  .map((c) => (
                  <tr key={c.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary">{c.primaryDomain}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{c.whois.registrar}</td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums text-light-error">
                      {c.whois.registeredOn} ({c.whois.ageLabel})
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-lg tabular-nums">
                      {c.backendRecord ? 'Not assessed' : c.whois.priorNcrpReports}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                      {c.dns.asnCountry}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <button
                        type="button"
                        onClick={() => onInspectComplaint(c.id)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (section === 'website-analysis') {
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Automated Website Capture &amp; DOM Analysis
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype view; no website capture or analysis service is connected.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm"
            >
              <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <p className="font-mono text-mono-sm text-light-primary">{c.primaryDomain}</p>
                  <h2 className="font-title text-title-md text-light-on-surface mt-0.5">
                    {c.capturedPageTitle}
                  </h2>
                </div>
                <span className={`font-label text-label-lg tabular-nums ${c.backendRecord ? 'text-light-on-surface-variant' : riskScoreColorClass(c.websiteRisk)}`}>
                  {c.backendRecord ? 'Not assessed' : `${c.websiteRisk}% Risk`}
                </span>
              </div>
              <p className="font-mono text-mono-sm text-light-on-surface-variant">{c.httpStatus}</p>
              <ul className="flex flex-col gap-1 font-body text-body-sm text-light-on-surface">
                {c.backendRecord ? (
                  <li className="font-body text-body-sm text-light-on-surface-variant">
                    No website capture or website indicators are available.
                  </li>
                ) : c.websiteRedFlags.slice(0, 2).map((f, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Icon name="error" className="text-[16px] text-light-error mt-0.5 shrink-0" />
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">{c.id}</span>
                <button
                  type="button"
                  onClick={() => onInspectComplaint(c.id)}
                  className="font-label text-label-sm text-light-primary hover:underline"
                >
                  Open Capture Dossier
                </button>
              </div>
            </article>
          ))}
        </div>
      </>
    );
  }

  if (section === 'payment-intelligence') {
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Payment &amp; Mule VPA Intelligence
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype view; no payment-risk or mule-registry service is connected.
          </p>
        </div>
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">VPA / Gateway</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Channel</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Disputed Value</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Payment Risk</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Blacklist Hits</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary">{c.vpa}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{c.paymentMethods.join(', ')}</td>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-lg tabular-nums">{c.amountFormatted}</td>
                    <td className={`px-gutter-md py-gutter-sm font-label text-label-lg tabular-nums ${c.backendRecord ? 'text-light-on-surface-variant' : riskScoreColorClass(c.paymentRisk)}`}>
                      {c.backendRecord ? 'Not assessed' : `${c.paymentRisk}%`}
                    </td>
                    <td className={`px-gutter-md py-gutter-sm font-body text-body-sm ${c.backendRecord ? 'text-light-on-surface-variant' : 'text-light-error'}`}>
                      {c.blacklistHitsSummary}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <button
                        type="button"
                        onClick={() => onInspectComplaint(c.id)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (section === 'risk-assessment') {
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Weighted Risk Scoring Telemetry
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype view; the complaint API does not provide risk scores or a score breakdown.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <span className="font-mono text-mono-sm text-light-on-surface">{c.id}</span>
                <span className={`font-headline text-headline-sm tabular-nums ${c.backendRecord ? 'text-light-on-surface-variant' : riskScoreColorClass(c.riskScore)}`}>
                  {c.backendRecord ? 'Not assessed' : `${c.riskScore}/100`}
                </span>
              </div>
              <p className="font-mono text-mono-sm text-light-primary truncate">{c.primaryDomain}</p>
              <div className="text-body-sm flex justify-between">
                <span>Website Risk</span>
                <span className="font-label tabular-nums">{c.backendRecord ? 'Not assessed' : `${c.websiteRisk}%`}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-light-surface-container-low overflow-hidden">
                <div className="h-full bg-light-primary" style={{ width: `${c.backendRecord ? 0 : c.websiteRisk}%` }} />
              </div>
              <div className="text-body-sm flex justify-between">
                <span>Payment Risk</span>
                <span className="font-label tabular-nums">{c.backendRecord ? 'Not assessed' : `${c.paymentRisk}%`}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-light-surface-container-low overflow-hidden">
                <div className="h-full bg-light-error" style={{ width: `${c.backendRecord ? 0 : c.paymentRisk}%` }} />
              </div>
              <div className="pt-2 flex items-center justify-between">
                <StatusBadge status={c.verificationStatus} />
                <button
                  type="button"
                  onClick={() => onInspectComplaint(c.id)}
                  className="font-label text-label-sm text-light-primary hover:underline"
                >
                  Open Case
                </button>
              </div>
            </article>
          ))}
        </div>
      </>
    );
  }

  if (section === 'infrastructure-correlation') {
    const ipGroups = new Map<string, ComplaintInvestigation[]>();
    filtered.filter((c) => !c.backendRecord && c.resolvedIp !== 'Not assessed').forEach((c) => {
      const list = ipGroups.get(c.resolvedIp) || [];
      list.push(c);
      ipGroups.set(c.resolvedIp, list);
    });

    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Infrastructure &amp; Cluster Correlation
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype view; live infrastructure correlation is not connected.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
          {Array.from(ipGroups.entries()).map(([ip, list]) => (
            <section
              key={ip}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm"
            >
              <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <h2 className="font-mono text-title-md text-light-on-surface tabular-nums">
                    Cluster IP: {ip}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {list[0].dns.hostingProvider} · {list[0].dns.asnCountry}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm tabular-nums">
                  {list.length} Linked Complaints
                </span>
              </header>
              <ul className="divide-y divide-light-outline-variant">
                {list.map((item) => (
                  <li key={item.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-mono-sm text-light-primary truncate">
                        {item.primaryDomain}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {item.id} · VPA: {item.vpa}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectComplaint(item.id)}
                      className="font-label text-label-sm text-light-primary hover:underline shrink-0"
                    >
                      Inspect
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </>
    );
  }

  if (section === 'evidence-vault') {
    const artifacts = filtered.flatMap((c) =>
      c.evidenceRefs.map((evd) => ({ ...evd, complaintId: c.id, domain: c.primaryDomain }))
    );
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Forensic Evidence Vault
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype evidence list; capture and archival services are not connected.
          </p>
        </div>
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Artifact ID</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Description</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">SHA-256 Digest</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Case Ref</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {artifacts.map((art) => (
                  <tr key={art.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary">{art.id}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">
                      {art.title} ({art.size})
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant max-w-xs truncate">
                      {art.sha256}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums">{art.complaintId}</td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <button
                        type="button"
                        onClick={() => onInspectComplaint(art.complaintId)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        View Case
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (section === 'human-verification') {
    const pending = filtered.filter((c) => c.verificationStatus === 'Awaiting Verification');
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Human Verification Queue ({pending.length})
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype review queue. Backend records do not include persisted verification decisions or risk assessments.
          </p>
        </div>
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Complaint</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Primary Domain</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Classification</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">Risk / Confidence</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {pending.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-gutter-md py-8 text-center font-body text-body-sm text-light-on-surface-variant">
                      {filtered.some((complaint) => complaint.backendRecord)
                        ? 'Verification status is not stored for these complaint records.'
                        : 'No sample complaints are awaiting verification.'}
                    </td>
                  </tr>
                ) : (
                  pending.map((c) => (
                    <tr key={c.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums">{c.id}</td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-primary">{c.primaryDomain}</td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{c.classification}</td>
                      <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-error tabular-nums">
                        {c.backendRecord
                          ? 'Not assessed'
                          : `${c.riskScore}% / ${c.aiConfidence}%`}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right">
                        <button
                          type="button"
                          onClick={() => onInspectComplaint(c.id)}
                          className="px-3 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                        >
                          {c.backendRecord ? 'Review Complaint' : 'Review & Sign Off'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (section === 'monitoring-alerts') {
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Monitoring &amp; Watchlist Alerts
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype view; no monitoring feeds are connected.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-sm">
          {notifications.length === 0 ? (
            <p className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md font-body text-body-sm text-light-on-surface-variant">
              No persisted monitoring feed is connected.
            </p>
          ) : notifications.map((n) => (
            <article
              key={n.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-wrap items-center justify-between gap-gutter-md"
            >
              <div className="flex items-start gap-gutter-sm">
                <Icon
                  name={n.severity === 'error' ? 'gpp_bad' : n.severity === 'warning' ? 'warning' : 'info'}
                  className={`text-[20px] mt-0.5 ${
                    n.severity === 'error'
                      ? 'text-light-error'
                      : n.severity === 'warning'
                      ? 'text-warning'
                      : 'text-info'
                  }`}
                />
                <div>
                  <h2 className="font-title text-title-md text-light-on-surface">{n.title}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{n.detail}</p>
                  <p className="font-mono text-mono-sm text-light-outline tabular-nums mt-1">
                    {n.timestamp}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-gutter-sm">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => onMarkNotificationRead(n.id)}
                    className="px-gutter-sm py-1 rounded border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant hover:bg-light-surface-container-low"
                  >
                    Acknowledge
                  </button>
                )}
                {n.complaintId && (
                  <button
                    type="button"
                    onClick={() => onInspectComplaint(n.complaintId!)}
                    className="px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container"
                  >
                    Inspect Case
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </>
    );
  }

  if (section === 'reports-notices') {
    return (
      <>
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Issued Section 91 Notices &amp; Takedown Logs
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Prototype log; notices and takedown requests are not dispatched or persisted.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-md">
          {issuedActions.length === 0 ? (
            <p className="rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md font-body text-body-sm text-light-on-surface-variant">
              No notices or takedown actions are persisted by the current API.
            </p>
          ) : issuedActions.map((act) => (
            <article
              key={act.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-gutter-sm"
            >
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-mono text-mono-sm text-light-primary">{act.referenceNo}</span>
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {act.type} — {act.target}
                  </h2>
                </div>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {act.issuedAt}
                </span>
              </header>
              <p className="font-body text-body-sm text-light-on-surface">
                <strong>Recipient:</strong> {act.recipient} · <strong>Issued By:</strong> {act.issuedBy}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant whitespace-pre-line">
                {act.content}
              </p>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => onInspectComplaint(act.complaintId)}
                  className="font-label text-label-sm text-light-primary hover:underline"
                >
                  Open Investigation ({act.complaintId})
                </button>
              </div>
            </article>
          ))}
        </div>
      </>
    );
  }

  // Settings
  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Platform &amp; Watchlist Settings
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Configure NCRP ingestion cadence, risk scoring thresholds, and analyst unit defaults.
        </p>
      </div>
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm max-w-2xl flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface">NCRP Feed Sync Interval</span>
            <select
              value={syncInterval}
              onChange={(e) => setSyncInterval(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm"
            >
              <option>Real-time Stream</option>
              <option>5 minutes</option>
              <option>15 minutes</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface">
              High-Risk Escalation Threshold
            </span>
            <input
              type="number"
              min={50}
              max={99}
              value={autoFlagThreshold}
              onChange={(e) => setAutoFlagThreshold(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-mono text-mono-sm"
            />
          </label>
        </div>
        <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant">
          <span className="font-body text-body-sm text-success">
            {savedNotice ? 'Configuration saved for TNCCW-CHN-042.' : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 2500);
            }}
            className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            Save Preferences
          </button>
        </div>
      </section>
    </>
  );
};
