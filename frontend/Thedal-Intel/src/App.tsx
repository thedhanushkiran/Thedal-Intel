import React, { useState } from 'react';
import {
  INITIAL_ACTIVITY_FEED,
  INITIAL_COMPLAINTS,
  INITIAL_ISSUED_ACTIONS,
  INITIAL_NOTIFICATIONS,
} from './data/cyberData';
import {
  ActivityFeedItem,
  ComplaintInvestigation,
  DecisionType,
  EvidenceArtifact,
  IssuedActionRecord,
  JurisdictionUnit,
  NavSectionId,
  SystemNotification,
  TimeframeOption,
  VerificationStatus,
} from './types/intelligence';
import { ShellLayout } from './components/ShellLayout';
import { OverviewScreen } from './components/OverviewScreen';
import { ComplaintsQueueScreen, QueueFilterTab } from './components/ComplaintsQueueScreen';
import { InvestigationDetailsScreen } from './components/InvestigationDetailsScreen';
import {
  EvidenceViewerModal,
  ImportBatchModal,
  Sec91NoticeModal,
  TakedownModal,
} from './components/Modals';
import { SpecialistModules } from './components/SpecialistModules';

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSectionId>('overview');
  const [complaints, setComplaints] = useState<ComplaintInvestigation[]>(INITIAL_COMPLAINTS);
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('NCRP-2026-TN-084912');
  const [activeInvestigationId, setActiveInvestigationId] =
    useState<string>('NCRP-2026-TN-084912');

  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState<JurisdictionUnit>('All Tamil Nadu Units');
  const [timeframe, setTimeframe] = useState<TimeframeOption>('Last 24 Hours');

  const [queueInitialTab, setQueueInitialTab] = useState<QueueFilterTab>('all');
  const [queueInitialCategory, setQueueInitialCategory] = useState<string>('All Fraud Categories');

  const [activityFeed, setActivityFeed] = useState<ActivityFeedItem[]>(INITIAL_ACTIVITY_FEED);
  const [notifications, setNotifications] = useState<SystemNotification[]>(INITIAL_NOTIFICATIONS);
  const [issuedActions, setIssuedActions] =
    useState<IssuedActionRecord[]>(INITIAL_ISSUED_ACTIONS);

  // Modals & toast
  const [sec91ModalOpen, setSec91ModalOpen] = useState(false);
  const [takedownModalOpen, setTakedownModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [activeEvidence, setActiveEvidence] = useState<EvidenceArtifact | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const awaitingLive = complaints.filter(
    (c) => c.verificationStatus === 'Awaiting Verification'
  ).length;
  const verificationBadgeCount = 18 + (awaitingLive - 4);

  const activeInvestigation =
    complaints.find((c) => c.id === activeInvestigationId) || complaints[0];

  const handleInspectComplaint = (id: string) => {
    setSelectedComplaintId(id);
    setActiveInvestigationId(id);
    setActiveNav('investigation-details');
  };

  const handleOpenVerificationQueue = () => {
    setQueueInitialTab('awaiting');
    setQueueInitialCategory('All Fraud Categories');
    setActiveNav('ncrp-complaints');
  };

  const handleFilterByCategory = (category: string) => {
    setQueueInitialTab('all');
    setQueueInitialCategory(category);
    setActiveNav('ncrp-complaints');
  };

  const handleAssignAnalyst = (ids: string[], analyst: string) => {
    setComplaints((prev) =>
      prev.map((c) =>
        ids.includes(c.id)
          ? {
              ...c,
              assignedAnalyst: analyst,
              auditLog: [
                {
                  id: `AUD-${Date.now()}`,
                  timestamp: '03 Dec 2026, Just now',
                  actor: 'Insp. K. Thirunavukkarasu',
                  action: `Assigned case to ${analyst}`,
                },
                ...c.auditLog,
              ],
            }
          : c
      )
    );
    showToast(`Assigned ${ids.length} complaint(s) to ${analyst.split(' (')[0]}.`);
  };

  const handleRecordDecision = ({
    complaintId,
    decision,
    modifiedCategory,
    remarks,
    attachedEvidence,
  }: {
    complaintId: string;
    decision: DecisionType;
    modifiedCategory?: string;
    remarks: string;
    attachedEvidence: string;
  }) => {
    const statusMap: Record<DecisionType, VerificationStatus> = {
      accept: 'Blacklist Confirmed',
      reject: 'Classification Rejected',
      modify: 'Blacklist Confirmed',
      examine: 'Further Examination',
      benign: 'Verified Benign',
    };
    const nextStatus = statusMap[decision];

    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          classification: modifiedCategory || c.classification,
          verificationStatus: nextStatus,
          auditLog: [
            {
              id: `AUD-${Date.now()}`,
              timestamp: '03 Dec 2026, Just now',
              actor: 'Insp. K. Thirunavukkarasu',
              action: `Verification recorded: ${nextStatus} (Evidence: ${attachedEvidence})`,
              notes: remarks || undefined,
            },
            ...c.auditLog,
          ],
        };
      })
    );

    setActivityFeed((prev) => [
      {
        id: `ACT-${Date.now()}`,
        icon: decision === 'benign' ? 'check_circle' : 'verified_user',
        tone: 'success',
        message: `Insp. K. Thirunavukkarasu recorded "${nextStatus}" for ${complaintId}.`,
        timestamp: '03 Dec 2026, Just now',
        complaintId,
      },
      ...prev,
    ]);

    showToast(`Analyst decision recorded for ${complaintId}: ${nextStatus}`);
  };

  const handleIssueSec91 = (recipient: string, content: string) => {
    const c = activeInvestigation;
    const refNo = `TNCCW/CHN/SEC91/2026/${c.id.slice(-6)}`;
    const record: IssuedActionRecord = {
      id: `ACT-REC-${Date.now()}`,
      complaintId: c.id,
      type: 'Sec 91 Notice',
      recipient,
      target: c.vpa,
      issuedBy: 'Insp. K. Thirunavukkarasu (TNCCW-CHN-042)',
      issuedAt: '03 Dec 2026, Just now',
      referenceNo: refNo,
      content,
    };

    setIssuedActions((prev) => [record, ...prev]);
    setComplaints((prev) =>
      prev.map((item) =>
        item.id === c.id
          ? {
              ...item,
              verificationStatus: 'Notice Issued',
              auditLog: [
                {
                  id: `AUD-${Date.now()}`,
                  timestamp: '03 Dec 2026, Just now',
                  actor: 'Insp. K. Thirunavukkarasu',
                  action: `Issued Section 91 Notice (${refNo}) to ${recipient}`,
                },
                ...item.auditLog,
              ],
            }
          : item
      )
    );
    setSec91ModalOpen(false);
    showToast(`Section 91 Notice ${refNo} issued and logged.`);
  };

  const handleDispatchTakedown = (recipient: string, notes: string) => {
    const c = activeInvestigation;
    const refNo = `TNCCW/CHN/TKD/2026/${c.id.slice(-6)}`;
    const record: IssuedActionRecord = {
      id: `ACT-REC-${Date.now()}`,
      complaintId: c.id,
      type: 'Domain Takedown',
      recipient,
      target: c.primaryDomain,
      issuedBy: 'Insp. K. Thirunavukkarasu (TNCCW-CHN-042)',
      issuedAt: '03 Dec 2026, Just now',
      referenceNo: refNo,
      content: notes,
    };

    setIssuedActions((prev) => [record, ...prev]);
    setComplaints((prev) =>
      prev.map((item) =>
        item.id === c.id
          ? {
              ...item,
              verificationStatus: 'Takedown Requested',
              auditLog: [
                {
                  id: `AUD-${Date.now()}`,
                  timestamp: '03 Dec 2026, Just now',
                  actor: 'Insp. K. Thirunavukkarasu',
                  action: `Dispatched Domain Takedown Request (${refNo}) for ${c.primaryDomain}`,
                },
                ...item.auditLog,
              ],
            }
          : item
      )
    );
    setTakedownModalOpen(false);
    showToast(`Domain takedown request dispatched for ${c.primaryDomain}.`);
  };

  const handleImportComplaint = (payload: {
    id: string;
    domain: string;
    vpa: string;
    classification: string;
    amountInr: number;
    jurisdiction: Exclude<JurisdictionUnit, 'All Tamil Nadu Units'>;
  }) => {
    const newCase: ComplaintInvestigation = {
      ...INITIAL_COMPLAINTS[0],
      id: payload.id,
      unit: payload.jurisdiction,
      jurisdiction: payload.jurisdiction,
      reportedAt: '03 Dec 2026, Just now',
      reportedShort: `${payload.jurisdiction.split(' ')[0]} · Just now`,
      timeframeBucket: 'Last 24 Hours',
      primaryDomain: payload.domain,
      originalUrl: `https://${payload.domain}/verify`,
      finalRedirectUrl: `https://${payload.domain}/upi-collect`,
      vpa: payload.vpa,
      classification: payload.classification,
      amountInr: payload.amountInr,
      amountFormatted: `₹${payload.amountInr.toLocaleString('en-IN')}`,
      riskScore: 85,
      aiConfidence: 91,
      verificationStatus: 'Awaiting Verification',
      assignedAnalyst: 'Unassigned',
      screenshotUrl: '',
      capturedPageTitle: `Captured Portal — ${payload.domain}`,
      auditLog: [
        {
          id: `AUD-${Date.now()}`,
          timestamp: '03 Dec 2026, Just now',
          actor: 'Batch Ingestion Pipeline',
          action: 'Ingested and enriched via automated risk engine',
        },
      ],
    };

    setComplaints((prev) => [newCase, ...prev]);
    setSelectedComplaintId(newCase.id);
    setImportModalOpen(false);
    showToast(`Ingested ${newCase.id} and queued for verification.`);
  };

  const handleExportDailyBrief = () => {
    const lines = [
      'TAMIL NADU CYBER CRIME WING — DAILY INTELLIGENCE BRIEF',
      `Generated: 03 Dec 2026 | Scope: ${jurisdiction} | Window: ${timeframe}`,
      `Total Complaints: 14,892 | High-Risk: 142 | Awaiting Verification: ${verificationBadgeCount}`,
      '',
      'PRIORITY INVESTIGATIONS:',
      ...complaints.slice(0, 6).map(
        (c) =>
          `- ${c.id} | ${c.primaryDomain} | ${c.classification} | Risk ${c.riskScore}/100 | ${c.verificationStatus} | ${c.amountFormatted}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TNCCW_Daily_Intelligence_Brief_2026-12-03.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported TNCCW_Daily_Intelligence_Brief_2026-12-03.txt');
  };

  return (
    <ShellLayout
      activeNav={activeNav}
      onNavigate={(nav) => {
        if (nav === 'ncrp-complaints') {
          setQueueInitialTab('all');
          setQueueInitialCategory('All Fraud Categories');
        }
        setActiveNav(nav);
      }}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      jurisdiction={jurisdiction}
      onJurisdictionChange={setJurisdiction}
      timeframe={timeframe}
      onTimeframeChange={setTimeframe}
      showTopFilters={activeNav === 'overview' || activeNav === 'ncrp-complaints'}
      verificationCount={verificationBadgeCount}
      notifications={notifications}
      onMarkAllRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
      onNotificationInspect={(cid, nid) => {
        setNotifications((prev) =>
          prev.map((n) => (n.id === nid ? { ...n, read: true } : n))
        );
        handleInspectComplaint(cid);
      }}
    >
      {activeNav === 'overview' && (
        <OverviewScreen
          complaints={complaints}
          activityFeed={activityFeed}
          searchQuery={searchQuery}
          jurisdiction={jurisdiction}
          timeframe={timeframe}
          onInspectComplaint={handleInspectComplaint}
          onOpenVerificationQueue={handleOpenVerificationQueue}
          onExportDailyBrief={handleExportDailyBrief}
          onFilterByCategory={handleFilterByCategory}
        />
      )}

      {activeNav === 'ncrp-complaints' && (
        <ComplaintsQueueScreen
          complaints={complaints}
          searchQuery={searchQuery}
          jurisdiction={jurisdiction}
          timeframe={timeframe}
          selectedId={selectedComplaintId}
          onSelectComplaint={setSelectedComplaintId}
          onOpenDossier={handleInspectComplaint}
          onAssignAnalyst={handleAssignAnalyst}
          onOpenImportModal={() => setImportModalOpen(true)}
          initialTab={queueInitialTab}
          initialCategory={queueInitialCategory}
        />
      )}

      {activeNav === 'investigation-details' && activeInvestigation && (
        <InvestigationDetailsScreen
          complaint={activeInvestigation}
          onBackToQueue={() => setActiveNav('ncrp-complaints')}
          onDraftSec91={() => setSec91ModalOpen(true)}
          onRequestTakedown={() => setTakedownModalOpen(true)}
          onViewEvidence={(evd) => setActiveEvidence(evd)}
          onRecordDecision={handleRecordDecision}
        />
      )}

      {activeNav !== 'overview' &&
        activeNav !== 'ncrp-complaints' &&
        activeNav !== 'investigation-details' && (
          <SpecialistModules
            section={activeNav}
            complaints={complaints}
            searchQuery={searchQuery}
            notifications={notifications}
            issuedActions={issuedActions}
            onInspectComplaint={handleInspectComplaint}
            onMarkNotificationRead={(id) =>
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n))
              )
            }
          />
        )}

      {/* Modals */}
      {sec91ModalOpen && activeInvestigation && (
        <Sec91NoticeModal
          complaint={activeInvestigation}
          onClose={() => setSec91ModalOpen(false)}
          onIssueNotice={handleIssueSec91}
        />
      )}
      {takedownModalOpen && activeInvestigation && (
        <TakedownModal
          complaint={activeInvestigation}
          onClose={() => setTakedownModalOpen(false)}
          onSubmitTakedown={handleDispatchTakedown}
        />
      )}
      {activeEvidence && (
        <EvidenceViewerModal
          artifact={activeEvidence}
          onClose={() => setActiveEvidence(null)}
        />
      )}
      {importModalOpen && (
        <ImportBatchModal
          onClose={() => setImportModalOpen(false)}
          onImport={handleImportComplaint}
        />
      )}

      {/* Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-navy-surface text-on-navy-surface border border-navy-border rounded-md px-gutter-md py-gutter-sm shadow-lg font-body text-body-sm"
        >
          {toastMessage}
        </div>
      )}
    </ShellLayout>
  );
}
