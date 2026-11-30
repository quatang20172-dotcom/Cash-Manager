import { useGetMe, getGetMeQueryKey, setAuthTokenGetter } from "@workspace/api-client-react";
import { useEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";

const AUTH_EVENT = "scm-auth-changed";
const snapshot = () => localStorage.getItem("token");
const subscribe = (notify: () => void) => {
  window.addEventListener(AUTH_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(AUTH_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
};
setAuthTokenGetter(snapshot);

function clearCredentials() {
  for (const key of ["token", "scm_token", "otp_session", "admin_2fa_token", "admin_2fa_exp", "user_2fa_token", "user_2fa_exp"]) {
    localStorage.removeItem(key);
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function useAuth() {
  const token = useSyncExternalStore(subscribe, snapshot, () => null);
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: user, isLoading, error } = useGetMe({
    query: { queryKey: getGetMeQueryKey(), enabled: !!token, retry: false, staleTime: 0 },
  });

  useEffect(() => {
    if ((error as { status?: number } | null)?.status === 401 && token === snapshot()) {
      clearCredentials();
      queryClient.clear();
    }
  }, [error, token, queryClient]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === "token" || event.key === null) queryClient.clear();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient]);

  const login = (newToken: string) => {
    clearCredentials();
    queryClient.clear();
    localStorage.setItem("token", newToken);
    window.dispatchEvent(new Event(AUTH_EVENT));
  };

  const logout = async () => {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error("Logout failed");
      clearCredentials();
      queryClient.clear();
      setLocation("/login");
    } catch {
      toast({ title: "Chưa thể đăng xuất", description: "Không thể thu hồi phiên trên máy chủ. Kiểm tra kết nối rồi thử lại.", variant: "destructive" });
    }
  };

  return { user, token, isLoading: isLoading && !!token, isAuthenticated: !!user && !!token, login, logout };
}
