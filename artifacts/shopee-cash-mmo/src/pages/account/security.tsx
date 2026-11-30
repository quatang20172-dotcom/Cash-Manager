import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/use-auth";
import { LinkedLoginsSection } from "@/components/auth/LinkedLoginsSection";
import { Shield, ShieldCheck, ShieldOff, Smartphone, Copy, CheckCircle2, AlertTriangle, KeyRound } from "lucide-react";
import { setUser2faToken, clearUser2faToken } from "@/components/User2faPromptModal";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }
function authH(extra: Record<string, string> = {}): Record<string, string> {
  const t = getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra };
}

export default function UserSecurity() {
  const { user } = useAuth();
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [setupData, setSetupData] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [enableCode, setEnableCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const showToast = (msg: string, ok = true) => { setToast({ msg, ok }); setTimeout(() => setToast(null), 3500); };

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${BASE}/api/user/security/2fa/status`, { headers: authH() });
      if (r.ok) setStatus(await r.json());
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const startSetup = async () => {
    setBusy(true);
    try {
      const r = await fetch(`${BASE}/api/user/security/2fa/setup`, { method: "POST", headers: authH() });
      const j = await r.json();
      if (!r.ok) { showToast(j.message, false); return; }
      setSetupData(j);
    } finally { setBusy(false); }
  };

  const enable = async () => {
    setBusy(true);
    try {
      const r = await fetch(`${BASE}/api/user/security/2fa/enable`, {
        method: "POST", headers: authH(), body: JSON.stringify({ code: enableCode.trim() }),
      });
      const j = await r.json();
      if (!r.ok) { showToast(j.message, false); return; }
      setUser2faToken(j.twoFaSessionToken, j.expiresInMinutes);
      showToast("Đã kích hoạt 2FA — tài khoản của bạn an toàn hơn!");
      setSetupData(null); setEnableCode(""); load();
    } finally { setBusy(false); }
  };

  const disable = async () => {
    if (!confirm("Bạn có chắc muốn TẮT 2FA? Thao tác rút tiền sẽ không cần xác thực thêm.")) return;
    setBusy(true);
    try {
      const r = await fetch(`${BASE}/api/user/security/2fa/disable`, {
        method: "POST", headers: authH(), body: JSON.stringify({ code: disableCode.trim() }),
      });
      const j = await r.json();
      if (!r.ok) { showToast(j.message, false); return; }
      clearUser2faToken();
      showToast("Đã vô hiệu hoá 2FA");
      setDisableCode(""); load();
    } finally { setBusy(false); }
  };

  const copySecret = async () => {
    if (!setupData) return;
    await navigator.clipboard.writeText(setupData.secret);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {toast && (
        <div className={`fixed top-4 right-4 z-50 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg ${toast.ok ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-orange-600" /> Bảo mật tài khoản
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Xin chào <strong>{user?.name}</strong> — bật 2FA để bảo vệ thao tác rút tiền & đổi thưởng
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border p-8 text-center text-gray-400 text-sm">Đang tải...</div>
        ) : status?.twoFaEnabled ? (
          <div className="bg-white rounded-xl border border-green-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 bg-green-50 border-b border-green-100 flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-green-600" />
              <div>
                <p className="font-semibold text-green-900 text-sm">2FA đang bảo vệ tài khoản của bạn</p>
                <p className="text-xs text-green-700">
                  Bật từ {new Date(status.twoFaEnabledAt).toLocaleString("vi-VN")} ·
                  Phiên: {status.twoFaRecentlyVerified ? "đã xác thực (10 phút)" : "cần xác thực lại"}
                </p>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>Mọi thao tác <strong>rút tiền</strong> và <strong>đổi phần thưởng XP cao</strong> sẽ yêu cầu mã 2FA gần đây.</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-800 mb-2 flex items-center gap-1.5">
                  <ShieldOff className="w-4 h-4 text-red-500" /> Vô hiệu hoá 2FA
                </h3>
                <p className="text-xs text-gray-500 mb-2">Nhập mã 2FA hiện tại để xác nhận:</p>
                <div className="flex gap-2">
                  <input value={disableCode} onChange={e => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric" maxLength={6} placeholder="000000"
                    className="flex-1 max-w-[180px] text-center font-mono text-lg tracking-[0.3em] border border-gray-200 rounded-lg py-2 focus:outline-none focus:ring-2 focus:ring-red-300" />
                  <button onClick={disable} disabled={busy || disableCode.length !== 6}
                    className="px-4 py-2 bg-red-500 text-white text-sm font-semibold rounded-lg hover:bg-red-600 disabled:opacity-50">
                    Tắt 2FA
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : !setupData ? (
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
                <KeyRound className="w-6 h-6 text-orange-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900">2FA chưa được kích hoạt</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Cài đặt ứng dụng xác thực (Google Authenticator, Authy…) trên điện thoại, sau đó bấm bên dưới.
                </p>
                <div className="mt-3 space-y-1 text-xs text-gray-500">
                  <p>🔐 Bảo vệ thao tác rút tiền</p>
                  <p>🎁 Bảo vệ đổi phần thưởng XP &gt; 1.000</p>
                  <p>🔑 Bảo vệ khi đổi thông tin tài khoản</p>
                </div>
                <button onClick={startSetup} disabled={busy}
                  className="mt-4 px-4 py-2.5 bg-orange-500 text-white text-sm font-semibold rounded-lg hover:bg-orange-600 disabled:opacity-50 flex items-center gap-2">
                  <Smartphone className="w-4 h-4" /> {busy ? "Đang tạo mã..." : "Bắt đầu cài đặt 2FA"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border shadow-sm p-6">
            <h3 className="font-semibold text-gray-900 mb-1">Bước 1 · Quét mã QR</h3>
            <p className="text-xs text-gray-500 mb-4">Mở ứng dụng xác thực → chọn "Thêm tài khoản" → "Quét mã QR"</p>
            <div className="flex flex-col sm:flex-row gap-5 items-center">
              <img src={setupData.qrDataUrl} alt="2FA QR" className="w-48 h-48 border-2 border-gray-100 rounded-lg" />
              <div className="flex-1 w-full">
                <p className="text-xs text-gray-500 mb-1">Hoặc nhập thủ công:</p>
                <div className="flex gap-1 mb-4">
                  <code className="flex-1 bg-gray-50 border rounded-lg px-3 py-2 text-xs font-mono break-all">{setupData.secret}</code>
                  <button onClick={copySecret} className="px-3 rounded-lg border hover:bg-gray-50 text-gray-500">
                    {copied ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <h3 className="font-semibold text-gray-900 mt-4 mb-1">Bước 2 · Nhập mã xác nhận</h3>
                <p className="text-xs text-gray-500 mb-2">Nhập mã 6 chữ số hiện tại trong ứng dụng:</p>
                <div className="flex gap-2">
                  <input value={enableCode} onChange={e => setEnableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric" maxLength={6} placeholder="000000"
                    className="flex-1 text-center font-mono text-xl tracking-[0.3em] border-2 border-gray-200 rounded-lg py-2.5 focus:outline-none focus:border-orange-400" />
                  <button onClick={enable} disabled={busy || enableCode.length !== 6}
                    className="px-5 bg-orange-500 text-white font-semibold rounded-lg hover:bg-orange-600 disabled:opacity-50">
                    Kích hoạt
                  </button>
                </div>
                <button onClick={() => { setSetupData(null); setEnableCode(""); }}
                  className="mt-3 text-xs text-gray-500 hover:text-gray-700">← Hủy</button>
              </div>
            </div>
          </div>
        )}
        <LinkedLoginsSection />
      </div>
    </>
  );
}
