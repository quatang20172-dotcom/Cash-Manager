import { useEffect, useRef, useState } from "react";
import type { ConfirmationResult, RecaptchaVerifier } from "firebase/auth";
import { Loader2, Phone, ArrowLeft, RotateCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  confirmPhoneCode,
  createRecaptcha,
  firebaseErrorCode,
  normalizeVnPhone,
  sendPhoneCode,
  type PublicFirebaseConfig,
} from "@/lib/firebase-auth";
import { describeAuthError } from "@/lib/auth-errors";
import { InlineError } from "@/components/auth/AuthShell";

const RESEND_SECONDS = 60;

export function PhoneAuthForm({
  cfg,
  onIdToken,
  onCancel,
  submitLabel = "Xác nhận",
}: {
  cfg: PublicFirebaseConfig;
  /** Receives the Firebase ID token; caller sends it to the backend and signs Firebase out. */
  onIdToken: (idToken: string) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [sentTo, setSentTo] = useState("");

  const hostRef = useRef<HTMLDivElement>(null);
  const verifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmRef = useRef<ConfirmationResult | null>(null);

  const clearVerifier = () => {
    try {
      verifierRef.current?.clear();
    } catch {
      /* already cleared */
    }
    verifierRef.current = null;
    if (hostRef.current) hostRef.current.innerHTML = "";
  };

  useEffect(() => () => clearVerifier(), []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setError(null);
    const e164 = normalizeVnPhone(phone);
    if (!e164) {
      setError("Số điện thoại Việt Nam không hợp lệ. Ví dụ: 0912 345 678 hoặc +84 912 345 678.");
      return;
    }
    setBusy(true);
    try {
      clearVerifier();
      const slot = document.createElement("div");
      hostRef.current?.appendChild(slot);
      verifierRef.current = await createRecaptcha(cfg, slot);
      confirmRef.current = await sendPhoneCode(cfg, e164, verifierRef.current);
      setSentTo(e164);
      setStage("code");
      setCode("");
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      clearVerifier();
      setError(describeAuthError(e, "Không gửi được mã SMS. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError("Mã xác minh gồm 6 chữ số.");
      return;
    }
    if (!confirmRef.current) {
      setError("Phiên xác minh đã hết hạn. Hãy gửi lại mã mới.");
      return;
    }
    setBusy(true);
    try {
      const idToken = await confirmPhoneCode(confirmRef.current, code);
      await onIdToken(idToken);
    } catch (e) {
      const c = firebaseErrorCode(e);
      if (c === "auth/code-expired" || c === "auth/session-expired") confirmRef.current = null;
      setError(describeAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#F0E2D8] bg-[#FFFAF6] p-4 space-y-3" data-testid="panel-phone-auth">
      <div ref={hostRef} aria-hidden />
      {stage === "phone" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="space-y-3"
        >
          <Label htmlFor="otp-phone" className="text-sm font-semibold">
            Số điện thoại nhận mã SMS
          </Label>
          <div className="relative">
            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B39B8F]" />
            <Input
              id="otp-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0912 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              data-testid="input-otp-phone"
              className="h-12 pl-10 rounded-xl bg-white border-[#EADBD0]"
            />
          </div>
          <p className="text-xs text-[#8A7166]">Mã sẽ gửi tới số +84. Cước SMS do nhà cung cấp tính cho dự án, không tính cho bạn.</p>
          {error && <InlineError message={error} />}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onCancel} disabled={busy} data-testid="button-phone-cancel">
              Huỷ
            </Button>
            <Button type="submit" disabled={busy} className="flex-1 h-11 rounded-xl bg-[#2A1A14] hover:bg-[#3d2820]" data-testid="button-send-otp">
              {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {busy ? "Đang gửi mã..." : "Gửi mã SMS"}
            </Button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void confirm();
          }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between">
            <Label htmlFor="otp-code" className="text-sm font-semibold">
              Nhập mã 6 số gửi tới <span className="font-mono">{sentTo}</span>
            </Label>
          </div>
          <Input
            id="otp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            data-testid="input-otp-code"
            className="h-12 rounded-xl bg-white border-[#EADBD0] text-center font-mono text-xl tracking-[0.5em]"
            autoFocus
          />
          {error && <InlineError message={error} />}
          <Button type="submit" disabled={busy} className="w-full h-11 rounded-xl bg-[#EE4D2D] hover:bg-[#d8401f]" data-testid="button-confirm-otp">
            {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {busy ? "Đang xác minh..." : submitLabel}
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => {
                clearVerifier();
                confirmRef.current = null;
                setStage("phone");
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-[#8A7166] hover:text-[#2A1A14]"
              data-testid="button-change-phone"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Đổi số
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || busy}
              onClick={() => void send()}
              className="inline-flex items-center gap-1 font-semibold text-[#EE4D2D] disabled:text-[#B39B8F]"
              data-testid="button-resend-otp"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
