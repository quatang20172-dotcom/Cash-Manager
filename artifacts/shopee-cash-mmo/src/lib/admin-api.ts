const BASE = "/api/admin";

function getToken() {
  return localStorage.getItem("token") ?? "";
}

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers as Record<string, string> ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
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
};
