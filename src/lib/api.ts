import type { AppDataState, AuthUser, PaketJenis, PaymentStatus } from '../types';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError((data as { error?: string }).error || 'Permintaan gagal.', res.status);
  }
  return data as T;
}

export interface AuthStatusResponse {
  needsAdminSetup: boolean;
  adminManagedByEnv: boolean;
}

export interface AuthSuccessResponse {
  token: string;
  user: AuthUser;
}

export const api = {
  getAuthStatus(): Promise<AuthStatusResponse> {
    return request('/api/auth/status');
  },
  setupAdmin(passcode: string): Promise<AuthSuccessResponse> {
    return request('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  login(username: string, password: string): Promise<AuthSuccessResponse> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  changeAdminPin(newPin: string): Promise<{ ok: boolean }> {
    return request('/api/auth/change-admin-pin', {
      method: 'POST',
      body: JSON.stringify({ newPin }),
    });
  },
  getStateVersion(): Promise<{ version: number }> {
    return request('/api/state/version');
  },
  getState(): Promise<AppDataState> {
    return request('/api/state');
  },
  createPaket(payload: { n: string; jenis: PaketJenis; iuran: number; tenor: number }): Promise<AppDataState> {
    return request('/api/paket', { method: 'POST', body: JSON.stringify(payload) });
  },
  updatePaket(id: string, payload: { n: string; iuran: number; tenor: number }): Promise<AppDataState> {
    return request(`/api/paket/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  deletePaket(id: string): Promise<AppDataState> {
    return request(`/api/paket/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  setHargaBagi(id: string, v: number): Promise<AppDataState> {
    return request(`/api/paket/${encodeURIComponent(id)}/harga-bagi`, {
      method: 'POST',
      body: JSON.stringify({ v }),
    });
  },
  setUangManual(id: string, u: number | null): Promise<AppDataState> {
    return request(`/api/paket/${encodeURIComponent(id)}/uang-manual`, {
      method: 'POST',
      body: JSON.stringify(u === null ? { reset: true } : { u }),
    });
  },
  addPaketItem(paketId: string, b: string, q: number): Promise<AppDataState> {
    return request(`/api/paket/${encodeURIComponent(paketId)}/items`, {
      method: 'POST',
      body: JSON.stringify({ b, q }),
    });
  },
  removePaketItem(paketId: string, barangId: string): Promise<AppDataState> {
    return request(`/api/paket/${encodeURIComponent(paketId)}/items/${encodeURIComponent(barangId)}`, {
      method: 'DELETE',
    });
  },
  createBarang(payload: { n: string; hp: number; hs: number }): Promise<AppDataState> {
    return request('/api/barang', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateBarangHargaBelanja(id: string, hs: number): Promise<AppDataState> {
    return request(`/api/barang/${encodeURIComponent(id)}/harga-belanja`, {
      method: 'PUT',
      body: JSON.stringify({ hs }),
    });
  },
  deleteBarang(id: string): Promise<AppDataState> {
    return request(`/api/barang/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  createReseller(payload: { n: string; hp: string; un: string; pin: string; pct: number }): Promise<AppDataState> {
    return request('/api/reseller', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateReseller(
    id: string,
    payload: { n: string; hp: string; un: string; pct: number; pin?: string }
  ): Promise<AppDataState> {
    return request(`/api/reseller/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  updateResellerPct(id: string, pct: number): Promise<AppDataState> {
    return request(`/api/reseller/${encodeURIComponent(id)}/pct`, {
      method: 'PUT',
      body: JSON.stringify({ pct }),
    });
  },
  deleteReseller(id: string): Promise<AppDataState> {
    return request(`/api/reseller/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  createBank(n: string): Promise<AppDataState> {
    return request('/api/bank', { method: 'POST', body: JSON.stringify({ n }) });
  },
  deleteBank(id: string): Promise<AppDataState> {
    return request(`/api/bank/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  createMember(payload: {
    n: string;
    hp: string;
    al: string;
    pk: string;
    t0: string;
    r?: string;
    cat?: string;
  }): Promise<AppDataState> {
    return request('/api/member', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateMember(id: string, payload: { n: string; hp: string; al: string }): Promise<AppDataState> {
    return request(`/api/member/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  approveMember(id: string): Promise<AppDataState> {
    return request(`/api/member/${encodeURIComponent(id)}/approve`, { method: 'POST' });
  },
  distributeMember(id: string): Promise<AppDataState> {
    return request(`/api/member/${encodeURIComponent(id)}/distribute`, { method: 'POST' });
  },
  deleteMember(id: string): Promise<AppDataState> {
    return request(`/api/member/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  createPayment(payload: {
    m: string;
    t: string;
    a: number;
    d: string;
    st: PaymentStatus;
    cat?: string;
  }): Promise<AppDataState> {
    return request('/api/payment', { method: 'POST', body: JSON.stringify(payload) });
  },
  receivePayment(id: string): Promise<AppDataState> {
    return request(`/api/payment/${encodeURIComponent(id)}/receive`, { method: 'POST' });
  },
  deletePayment(id: string): Promise<AppDataState> {
    return request(`/api/payment/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  createMutasi(payload: { t: string; to: string; a: number; cat?: string }): Promise<AppDataState> {
    return request('/api/mutasi', { method: 'POST', body: JSON.stringify(payload) });
  },
  exportBackup(): Promise<Record<string, unknown>> {
    return request('/api/backup/export');
  },
  restoreBackup(data: Record<string, unknown>): Promise<AppDataState> {
    return request('/api/backup/restore', { method: 'POST', body: JSON.stringify({ data }) });
  },
  resetAllData(): Promise<AppDataState> {
    return request('/api/backup/reset', { method: 'POST' });
  },
};
