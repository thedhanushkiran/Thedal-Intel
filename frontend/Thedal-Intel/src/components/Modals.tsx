import React, { useState } from 'react';
import {
  ComplaintInvestigation,
  EvidenceArtifact,
  JurisdictionUnit,
} from '../types/intelligence';
import { Icon } from './Icon';

/* 1. Sec 91 CrPC / Sec 94 BNSS Legal Notice Drafter Modal */
interface Sec91ModalProps {
  complaint: ComplaintInvestigation;
  onClose: () => void;
  onIssueNotice: (recipient: string, content: string) => void;
}

export const Sec91NoticeModal: React.FC<Sec91ModalProps> = ({
  complaint,
  onClose,
  onIssueNotice,
}) => {
  const [recipient, setRecipient] = useState(
    `Nodal Officer (Cyber Crime Cell Desk) — ${complaint.vpa.split('@')[1]?.toUpperCase() || 'NPCI / Bank'}`
  );
  const [content, setContent] = useState(
    `NOTICE U/S 91 CrPC (SEC 94 BNSS, 2023)\nTamil Nadu Cyber Crime Wing — ${complaint.jurisdiction}\nRef: ${complaint.id}\n\nTo: ${
      complaint.vpa.split('@')[1]?.toUpperCase() || 'Payment Nodal Officer'
    }\n\nSubject: Urgent Preservation, KYC & Debit Freeze Request for Mule VPA ${complaint.vpa}\n\n1. The above-referenced NCRP complaint reports fraudulent loss of ${
      complaint.amountFormatted
    } routed via phishing domain ${complaint.primaryDomain} (${complaint.resolvedIp}) to VPA ${
      complaint.vpa
    }.\n2. You are hereby directed to furnish within 24 hours: (a) Beneficiary KYC & linked bank account details, (b) IP & device telemetry for last 30 days, and (c) immediate lien/debit freeze on disputed proceeds.\n\nSHA-256 Evidence Ref: ${
      complaint.evidenceSha256
    }`
  );

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sec91-title"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl w-full max-w-2xl p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto">
        <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
          <div>
            <h2 id="sec91-title" className="font-headline text-headline-sm text-light-on-surface">
              Draft Section 91 CrPC / Section 94 BNSS Notice
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              Case {complaint.id} · VPA {complaint.vpa}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </header>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-light-on-surface">Recipient Entity</span>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm text-light-on-surface"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-light-on-surface">Notice Body</span>
          <textarea
            rows={10}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-mono text-mono-sm text-light-on-surface"
          />
        </label>

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onIssueNotice(recipient, content)}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            <Icon name="gavel" className="text-[18px]" />
            <span>Issue &amp; Log Notice</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Domain Takedown Modal */
interface TakedownModalProps {
  complaint: ComplaintInvestigation;
  onClose: () => void;
  onSubmitTakedown: (recipient: string, notes: string) => void;
}

export const TakedownModal: React.FC<TakedownModalProps> = ({
  complaint,
  onClose,
  onSubmitTakedown,
}) => {
  const [recipient, setRecipient] = useState(
    `CERT-In / NIXI & Registrar Abuse (${complaint.whois.registrar})`
  );
  const [notes, setNotes] = useState(
    `Requesting immediate DNS suspension & Sec 69A IT Act blocking for ${complaint.primaryDomain} (IP ${complaint.resolvedIp}). Linked to ${complaint.whois.priorNcrpReports} NCRP complaints and confirmed on I4C CyberDost watchlist.`
  );

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="takedown-title"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl w-full max-w-xl p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
          <div>
            <h2 id="takedown-title" className="font-headline text-headline-sm text-light-on-surface">
              Request Domain Takedown
            </h2>
            <p className="font-mono text-mono-sm text-light-error">{complaint.primaryDomain}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </header>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-light-on-surface">
            Registrar / Nodal Agency
          </span>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm text-light-on-surface"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-light-on-surface">
            Abuse Justification &amp; Evidence Hash
          </span>
          <textarea
            rows={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm text-light-on-surface"
          />
        </label>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSubmitTakedown(recipient, notes)}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-error text-light-on-error font-label text-label-lg hover:opacity-90"
          >
            <Icon name="block" className="text-[18px]" />
            <span>Dispatch Takedown Request</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* 3. Evidence Artifact Viewer Modal */
interface EvidenceModalProps {
  artifact: EvidenceArtifact;
  onClose: () => void;
}

export const EvidenceViewerModal: React.FC<EvidenceModalProps> = ({ artifact, onClose }) => (
  <div
    className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="evidence-modal-title"
  >
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl w-full max-w-2xl p-gutter-lg flex flex-col gap-gutter-md">
      <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <h2 id="evidence-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            {artifact.id} · {artifact.title}
          </h2>
          <p className="font-mono text-mono-sm text-light-on-surface-variant">
            {artifact.type} · {artifact.size} · {artifact.capturedAt}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
        >
          <Icon name="close" className="text-[18px]" />
        </button>
      </header>

      <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
        <p className="font-label text-label-sm text-light-on-surface-variant">SHA-256 Digest</p>
        <p className="font-mono text-mono-sm text-light-on-surface break-all mt-0.5">
          {artifact.sha256}
        </p>
      </div>

      <pre className="p-gutter-md rounded bg-navy-surface text-on-navy-surface font-mono text-mono-sm overflow-x-auto whitespace-pre-wrap">
        {artifact.previewContent}
      </pre>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg"
        >
          Close Viewer
        </button>
      </div>
    </div>
  </div>
);

/* 4. Import NCRP Batch Modal */
interface ImportBatchModalProps {
  onClose: () => void;
  onImport: (payload: {
    id: string;
    domain: string;
    vpa: string;
    classification: string;
    amountInr: number;
    jurisdiction: Exclude<JurisdictionUnit, 'All Tamil Nadu Units'>;
  }) => void;
}

export const ImportBatchModal: React.FC<ImportBatchModalProps> = ({ onClose, onImport }) => {
  const [id, setId] = useState('NCRP-2026-TN-084945');
  const [domain, setDomain] = useState('aadhaar-epass-tn.top');
  const [vpa, setVpa] = useState('tngov.kyc@ybl');
  const [classification, setClassification] = useState('Utility KYC Phishing');
  const [amount, setAmount] = useState('24500');
  const [jurisdiction, setJurisdiction] =
    useState<Exclude<JurisdictionUnit, 'All Tamil Nadu Units'>>('Chennai Cyber Cell');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onImport({
      id: id.trim() || 'NCRP-2026-TN-084945',
      domain: domain.trim() || 'aadhaar-epass-tn.top',
      vpa: vpa.trim() || 'tngov.kyc@ybl',
      classification,
      amountInr: Math.max(500, Number(amount) || 24500),
      jurisdiction,
    });
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl w-full max-w-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
          <h2 id="import-title" className="font-headline text-headline-sm text-light-on-surface">
            Ingest NCRP Complaint Record
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              NCRP Reference ID
            </span>
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-mono-sm"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              District Unit
            </span>
            <select
              value={jurisdiction}
              onChange={(e) =>
                setJurisdiction(e.target.value as Exclude<JurisdictionUnit, 'All Tamil Nadu Units'>)
              }
              className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-body text-body-sm"
            >
              <option value="Chennai Cyber Cell">Chennai Cyber Cell</option>
              <option value="Coimbatore City">Coimbatore City</option>
              <option value="Madurai Range">Madurai Range</option>
              <option value="Salem Range">Salem Range</option>
              <option value="Tiruchirappalli Unit">Tiruchirappalli Unit</option>
              <option value="Erode Unit">Erode Unit</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Reported Domain
            </span>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-mono-sm"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Extracted VPA
            </span>
            <input
              type="text"
              value={vpa}
              onChange={(e) => setVpa(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-mono-sm"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Classification
            </span>
            <select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-body text-body-sm"
            >
              <option>Utility KYC Phishing</option>
              <option>Fake Investment Portal</option>
              <option>Recruitment Fee Scam</option>
              <option>Predatory Loan APK</option>
              <option>UPI Collect Mule Gateway</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Disputed Amount (INR)
            </span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-mono-sm"
              required
            />
          </label>
        </div>

        <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
          >
            <Icon name="upload_file" className="text-[18px]" />
            <span>Run Automated Enrichment</span>
          </button>
        </div>
      </form>
    </div>
  );
};
