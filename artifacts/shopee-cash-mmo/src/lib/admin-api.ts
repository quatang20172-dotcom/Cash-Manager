const BASE = "/api/admin";

function getToken() {
  return localStorage.getItem("token") ?? "";
}

function get2faToken() {
  const t = localStorage.getItem("admin_2fa_token");
  const exp = Number(localStorage.getItem("admin_2fa_exp") ?? "0");
  if (!t || !exp || Date.now() > exp) {
    if (t) {
      localStorage.removeItem("admin_2fa_token");
      localStorage.removeItem("admin_2fa_exp");
    }
    return "";
  }
  return t;
}

export function setAdmin2faToken(token: string, expiresInMinutes: number) {
  localStorage.setItem("admin_2fa_token", token);
  localStorage.setItem("admin_2fa_exp", String(Date.now() + expiresInMinutes * 60 * 1000));
}

export function clearAdmin2faToken() {
  localStorage.removeItem("admin_2fa_token");
  localStorage.removeItem("admin_2fa_exp");
}

export class TwoFaRequiredError extends Error {
  constructor() { super("TWO_FA_REQUIRED"); this.name = "TwoFaRequiredError"; }
}

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
    ...(options.headers as Record<string, string> ?? {}),
  };
  const twoFa = get2faToken();
  if (twoFa) headers["X-2FA-Token"] = twoFa;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    if (err?.code === "TWO_FA_REQUIRED") throw new TwoFaRequiredError();
    throw new Error(err.message || "Lỗi server");
  }
  return res.json() as T;
}

export const adminApi = {
  getDashboard: () => adminFetch<any>("/dashboard"),
  getUsers: (params: Record<string, string>) =>
    adminFetch<any>(`/users?${new URLSearchParams(params)}`),
  updateUser: (id: number, data: any) =>
    adminFetch<any>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  getWithdrawals: (params: Record<string, string>) =>
    adminFetch<any>(`/withdrawals?${new URLSearchParams(params)}`),
  updateWithdrawal: (id: number, action: "approve" | "reject", note?: string) =>
    adminFetch<any>(`/withdrawals/${id}`, { method: "PATCH", body: JSON.stringify({ action, note }) }),
  getOrders: (params: Record<string, string>) =>
    adminFetch<any>(`/orders?${new URLSearchParams(params)}`),
  getLinks: (params: Record<string, string>) =>
    adminFetch<any>(`/links?${new URLSearchParams(params)}`),
  getSettings: () => adminFetch<any[]>("/settings"),
  updateSettings: (data: Record<string, string>) =>
    adminFetch<any[]>("/settings", { method: "PATCH", body: JSON.stringify(data) }),
  getCommissionTiers: () => adminFetch<any[]>("/commission-tiers"),
  updateCommissionTiers: (data: any[]) =>
    adminFetch<any[]>("/commission-tiers", { method: "PUT", body: JSON.stringify(data) }),

  // 2FA
  get2faStatus: () => adminFetch<any>("/security/status"),
  setup2fa: () => adminFetch<any>("/security/2fa/setup", { method: "POST" }),
  enable2fa: (code: string) =>
    adminFetch<any>("/security/2fa/enable", { method: "POST", body: JSON.stringify({ code }) }),
  verify2fa: (code: string) =>
    adminFetch<any>("/security/2fa/verify", { method: "POST", body: JSON.stringify({ code }) }),
  disable2fa: (code: string) =>
    adminFetch<any>("/security/2fa/disable", { method: "POST", body: JSON.stringify({ code }) }),

  // Auto-payout
  getAutoPayoutSettings: () => adminFetch<any>("/payout/auto-settings"),
  updateAutoPayoutSettings: (data: any) =>
    adminFetch<any>("/payout/auto-settings", { method: "PUT", body: JSON.stringify(data) }),
  bulkApproveWithdrawals: (ids: number[], note?: string) =>
    adminFetch<any>("/payout/bulk-approve", { method: "POST", body: JSON.stringify({ ids, note }) }),
};
