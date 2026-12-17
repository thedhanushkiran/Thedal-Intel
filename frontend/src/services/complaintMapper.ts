import {
  ApiComplaint,
  ApiIndicator,
  ComplaintInvestigation,
  TimeframeOption,
} from '../types/intelligence';

function formatReportedAt(value: string): { label: string; timeframe: TimeframeOption } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { label: 'Unknown', timeframe: 'Last 30 Days' };
  }

  const age = Math.max(0, Date.now() - date.getTime());
  const timeframe =
    age <= 24 * 60 * 60 * 1000
      ? 'Last 24 Hours'
      : age <= 7 * 24 * 60 * 60 * 1000
      ? 'Last 7 Days'
      : age <= 30 * 24 * 60 * 60 * 1000
      ? 'Last 30 Days'
      : 'All Time';

  return { label: date.toLocaleString(), timeframe };
}

export function mapApiComplaint(
  complaint: ApiComplaint,
  indicators: ApiIndicator[],
  displayId = complaint.reference_id || `Complaint ${complaint.id}`
): ComplaintInvestigation {
  const urlIndicator = indicators.find((indicator) => indicator.kind === 'url');
  const domainIndicator = indicators.find((indicator) => indicator.kind === 'domain');
  const paymentIndicators = indicators.filter((indicator) => indicator.kind === 'upi');

  let domain = domainIndicator?.normalized_value ?? 'Not identified';
  if (urlIndicator) {
    try {
      domain = new URL(urlIndicator.value).hostname;
    } catch {
      domain = domainIndicator?.normalized_value ?? 'Not identified';
    }
  }

  const reportedAt = formatReportedAt(complaint.created_at);
  const indicatorSummary = indicators.map((indicator) => ({
    id: indicator.id,
    kind: indicator.kind,
    value: indicator.value,
    normalizedValue: indicator.normalized_value,
    sourceField: indicator.source_field,
    sourceRowNumber: indicator.source_row_number,
    context: indicator.context,
    confidence: indicator.confidence,
  }));

  return {
    id: displayId,
    unit: 'Unassigned',
    jurisdiction: 'Unassigned',
    reportedAt: reportedAt.label,
    reportedShort: reportedAt.label,
    timeframeBucket: reportedAt.timeframe,
    primaryDomain: domain,
    originalUrl: urlIndicator?.value ?? domain,
    finalRedirectUrl: 'Not assessed',
    resolvedIp: 'Not assessed',
    originCountry: 'Not assessed',
    asn: 'Not assessed',
    vpa: paymentIndicators[0]?.value ?? 'Not identified',
    classification: 'Unclassified',
    amountInr: 0,
    amountFormatted: 'Not provided',
    riskScore: 0,
    aiConfidence: 0,
    websiteRisk: 0,
    websiteFlagsCount: 0,
    paymentRisk: 0,
    paymentFlagsCount: 0,
    verificationStatus: 'Not recorded',
    assignedAnalyst: 'Unassigned',
    blacklistHitsSummary: 'Not checked',
    screenshotUrl: '',
    screenshotAlt: 'No website capture is available',
    captureTimestamp: 'Not captured',
    capturedPageTitle: 'Not captured',
    httpStatus: 'Not captured',
    evidenceSha256: 'Not captured',
    whois: {
      registrar: 'Not assessed',
      registeredOn: 'Not assessed',
      ageLabel: 'Not assessed',
      expiresOn: 'Not assessed',
      registrant: 'Not assessed',
      priorNcrpReports: 0,
    },
    dns: {
      hostingProvider: 'Not assessed',
      asnCountry: 'Not assessed',
      nameservers: 'Not assessed',
      sslCertificate: 'Not assessed',
      mxSpfRecord: 'Not assessed',
    },
    blacklistChecks: [],
    paymentMethods: paymentIndicators.map((indicator) => indicator.value),
    paymentRedFlags: [],
    websiteRedFlags: [],
    aiExplanation:
      'No AI-generated analysis is available. On-demand passive risk assessment is deterministic and shows its supporting factors below.',
    evidenceRefs: [],
    auditLog: [
      {
        id: `AUD-${complaint.id}`,
        timestamp: reportedAt.label,
        actor: 'Complaint ingestion API',
        action: `Imported from ${complaint.source_filename}, row ${complaint.source_row_number}`,
      },
    ],
    backendRecord: {
      id: complaint.id,
      referenceId: complaint.reference_id,
      sourceFilename: complaint.source_filename,
      sourceRowNumber: complaint.source_row_number,
      crimeAdditionalInformation: complaint.crime_additional_information,
      suspectDetails: complaint.suspect_details,
      indicators: indicatorSummary,
    },
  };
}
