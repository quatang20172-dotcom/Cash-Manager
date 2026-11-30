import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Link2, Loader2, CheckCircle2, RotateCw } from "lucide-react";
import {
  useGetAuthProviders,
  useGetAuthIdentities,
  useAuthFirebase,
  getGetAuthIdentitiesQueryKey,
  getGetAuthProvidersQueryKey,
  type AuthProviders,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { popupIdToken, signOutFirebase } from "@/lib/firebase-auth";
import { describeAuthError } from "@/lib/auth-errors";
import { PhoneAuthForm } from "@/components/auth/PhoneAuthForm";
import { InlineError } from "@/components/auth/AuthShell";
import { PROVIDER_META, ProviderIcon, ProvidersStatusError, startZalo, type ProviderKey } from "@/components/auth/SocialAuthPanel";

const KEYS: ProviderKey[] = ["google", "facebook", "phone", "zalo"];

export function LinkedLoginsSection() {
  const { login, isAuthenticated } = useAuth();
  const qc = useQueryClient();
  const providers = useGetAuthProviders({ query: { queryKey: getGetAuthProvidersQueryKey(), retry: 1 } });
  const identities = useGetAuthIdentities({ query: { enabled: isAuthenticated, queryKey: getGetAuthIdentitiesQueryKey() } });
  const firebaseMut = useAuthFirebase();
  const [busy, setBusy] = useState<ProviderKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);

  const data = providers.data as AuthProviders | undefined;
  const cfg = data?.firebase ?? null;

  const link = async (provider: ProviderKey, idToken: string) => {
    try {
      const res = await firebaseMut.mutateAsync({ data: { idToken, intent: "link" } });
      login(res.token);
      await qc.invalidateQueries({ queryKey: getGetAuthIdentitiesQueryKey() });
      setSuccess(`Đã liên kết ${PROVIDER_META[provider].short}. Lần sau bạn có thể đăng nhập bằng cách này.`);
      setPhoneOpen(false);
    } finally {
      await signOutFirebase(cfg);
    }
  };

  const popup = async (p: "google" | "facebook") => {
    if (!cfg) return;
    setError(null);
    setSuccess(null);
    setBusy(p);
    try {
      await link(p, await popupIdToken(cfg, p));
    } catch (e) {
      setError(describeAuthError(e));
      await signOutFirebase(cfg);
    } finally {
      setBusy(null);
    }
  };

  const linked = new Map((identities.data ?? []).map((i) => [i.provider as ProviderKey, i.createdAt]));

  return (
    <section className="bg-white rounded-xl border p-5" data-testid="section-linked-logins">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-orange-600" /> Phương thức đăng nhập đã liên kết
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">Liên kết thêm để đăng nhập nhanh. Số dư vẫn nằm trong tài khoản này.</p>
        </div>
        <Link href="/auth/setup" className="text-xs font-semibold text-orange-600 hover:underline shrink-0" data-testid="link-security-setup">
          Hướng dẫn cấu hình
        </Link>
      </div>

      {success && (
        <div className="mt-4 flex gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2.5 text-sm text-green-800" data-testid="text-link-success">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" /> {success}
        </div>
      )}

      <div className="mt-4">
        {providers.isLoading || identities.isLoading ? (
          <div className="space-y-2">{KEYS.map((k) => <Skeleton key={k} className="h-14 rounded-lg" />)}</div>
        ) : providers.isError || !data ? (
          <ProvidersStatusError onRetry={() => void providers.refetch()} />
        ) : identities.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            Không tải được danh sách liên kết.{" "}
            <button className="font-semibold inline-flex items-center gap-1" onClick={() => void identities.refetch()} data-testid="button-retry-identities">
              <RotateCw className="h-3.5 w-3.5" /> Thử lại
            </button>
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {KEYS.map((k) => {
              const at = linked.get(k);
              const ok = data[k].enabled && (k === "zalo" || !!cfg);
              return (
                <li key={k} className="flex items-center gap-3 px-3.5 py-3" data-testid={`row-identity-${k}`}>
                  <div className="h-9 w-9 rounded-lg bg-gray-50 border flex items-center justify-center"><ProviderIcon p={k} /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{PROVIDER_META[k].label}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {at ? `Đã liên kết ${new Date(at).toLocaleDateString("vi-VN")}` : ok ? "Chưa liên kết" : data[k].message || "Chưa được cấu hình"}
                    </p>
                  </div>
                  {at ? (
                    <span className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded-full px-2.5 py-1">Đã liên kết</span>
                  ) : ok ? (
                    <button
                      disabled={busy !== null}
                      onClick={() => {
                        setError(null);
                        setSuccess(null);
                        if (k === "google" || k === "facebook") void popup(k);
                        else if (k === "zalo") { setBusy("zalo"); startZalo("link"); }
                        else setPhoneOpen((o) => !o);
                      }}
                      data-testid={`button-link-${k}`}
                      className="text-sm font-semibold rounded-lg border border-orange-200 text-orange-700 px-3 py-1.5 hover:bg-orange-50 disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      {busy === k && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Liên kết
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-gray-500 bg-gray-100 rounded-full px-2.5 py-1">Chưa cấu hình</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {phoneOpen && cfg && (
        <div className="mt-3">
          <PhoneAuthForm cfg={cfg} submitLabel="Xác nhận và liên kết" onCancel={() => setPhoneOpen(false)} onIdToken={(t) => link("phone", t)} />
        </div>
      )}
      {error && <div className="mt-3"><InlineError message={error} /></div>}
    </section>
  );
}
