import React, { useEffect, useRef, useState } from 'react';
import {
  ANALYST_ROSTER,
  FRAUD_CATEGORIES,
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
  UploadSummary,
  VerificationStatus,
} from './types/intelligence';
import {
  ApiError,
  downloadComplaintExport,
  getCurrentUser,
  listComplaints,
  listIndicators,
  logout,
  SessionUser,
  uploadComplaints,
} from './services/api';
import { mapApiComplaint } from './services/complaintMapper';
import { ShellLayout } from './components/ShellLayout';
import { LoginScreen } from './components/LoginScreen';
import { AccountManagementScreen } from './components/AccountManagementScreen';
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

async function loadBackendComplaints(): Promise<ComplaintInvestigation[]> {
  const [complaints, indicators] = await Promise.all([listComplaints(), listIndicators()]);
  const referenceCounts = new Map<string, number>();
  for (const complaint of complaints) {
    if (complaint.reference_id) {
      referenceCounts.set(
        complaint.reference_id,
        (referenceCounts.get(complaint.reference_id) ?? 0) + 1
      );
    }
  }

  return complaints.map((complaint) => {
    const referenceCount = complaint.reference_id
      ? referenceCounts.get(complaint.reference_id) ?? 0
      : 0;
    const displayId =
      complaint.reference_id && referenceCount > 1
        ? `${complaint.reference_id} · ${complaint.id}`
        : complaint.reference_id || `Complaint ${complaint.id}`;
    return mapApiComplaint(
      complaint,
      indicators.filter((indicator) => indicator.complaint_id === complaint.id),
      displayId
    );
  });
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

const prototypeNoticeBySection: Partial<Record<NavSectionId, string>> = {
  overview:
    'Prototype — not yet persisted: analyst activity, risk scoring, verification actions, alerts, and daily brief exports are not saved. Complaint and indicator rows are API-backed in live mode.',
  'ncrp-complaints':
    'Prototype — not yet persisted: analyst assignments and verification filters are local-only. Complaint records and extracted indicators are backend-backed in live mode.',
  'investigation-details':
    'Prototype — not yet persisted: verification decisions, evidence capture, notices, and takedown actions are not saved. Passive risk results are on-demand only; complaint records and extracted indicators are backend-backed in live mode.',
  'domain-intelligence':
    'Prototype — not yet persisted: this dashboard is not connected to the live intelligence API.',
  'website-analysis':
    'Prototype — not yet persisted: website captures and analysis are not connected to the live intelligence API.',
  'payment-intelligence':
    'Prototype — not yet persisted: payment risk and mule-account results are not connected to live analysis.',
  'risk-assessment':
    'Prototype — not yet persisted: risk scores are not returned by the current complaint API.',
  'infrastructure-correlation':
    'Prototype — not yet persisted: infrastructure correlation is not connected to live analysis.',
  'evidence-vault':
    'Prototype — not yet persisted: evidence capture and archival are not connected to this dashboard.',
  'human-verification':
    'Prototype — not yet persisted: verification decisions are not saved by the current API.',
  'monitoring-alerts':
    'Prototype — not yet persisted: monitoring feeds, alerts, and acknowledgements are not saved by the backend.',
  'reports-notices':
    'Prototype — not yet persisted: notice and takedown actions are not dispatched or saved by the backend.',
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<'loading' | 'signed-out' | 'signed-in'>('loading');
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavSectionId>('overview');
  const [complaints, setComplaints] = useState<ComplaintInvestigation[]>([]);
  const [backendMessage, setBackendMessage] = useState('Connecting to the complaint API…');
  const [demoMode, setDemoMode] = useState(false);
  const loadVersion = useRef(0);
  const [selectedComplaintId, setSelectedComplaintId] = useState('');
  const [activeInvestigationId, setActiveInvestigationId] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState<JurisdictionUnit>('All Tamil Nadu Units');
  const [timeframe, setTimeframe] = useState<TimeframeOption>('Last 24 Hours');

  const [queueInitialTab, setQueueInitialTab] = useState<QueueFilterTab>('all');
  const [queueInitialCategory, setQueueInitialCategory] = useState<string>('All Fraud Categories');

  const [activityFeed, setActivityFeed] = useState<ActivityFeedItem[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [issuedActions, setIssuedActions] = useState<IssuedActionRecord[]>([]);

  // Modals & toast
  const [sec91ModalOpen, setSec91ModalOpen] = useState(false);
  const [takedownModalOpen, setTakedownModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [activeEvidence, setActiveEvidence] = useState<EvidenceArtifact | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const applyBackendRecords = (records: ComplaintInvestigation[]) => {
    setDemoMode(false);
    setComplaints(records);
    setSelectedComplaintId(records[0]?.id ?? '');
    setActiveInvestigationId(records[0]?.id ?? '');
    setTimeframe('All Time');
    setActivityFeed([]);
    setNotifications([]);
    setIssuedActions([]);
    setBackendMessage(
      records.length > 0
        ? `Connected; showing ${records.length} saved complaint(s). Analyst decisions, assignments, risk, and enforcement workflows are prototype-only.`
        : 'Connected; no saved complaints yet. Import a complaint batch or explicitly load demo data.'
    );
  };

  const clearAuthenticatedState = () => {
    loadVersion.current += 1;
    setCurrentUser(null);
    setAuthError(null);
    setAuthStatus('signed-out');
    setActiveNav('overview');
    setDemoMode(false);
    setComplaints([]);
    setSelectedComplaintId('');
    setActiveInvestigationId('');
    setActivityFeed([]);
    setNotifications([]);
    setIssuedActions([]);
    setBackendMessage('Signed out.');
  };

  useEffect(() => {
    window.addEventListener('thedal:session-expired', clearAuthenticatedState);
    return () => window.removeEventListener('thedal:session-expired', clearAuthenticatedState);
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => {
        if (!active) return;
        setCurrentUser(user);
        setAuthStatus('signed-in');
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (!(error instanceof ApiError && error.status === 401)) {
          setAuthError(getErrorMessage(error));
        }
        setAuthStatus('signed-out');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authStatus !== 'signed-in') return;
    let active = true;
    const version = loadVersion.current;
    loadBackendComplaints()
      .then((records) => {
        if (!active || version !== loadVersion.current) return;
        applyBackendRecords(records);
      })
      .catch((error: unknown) => {
        if (active && version === loadVersion.current) {
          setDemoMode(false);
          setComplaints([]);
          setSelectedComplaintId('');
          setActiveInvestigationId('');
          setActivityFeed([]);
          setNotifications([]);
          setIssuedActions([]);
          setBackendMessage(
            `Unable to load saved complaints. Demo data is available only when selected. ${getErrorMessage(error)}`
          );
        }
      });

    return () => {
      active = false;
    };
  }, [authStatus]);

  const handleLoadDemoData = () => {
    loadVersion.current += 1;
    setDemoMode(true);
    setComplaints(INITIAL_COMPLAINTS);
    setSelectedComplaintId(INITIAL_COMPLAINTS[0]?.id ?? '');
    setActiveInvestigationId(INITIAL_COMPLAINTS[0]?.id ?? '');
    setActivityFeed(INITIAL_ACTIVITY_FEED);
    setNotifications(INITIAL_NOTIFICATIONS);
    setIssuedActions(INITIAL_ISSUED_ACTIONS);
    setBackendMessage(
      'Demo mode: fictional sample records are displayed and are not stored in the backend.'
    );
  };

  const handleReturnToBackendData = async () => {
    const version = ++loadVersion.current;
    setDemoMode(false);
    setBackendMessage('Loading saved complaints and indicators…');
    try {
      const records = await loadBackendComplaints();
      if (version === loadVersion.current) applyBackendRecords(records);
    } catch (error) {
      if (version !== loadVersion.current) return;
      setComplaints([]);
      setSelectedComplaintId('');
      setActiveInvestigationId('');
      setActivityFeed([]);
      setNotifications([]);
      setIssuedActions([]);
      setBackendMessage(`Unable to load saved complaints: ${getErrorMessage(error)}`);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const awaitingLive = complaints.filter(
    (c) => c.verificationStatus === 'Awaiting Verification'
  ).length;
  const verificationBadgeCount = awaitingLive;

  const activeInvestigation =
    complaints.find((c) => c.id === activeInvestigationId) || complaints[0];

  const handleInspectComplaint = (id: string) => {
    setSelectedComplaintId(id);
    setActiveInvestigationId(id);
    setActiveNav('investigation-details');
  };

  const handleOpenCorrelatedComplaint = (complaintId: number) => {
    const related = complaints.find(
      (complaint) => complaint.backendRecord?.id === complaintId
    );
    if (!related) {
      showToast(`Complaint ${complaintId} is not in the currently loaded case list.`);
      return;
    }
    handleInspectComplaint(related.id);
  };

  const handleExportComplaint = async (complaintId: number) => {
    try {
      await downloadComplaintExport(complaintId);
      showToast('Complaint annexure downloaded.');
    } catch (error) {
      showToast(`Complaint export failed: ${getErrorMessage(error)}`);
    }
  };

  const handleOpenVerificationQueue = () => {
    setQueueInitialTab(demoMode ? 'awaiting' : 'all');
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

  const handleImportBatch = async (file: File): Promise<UploadSummary> => {
    const summary = await uploadComplaints(file);
    loadVersion.current += 1;
    setDemoMode(false);
    setImportModalOpen(false);

    try {
      const records = await loadBackendComplaints();
      applyBackendRecords(records);
    } catch (error) {
      const importedRecords = summary.complaints.map((complaint) =>
        mapApiComplaint(complaint, [])
      );
      if (importedRecords.length > 0) {
        setComplaints(importedRecords);
        setSelectedComplaintId(importedRecords[0].id);
        setActiveInvestigationId(importedRecords[0].id);
      }
      setActivityFeed([]);
      setNotifications([]);
      setIssuedActions([]);
      setBackendMessage(
        `Upload succeeded, but refreshing saved complaints failed: ${getErrorMessage(error)}`
      );
    }

    showToast(
      `Imported ${summary.imported_rows} row(s); rejected ${summary.rejected_rows}; extracted ${summary.extracted_indicators} indicator(s).`
    );
    return summary;
  };

  const handleExportDailyBrief = () => {
    const generatedAt = new Date();
    const highRiskCount = complaints.filter((complaint) => complaint.riskScore >= 75).length;
    const highRiskSummary = complaints.some((complaint) => complaint.backendRecord)
      ? 'Not assessed'
      : highRiskCount;
    const lines = [
      'TAMIL NADU CYBER CRIME WING — DAILY INTELLIGENCE BRIEF',
      `Generated: ${generatedAt.toLocaleString()} | Scope: ${jurisdiction} | Window: ${timeframe}`,
      `Total Complaints: ${complaints.length} | High-Risk: ${highRiskSummary} | Awaiting Verification: ${verificationBadgeCount}`,
      '',
      'PRIORITY INVESTIGATIONS:',
      ...complaints.slice(0, 6).map(
        (c) =>
          `- ${c.id} | ${c.primaryDomain} | ${c.classification} | ${
            c.backendRecord ? 'Risk not assessed' : `Risk ${c.riskScore}/100`
          } | ${c.verificationStatus} | ${c.amountFormatted}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TNCCW_Daily_Intelligence_Brief_${generatedAt.toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported TNCCW_Daily_Intelligence_Brief_${generatedAt.toISOString().slice(0, 10)}.txt`);
  };

  const handleLogout = async () => {
    try {
      await logout();
      clearAuthenticatedState();
    } catch (error) {
      showToast(`Sign out failed: ${getErrorMessage(error)}`);
    }
  };

  if (authStatus === 'loading') {
    return (
      <main className="min-h-screen flex items-center justify-center bg-light-surface font-body text-body-md text-light-on-surface-variant">
        Checking your session…
      </main>
    );
  }

  if (authStatus === 'signed-out' || !currentUser) {
    return (
      <LoginScreen
        initialError={authError}
        onLogin={(user) => {
          setCurrentUser(user);
          setAuthError(null);
          setAuthStatus('signed-in');
        }}
      />
    );
  }

  return (
    <ShellLayout
      currentUser={currentUser}
      onLogout={handleLogout}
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
      <div
        role="status"
        aria-live="polite"
        className="mx-gutter-md mt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant"
      >
        <span>{backendMessage}</span>
        {demoMode ? (
          <button
            type="button"
            onClick={() => void handleReturnToBackendData()}
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            Return to saved data
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLoadDemoData}
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            Load demo seed data
          </button>
        )}
      </div>
      {prototypeNoticeBySection[activeNav] && (
        <div
          role="note"
          className="mx-gutter-md rounded border border-warning bg-warning-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-warning-container"
        >
          {prototypeNoticeBySection[activeNav]}
          {demoMode && ' Demo records are fictional seed data and are not saved to the backend.'}
        </div>
      )}
      {activeNav === 'overview' && (
        <OverviewScreen
          complaints={complaints}
          activityFeed={activityFeed}
          searchQuery={searchQuery}
          jurisdiction={jurisdiction}
          timeframe={timeframe}
          isDemoData={demoMode}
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
          isDemoData={demoMode}
          analystOptions={demoMode ? ANALYST_ROSTER : undefined}
          initialTab={queueInitialTab}
          initialCategory={queueInitialCategory}
        />
      )}

      {activeNav === 'investigation-details' && activeInvestigation && (
        <InvestigationDetailsScreen
          key={activeInvestigation.backendRecord?.id ?? activeInvestigation.id}
          complaint={activeInvestigation}
          onBackToQueue={() => setActiveNav('ncrp-complaints')}
          onDraftSec91={() => setSec91ModalOpen(true)}
          onRequestTakedown={() => setTakedownModalOpen(true)}
          onViewEvidence={(evd) => setActiveEvidence(evd)}
          onRecordDecision={handleRecordDecision}
          onOpenCorrelatedComplaint={handleOpenCorrelatedComplaint}
          onExportComplaint={handleExportComplaint}
          fraudCategories={FRAUD_CATEGORIES.filter((category) => category !== 'All Fraud Categories')}
        />
      )}

      {activeNav === 'settings' && (
        <AccountManagementScreen currentUser={currentUser} />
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
          onImport={handleImportBatch}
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
