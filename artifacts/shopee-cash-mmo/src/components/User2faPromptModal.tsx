import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";

const BASE = typeof import.meta !== "undefined" ? import.meta.env.BASE_URL.replace(/\/$/, "") : "";
function getToken() { return localStorage.getItem("token"); }

const USER_2FA_TOKEN_KEY = "user_2fa_token";
const USER_2FA_EXP_KEY = "user_2fa_exp";

export function getUser2faToken(): string | null {
  const token = localStorage.getItem(USER_2FA_TOKEN_KEY);
  const exp = localStorage.getItem(USER_2FA_EXP_KEY);
  if (!token || !exp) return null;
  if (Date.now() > Number(exp)) { localStorage.removeItem(USER_2FA_TOKEN_KEY); localStorage.removeItem(USER_2FA_EXP_KEY); return null; }
  return token;
}
export function setUser2faToken(token: string, expiresInMinutes: number) {
  localStorage.setItem(USER_2FA_TOKEN_KEY, token);
  localStorage.setItem(USER_2FA_EXP_KEY, String(Date.now() + expiresInMinutes * 60 * 1000));
}
export function clearUser2faToken() {
  localStorage.removeItem(USER_2FA_TOKEN_KEY);
  localStorage.removeItem(USER_2FA_EXP_KEY);
}

export class UserTwoFaRequiredError extends Error { constructor() { super("USER_TWO_FA_REQUIRED"); } }

export async function userApiFetch(path: string, opts: RequestInit = {}): Promise<any> {
  const token = getToken();
  const user2fa = getUser2faToken();
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts.headers as any) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (user2fa) headers["X-User-2FA-Token"] = user2fa;
  const r = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (r.status === 401) {
    const j = await r.json().catch(() => ({}));
    if (j.code === "USER_TWO_FA_REQUIRED") throw new UserTwoFaRequiredError();
  }
  return r;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
  title?: string;
  description?: string;
}

export function User2faPromptModal({ open, onClose, onVerified, title, description }: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const submit = async () => {
    setErr(null);
    setLoading(true);
    try {
      const token = getToken();
      const r = await fetch(`${BASE}/api/user/security/2fa/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ code: code.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.message ?? "Mã không đúng"); return; }
      setUser2faToken(j.twoFaSessionToken, j.expiresInMinutes);
      setCode("");
      onVerified();
      onClose();
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 relative" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
          <X className="w-4 h-4" />
        </button>
        <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center mx-auto mb-3">
          <ShieldCheck className="w-6 h-6 text-orange-600" />
        </div>
        <h3 className="font-bold text-gray-900 text-center text-base">{title ?? "Xác thực 2FA"}</h3>
        <p className="text-xs text-gray-500 text-center mt-1 mb-4">
          {description ?? "Nhập mã 6 chữ số từ ứng dụng xác thực để tiếp tục."}
        </p>
        <input
          autoFocus
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onKeyDown={e => e.key === "Enter" && code.length === 6 && submit()}
          inputMode="numeric"
          maxLength={6}
          placeholder="000000"
          className="w-full text-center text-2xl tracking-[0.4em] font-mono border-2 border-gray-200 rounded-xl py-3 focus:outline-none focus:border-orange-400"
        />
        {err && <p className="text-red-600 text-xs mt-2 text-center">{err}</p>}
        <div className="flex gap-2 mt-4">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">Hủy</button>
          <button onClick={submit} disabled={loading || code.length !== 6}
            className="flex-1 py-2.5 rounded-lg bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50">
            {loading ? "Đang xác thực..." : "Xác thực"}
          </button>
        </div>
        <p className="text-[11px] text-gray-400 text-center mt-3">Mã có hiệu lực 30 giây · Phiên 10 phút</p>
      </div>
    </div>
  );
}
