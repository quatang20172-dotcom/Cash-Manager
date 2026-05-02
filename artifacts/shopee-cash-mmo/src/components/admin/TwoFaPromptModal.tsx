import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { adminApi, setAdmin2faToken } from "@/lib/admin-api";

interface Props {
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
  title?: string;
  description?: string;
}

export function TwoFaPromptModal({ open, onClose, onVerified, title, description }: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const submit = async () => {
    setErr(null);
    setLoading(true);
    try {
      const r = await adminApi.verify2fa(code.trim());
      setAdmin2faToken(r.twoFaSessionToken, r.expiresInMinutes);
      setCode("");
      onVerified();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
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
          <button onClick={onClose} className="flex-1 py-2.5 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">
            Hủy
          </button>
          <button onClick={submit} disabled={loading || code.length !== 6}
            className="flex-1 py-2.5 rounded-lg bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50">
            {loading ? "Đang xác thực..." : "Xác thực"}
          </button>
        </div>
        <p className="text-[11px] text-gray-400 text-center mt-3">Mã có hiệu lực 30 giây · Phiên xác thực 10 phút</p>
      </div>
    </div>
  );
}
