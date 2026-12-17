import {
  ApiComplaint,
  ApiIntelligenceResult,
  ApiIndicator,
  CorrelatedComplaint,
  UploadSummary,
} from '../types/intelligence';

export interface SessionUser {
  id: number;
  full_name: string;
  email: string;
  role: 'admin' | 'analyst' | 'intern';
  created_at: string;
}

export interface CreateUserPayload {
  full_name: string;
  email: string;
  password: string;
  role: 'admin' | 'analyst' | 'intern';
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const body = await response.text();

  if (response.status === 401 && !path.endsWith('/auth/login')) {
    window.dispatchEvent(new Event('thedal:session-expired'));
  }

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
    throw new ApiError(`Request failed (${response.status}): ${detail}`, response.status);
  }

  return (body ? JSON.parse(body) : undefined) as T;
}

export function getCurrentUser(): Promise<SessionUser> {
  return requestJson<SessionUser>('/api/v1/auth/me');
}

export function login(email: string, password: string): Promise<SessionUser> {
  return requestJson<SessionUser>('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export function logout(): Promise<void> {
  return requestJson<void>('/api/v1/auth/logout', { method: 'POST' });
}

export function listUsers(): Promise<SessionUser[]> {
  return requestJson<SessionUser[]>('/api/v1/auth/users');
}

export function createUser(payload: CreateUserPayload): Promise<SessionUser> {
  return requestJson<SessionUser>('/api/v1/auth/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function listComplaints(): Promise<ApiComplaint[]> {
  return requestJson<ApiComplaint[]>('/api/v1/complaints');
}

export function listIndicators(complaintId?: number): Promise<ApiIndicator[]> {
  const query = complaintId === undefined ? '' : `?complaint_id=${complaintId}`;
  return requestJson<ApiIndicator[]>(`/api/v1/indicators${query}`);
}

export function getCorrelatedComplaints(
  indicatorId: number
): Promise<CorrelatedComplaint[]> {
  return requestJson<CorrelatedComplaint[]>(
    `/api/v1/indicators/${indicatorId}/correlated`
  );
}

export function getDomainIntelligence(domain: string): Promise<ApiIntelligenceResult> {
  return requestJson<ApiIntelligenceResult>(
    `/api/v1/intelligence/${encodeURIComponent(domain)}`
  );
}

export async function downloadComplaintExport(complaintId: number): Promise<void> {
  const path = `/api/v1/complaints/${complaintId}/export`;
  const response = await fetch(path);
  if (response.status === 401) {
    window.dispatchEvent(new Event('thedal:session-expired'));
  }

  if (!response.ok) {
    const body = await response.text();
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
    throw new ApiError(`Request failed (${response.status}): ${detail}`, response.status);
  }

  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `complaint-${complaintId}-annexure.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

export function uploadComplaints(file: File): Promise<UploadSummary> {
  const formData = new FormData();
  formData.append('file', file);
  return requestJson<UploadSummary>('/api/v1/complaints/upload', {
    method: 'POST',
    body: formData,
  });
}
