import { useState } from "react";
import { Link } from "wouter";
import { SiGoogle, SiFacebook } from "react-icons/si";
import { Loader2, Smartphone, AlertTriangle, RotateCw, Settings2 } from "lucide-react";
import {
  useGetAuthProviders,
  useAuthFirebase,
  getStartZaloAuthUrl,
  getGetAuthProvidersQueryKey,
  type AuthResponse,
  type AuthProviders,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { popupIdToken, signOutFirebase } from "@/lib/firebase-auth";
import { describeAuthError } from "@/lib/auth-errors";
import { PhoneAuthForm } from "@/components/auth/PhoneAuthForm";
import { InlineError } from "@/components/auth/AuthShell";

export type ProviderKey = "google" | "facebook" | "phone" | "zalo";

export const PROVIDER_META: Record<ProviderKey, { label: string; short: string }> = {
  google: { label: "Google", short: "Google" },
  facebook: { label: "Facebook", short: "Facebook" },
  phone: { label: "Số điện thoại (SMS)", short: "Số điện thoại" },
  zalo: { label: "Zalo", short: "Zalo" },
};

export function ProviderIcon({ p, className = "h-4 w-4" }: { p: ProviderKey; className?: string }) {
  if (p === "google") return <SiGoogle className={`${className} text-[#4285F4]`} />;
  if (p === "facebook") return <SiFacebook className={`${className} text-[#1877F2]`} />;
  if (p === "phone") return <Smartphone className={`${className} text-[#EE4D2D]`} />;
  return (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0068FF] text-[10px] font-extrabold text-white">Z</span>
  );
}

export type AuthExtras = { name?: string; role?: "shopper" | "seller"; referralCode?: string };

export function ZALO_INTENT_KEY() {
  return "scm_zalo_intent";
}

export function startZalo(intent: "login" | "register" | "link", extras: AuthExtras = {}) {
  sessionStorage.setItem(ZALO_INTENT_KEY(), intent);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const url = getStartZaloAuthUrl({
    intent,
    ...(extras.role ? { role: extras.role } : {}),
    ...(extras.referralCode ? { referralCode: extras.referralCode } : {}),
  });
  window.location.assign(`${base}${url}`);
}

export function ProvidersStatusError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-[#F5C9BC] bg-[#FFF3EE] p-4 text-sm" data-testid="status-providers-error">
      <div className="flex gap-2 text-[#9A3412]">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <p>Không kiểm tra được trạng thái Google, Facebook, SMS và Zalo. Email/mật khẩu vẫn hoạt động bình thường.</p>
      </div>
      <button onClick={onRetry} className="mt-2 inline-flex items-center gap-1 font-semibold text-[#EE4D2D]" data-testid="button-retry-providers">
        <RotateCw className="h-3.5 w-3.5" /> Thử lại
      </button>
    </div>
  );
}

export function SocialAuthPanel({
  intent,
  getExtras,
  onAuthed,
}: {
  intent: "login" | "register";
  /** For register: return extras, or a Vietnamese error string to block. */
  getExtras?: () => AuthExtras | string;
  onAuthed: (res: AuthResponse) => void;
}) {
  const providers = useGetAuthProviders({ query: { queryKey: getGetAuthProvidersQueryKey(), retry: 1, staleTime: 60_000 } });
  const firebaseMut = useAuthFirebase();
  const [busy, setBusy] = useState<ProviderKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);

  const data = providers.data as AuthProviders | undefined;
  const cfg = data?.firebase ?? null;

  const extras = (): AuthExtras | null => {
    if (!getExtras) return {};
    const r = getExtras();
    if (typeof r === "string") {
      setError(r);
      return null;
    }
    return r;
  };

  const exchange = async (idToken: string, ex: AuthExtras) => {
    try {
      const res = await firebaseMut.mutateAsync({
        data: {
          idToken,
          intent,
          ...(intent === "register" && ex.name ? { name: ex.name } : {}),
          ...(intent === "register" && ex.role ? { role: ex.role } : {}),
          ...(intent === "register" && ex.referralCode ? { referralCode: ex.referralCode } : {}),
        },
      });
      onAuthed(res);
    } finally {
      await signOutFirebase(cfg);
    }
  };

  const popup = async (p: "google" | "facebook") => {
    setError(null);
    const ex = extras();
    if (!ex || !cfg) return;
    setBusy(p);
    try {
      const token = await popupIdToken(cfg, p);
      await exchange(token, ex);
    } catch (e) {
      setError(describeAuthError(e));
      await signOutFirebase(cfg);
    } finally {
      setBusy(null);
    }
  };

  if (providers.isLoading) {
    return (
      <div className="grid grid-cols-2 gap-2.5" data-testid="status-providers-loading">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 rounded-xl bg-[#F5ECE5]" />
        ))}
      </div>
    );
  }
  if (providers.isError || !data) return <ProvidersStatusError onRetry={() => void providers.refetch()} />;

  const keys: ProviderKey[] = ["google", "facebook", "zalo", "phone"];
  const usable = (k: ProviderKey) => data[k].enabled && (k === "zalo" || !!cfg);
  const anyDisabled = keys.some((k) => !usable(k));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        {keys.map((k) => {
          const ok = usable(k);
          const label = PROVIDER_META[k].short;
          return (
            <button
              key={k}
              type="button"
              disabled={!ok || busy !== null}
              title={ok ? undefined : data[k].message || "Chưa cấu hình"}
              onClick={() => {
                if (k === "google" || k === "facebook") void popup(k);
                else if (k === "zalo") {
                  setError(null);
                  const ex = extras();
                  if (ex) {
                    setBusy("zalo");
                    startZalo(intent, ex);
                  }
                } else {
                  setError(null);
                  if (extras()) setPhoneOpen((o) => !o);
                }
              }}
              data-testid={`button-auth-${k}`}
              className={`group relative h-12 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all
                ${ok ? "bg-white border-[#EADBD0] hover:border-[#2A1A14] hover:-translate-y-px active:translate-y-0" : "bg-[#F7F1EC] border-dashed border-[#E3D3C8] text-[#B39B8F] cursor-not-allowed"}
                ${phoneOpen && k === "phone" ? "border-[#EE4D2D] ring-2 ring-[#EE4D2D]/15" : ""}`}
            >
              {busy === k ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className={ok ? "" : "grayscale opacity-50"}><ProviderIcon p={k} /></span>}
              <span>{label}</span>
              {!ok && <span className="absolute -top-2 right-2 rounded-full bg-[#2A1A14] px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-white">Chưa cấu hình</span>}
            </button>
          );
        })}
      </div>

      {phoneOpen && cfg && data.phone.enabled && (
        <PhoneAuthForm
          cfg={cfg}
          submitLabel={intent === "register" ? "Xác nhận và tạo tài khoản" : "Xác nhận và đăng nhập"}
          onCancel={() => setPhoneOpen(false)}
          onIdToken={async (token) => {
            const ex = extras();
            if (!ex) {
              await signOutFirebase(cfg);
              return;
            }
            await exchange(token, ex);
          }}
        />
      )}

      {error && <InlineError message={error} />}

      {anyDisabled && (
        <p className="text-xs text-[#8A7166] flex items-center gap-1.5" data-testid="text-providers-not-configured">
          <Settings2 className="h-3.5 w-3.5" />
          Một số phương thức chưa được quản trị viên cấu hình.
          <Link href="/auth/setup" className="font-semibold text-[#EE4D2D] hover:underline" data-testid="link-auth-setup">
            Xem hướng dẫn
          </Link>
        </p>
      )}
    </div>
  );
}
