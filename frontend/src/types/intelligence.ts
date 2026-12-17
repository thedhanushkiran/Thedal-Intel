export type NavSectionId =
  | 'overview'
  | 'ncrp-complaints'
  | 'investigation-details'
  | 'indicator-explorer'
  | 'domain-intelligence'
  | 'website-analysis'
  | 'payment-intelligence'
  | 'risk-assessment'
  | 'infrastructure-correlation'
  | 'evidence-vault'
  | 'human-verification'
  | 'monitoring-alerts'
  | 'reports-notices'
  | 'settings';

export type VerificationStatus =
  | 'Not recorded'
  | 'Awaiting Verification'
  | 'Blacklist Confirmed'
  | 'Further Examination'
  | 'Notice Issued'
  | 'Verified Benign'
  | 'Classification Rejected'
  | 'Takedown Requested';

export type DecisionType = 'accept' | 'reject' | 'modify' | 'examine' | 'benign';

export type JurisdictionUnit =
  | 'All Tamil Nadu Units'
  | 'Chennai Cyber Cell'
  | 'Coimbatore City'
  | 'Madurai Range'
  | 'Salem Range'
  | 'Tiruchirappalli Unit'
  | 'Erode Unit'
  | 'Unassigned';

export type TimeframeOption = 'Last 24 Hours' | 'Last 7 Days' | 'Last 30 Days' | 'All Time';

export interface BlacklistHit {
  source: string;
  status: string;
  matched: boolean;
}

export interface RedFlagItem {
  severity: 'error' | 'warning';
  text: string;
}

export interface EvidenceArtifact {
  id: string;
  title: string;
  type: 'DOM & Screenshot' | 'HTTP Redirect HAR' | 'UPI Intent Payload' | 'APK Static Manifest';
  sha256: string;
  capturedAt: string;
  size: string;
  previewContent: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  notes?: string;
}

export interface ComplaintInvestigation {
  id: string;
  unit: string;
  jurisdiction: Exclude<JurisdictionUnit, 'All Tamil Nadu Units'>;
  reportedAt: string;
  reportedShort: string;
  timeframeBucket: TimeframeOption;
  primaryDomain: string;
  originalUrl: string;
  finalRedirectUrl: string;
  resolvedIp: string;
  originCountry: string;
  asn: string;
  vpa: string;
  classification: string;
  amountInr: number;
  amountFormatted: string;
  riskScore: number;
  aiConfidence: number;
  websiteRisk: number;
  websiteFlagsCount: number;
  paymentRisk: number;
  paymentFlagsCount: number;
  verificationStatus: VerificationStatus;
  assignedAnalyst: string;
  blacklistHitsSummary: string;
  screenshotUrl: string;
  screenshotAlt: string;
  captureTimestamp: string;
  capturedPageTitle: string;
  httpStatus: string;
  evidenceSha256: string;
  whois: {
    registrar: string;
    registeredOn: string;
    ageLabel: string;
    expiresOn: string;
    registrant: string;
    priorNcrpReports: number;
  };
  dns: {
    hostingProvider: string;
    asnCountry: string;
    nameservers: string;
    sslCertificate: string;
    mxSpfRecord: string;
  };
  blacklistChecks: BlacklistHit[];
  paymentMethods: string[];
  paymentRedFlags: RedFlagItem[];
  websiteRedFlags: RedFlagItem[];
  aiExplanation: string;
  evidenceRefs: EvidenceArtifact[];
  auditLog: AuditEntry[];
  backendRecord?: {
    id: number;
    referenceId: string | null;
    sourceFilename: string;
    sourceRowNumber: number;
    crimeAdditionalInformation: string | null;
    suspectDetails: string | null;
    indicators: {
      id: number;
      kind: string;
      value: string;
      normalizedValue: string;
      sourceField: string;
      sourceRowNumber: number;
      context: string | null;
      confidence: string;
    }[];
  };
}

export interface ApiComplaint {
  id: number;
  reference_id: string | null;
  source_filename: string;
  source_row_number: number;
  crime_additional_information: string | null;
  suspect_details: string | null;
  created_at: string;
}

export interface ApiIndicator {
  id: number;
  complaint_id: number;
  kind: string;
  value: string;
  normalized_value: string;
  source_field: string;
  source_row_number: number;
  context: string | null;
  extraction_method: string;
  confidence: string;
  created_at: string;
}

export interface CorrelatedComplaint {
  id: number;
  reference_id: string | null;
}

export interface ApiRiskFactor {
  factor: string;
  label: string;
  weight: number;
  evidence: string;
}

export interface ApiRiskAssessment {
  domain: string;
  risk_level: string;
  score: number;
  factors: ApiRiskFactor[];
  confidence: string;
  assessed_at: string;
  disclaimer: string;
}

export interface ApiIntelligenceResult {
  risk_assessment: ApiRiskAssessment | null;
}

export interface UploadSummary {
  filename: string;
  imported_rows: number;
  rejected_rows: number;
  extracted_indicators: number;
  complaints: ApiComplaint[];
}

export interface ActivityFeedItem {
  id: string;
  icon: string;
  tone: 'error' | 'warning' | 'success' | 'info';
  message: string;
  timestamp: string;
  complaintId?: string;
}

export interface SystemNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  severity: 'error' | 'warning' | 'info';
  read: boolean;
  complaintId?: string;
}

export interface IssuedActionRecord {
  id: string;
  complaintId: string;
  type: 'Sec 91 Notice' | 'Domain Takedown' | 'Daily Brief Export';
  recipient: string;
  target: string;
  issuedBy: string;
  issuedAt: string;
  referenceNo: string;
  content: string;
}
