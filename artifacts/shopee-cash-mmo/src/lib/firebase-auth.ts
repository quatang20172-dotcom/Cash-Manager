// Shared, lazily-initialized Firebase Auth client.
// Config always comes from the public /api/auth/providers response — never hardcoded.
import type { Auth, ConfirmationResult, RecaptchaVerifier } from "firebase/auth";

export type PublicFirebaseConfig = { apiKey: string; authDomain: string; projectId: string };

let authPromise: Promise<Auth> | null = null;
let authKey = "";

export async function getFirebaseAuth(cfg: PublicFirebaseConfig): Promise<Auth> {
  const key = `${cfg.projectId}|${cfg.apiKey}|${cfg.authDomain}`;
  if (!authPromise || authKey !== key) {
    authKey = key;
    authPromise = (async () => {
      const { initializeApp, getApps, getApp } = await import("firebase/app");
      const { getAuth } = await import("firebase/auth");
      const name = "scm-auth";
      const app = getApps().some((a) => a.name === name)
        ? getApp(name)
        : initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId }, name);
      const auth = getAuth(app);
      auth.languageCode = "vi";
      return auth;
    })().catch((e) => {
      authPromise = null;
      throw e;
    });
  }
  return authPromise;
}

/** Always sign the Firebase client out after its token was handed to our backend. */
export async function signOutFirebase(cfg: PublicFirebaseConfig | null | undefined) {
  if (!cfg) return;
  try {
    const auth = await getFirebaseAuth(cfg);
    const { signOut } = await import("firebase/auth");
    await signOut(auth);
  } catch {
    /* ignore — backend session is independent */
  }
}

export async function popupIdToken(cfg: PublicFirebaseConfig, provider: "google" | "facebook"): Promise<string> {
  const auth = await getFirebaseAuth(cfg);
  const fb = await import("firebase/auth");
  const p = provider === "google" ? new fb.GoogleAuthProvider() : new fb.FacebookAuthProvider();
  if (provider === "google") (p as InstanceType<typeof fb.GoogleAuthProvider>).setCustomParameters({ prompt: "select_account" });
  const result = await fb.signInWithPopup(auth, p);
  return result.user.getIdToken(true);
}

export async function createRecaptcha(cfg: PublicFirebaseConfig, container: HTMLElement): Promise<RecaptchaVerifier> {
  const auth = await getFirebaseAuth(cfg);
  const { RecaptchaVerifier } = await import("firebase/auth");
  return new RecaptchaVerifier(auth, container, { size: "invisible" });
}

export async function sendPhoneCode(
  cfg: PublicFirebaseConfig,
  e164: string,
  verifier: RecaptchaVerifier,
): Promise<ConfirmationResult> {
  const auth = await getFirebaseAuth(cfg);
  const { signInWithPhoneNumber } = await import("firebase/auth");
  return signInWithPhoneNumber(auth, e164, verifier);
}

export async function confirmPhoneCode(confirmation: ConfirmationResult, code: string): Promise<string> {
  const cred = await confirmation.confirm(code);
  return cred.user.getIdToken(true);
}

/** Normalize Vietnamese mobile numbers to E.164 (+84xxxxxxxxx). Returns null when invalid. */
export function normalizeVnPhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("84")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  d = d.replace(/\D/g, "");
  if (!/^[35789]\d{8}$/.test(d)) return null;
  return `+84${d}`;
}

const FIREBASE_ERRORS: Record<string, string> = {
  "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập trước khi hoàn tất.",
  "auth/cancelled-popup-request": "Yêu cầu đăng nhập trước đó đã bị huỷ. Vui lòng thử lại.",
  "auth/popup-blocked": "Trình duyệt đã chặn cửa sổ bật lên. Hãy cho phép popup cho trang này rồi thử lại.",
  "auth/user-cancelled": "Bạn đã từ chối cấp quyền đăng nhập.",
  "auth/account-exists-with-different-credential":
    "Email này đã gắn với phương thức đăng nhập khác. Hãy đăng nhập bằng email/mật khẩu, sau đó liên kết trong mục Bảo mật tài khoản.",
  "auth/operation-not-allowed": "Phương thức này chưa được bật trong Firebase Console.",
  "auth/unauthorized-domain": "Tên miền hiện tại chưa nằm trong danh sách Authorized domains của Firebase.",
  "auth/invalid-phone-number": "Số điện thoại không hợp lệ.",
  "auth/missing-phone-number": "Vui lòng nhập số điện thoại.",
  "auth/too-many-requests": "Bạn đã thử quá nhiều lần. Vui lòng đợi vài phút rồi thử lại.",
  "auth/quota-exceeded": "Đã hết hạn mức gửi SMS của dự án. Vui lòng thử lại sau.",
  "auth/invalid-verification-code": "Mã xác minh không đúng. Kiểm tra lại tin nhắn SMS.",
  "auth/code-expired": "Mã xác minh đã hết hạn. Hãy gửi lại mã mới.",
  "auth/session-expired": "Phiên xác minh đã hết hạn. Hãy gửi lại mã mới.",
  "auth/captcha-check-failed": "Không xác minh được reCAPTCHA. Tải lại trang và thử lại.",
  "auth/network-request-failed": "Mất kết nối mạng. Kiểm tra Internet rồi thử lại.",
  "auth/invalid-app-credential": "Firebase từ chối yêu cầu (reCAPTCHA/cấu hình). Kiểm tra Authorized domains.",
  "auth/billing-not-enabled": "Dự án Firebase chưa bật thanh toán nên không gửi được SMS.",
  "auth/operation-not-supported-in-this-environment": "Trình duyệt này không hỗ trợ đăng nhập bằng popup.",
};

export function firebaseErrorCode(err: unknown): string | null {
  const c = (err as { code?: unknown })?.code;
  return typeof c === "string" && c.startsWith("auth/") ? c : null;
}

export function localizeFirebaseError(err: unknown): string | null {
  const c = firebaseErrorCode(err);
  if (!c) return null;
  return FIREBASE_ERRORS[c] ?? `Firebase báo lỗi (${c}). Vui lòng thử lại.`;
}
