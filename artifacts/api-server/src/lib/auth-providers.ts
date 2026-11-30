import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { AuthFailure } from "./auth-accounts";

function serviceAccount(): ServiceAccount | null {
  try {
    const value = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? "null");
    if (!value || value.project_id !== process.env.FIREBASE_PROJECT_ID ||
        typeof value.client_email !== "string" || typeof value.private_key !== "string") return null;
    return { projectId: value.project_id, clientEmail: value.client_email, privateKey: value.private_key };
  } catch { return null; }
}

export function getProviderConfig() {
  const firebaseReady = Boolean(
    serviceAccount() && process.env.FIREBASE_WEB_API_KEY && process.env.FIREBASE_AUTH_DOMAIN &&
    !process.env.FIREBASE_AUTH_EMULATOR_HOST,
  );
  const status = (enabled: boolean) => ({
    enabled,
    message: enabled ? "Đã cấu hình" : "Chưa cấu hình. Quản trị viên cần hoàn tất thiết lập nhà cung cấp.",
  });
  return {
    google: status(firebaseReady && process.env.AUTH_GOOGLE_ENABLED === "true"),
    facebook: status(firebaseReady && process.env.AUTH_FACEBOOK_ENABLED === "true"),
    phone: status(firebaseReady && process.env.AUTH_PHONE_ENABLED === "true"),
    zalo: status(Boolean(process.env.ZALO_APP_ID && process.env.ZALO_APP_SECRET && getAuthOrigin())),
    firebase: firebaseReady ? {
      apiKey: process.env.FIREBASE_WEB_API_KEY!,
      authDomain: process.env.FIREBASE_AUTH_DOMAIN!,
      projectId: process.env.FIREBASE_PROJECT_ID!,
    } : null,
    setupUrl: "/auth/setup",
  };
}

export function getAuthOrigin(): string | null {
  try {
    const url = new URL(process.env.AUTH_PUBLIC_ORIGIN ?? "");
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch { return null; }
}

export async function verifyFirebaseToken(idToken: string) {
  const account = serviceAccount();
  if (!account || !getProviderConfig().firebase) {
    throw new AuthFailure(503, "PROVIDER_NOT_CONFIGURED", "Firebase chưa được cấu hình. Đăng nhập bằng email vẫn hoạt động.");
  }
  const app = getApps().find((entry) => entry.name === "scm-auth") ??
    initializeApp({ credential: cert(account), projectId: account.projectId }, "scm-auth");
  try {
    const decoded = await getAuth(app).verifyIdToken(idToken, true);
    if (!decoded.auth_time || decoded.auth_time * 1000 < Date.now() - 10 * 60 * 1000) {
      throw new AuthFailure(401, "RECENT_LOGIN_REQUIRED", "Vui lòng xác thực lại với nhà cung cấp.");
    }
    const provider = ({ "google.com": "google", "facebook.com": "facebook", phone: "phone" } as const)[
      decoded.firebase.sign_in_provider as "google.com" | "facebook.com" | "phone"
    ];
    if (!provider || !getProviderConfig()[provider].enabled) {
      throw new AuthFailure(503, "PROVIDER_NOT_CONFIGURED", "Phương thức đăng nhập này chưa được bật.");
    }
    return { decoded, provider };
  } catch (error) {
    if (error instanceof AuthFailure) throw error;
    throw new AuthFailure(401, "INVALID_PROVIDER_TOKEN", "Không xác minh được tài khoản. Vui lòng đăng nhập lại.");
  }
}
