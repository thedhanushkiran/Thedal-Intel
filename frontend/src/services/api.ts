import {
  ApiComplaint,
  ApiIndicator,
  UploadSummary,
} from '../types/intelligence';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const body = await response.text();

  if (!response.ok) {
    let detail = body || response.statusText;
    try {
      const parsed: unknown = JSON.parse(body);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'detail' in parsed &&
        typeof parsed.detail === 'string'
      ) {
        detail = parsed.detail;
      }
    } catch {
      // Keep the response body as the error detail when it is not JSON.
    }
    throw new Error(`Request failed (${response.status}): ${detail}`);
  }

  return JSON.parse(body) as T;
}

export function listComplaints(): Promise<ApiComplaint[]> {
  return requestJson<ApiComplaint[]>('/api/v1/complaints');
}

export function listIndicators(complaintId?: number): Promise<ApiIndicator[]> {
  const query = complaintId === undefined ? '' : `?complaint_id=${complaintId}`;
  return requestJson<ApiIndicator[]>(`/api/v1/indicators${query}`);
}

export function uploadComplaints(file: File): Promise<UploadSummary> {
  const formData = new FormData();
  formData.append('file', file);
  return requestJson<UploadSummary>('/api/v1/complaints/upload', {
    method: 'POST',
    body: formData,
  });
}
