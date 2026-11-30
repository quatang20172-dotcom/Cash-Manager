import { localizeFirebaseError } from "@/lib/firebase-auth";

export const LINK_REQUIRED_MESSAGE =
  "Thông tin này trùng với một tài khoản đã có. Để giữ nguyên số dư, hãy đăng nhập bằng email và mật khẩu của tài khoản đó, rồi vào Bảo mật tài khoản để liên kết phương thức này.";

type ErrLike = { message?: string; status?: number; data?: unknown; code?: string };

function apiCode(err: unknown): string | null {
  const e = err as ErrLike;
  const d = e?.data as Record<string, unknown> | null | undefined;
  const c = (d && (d.code ?? d.error)) ?? null;
  return typeof c === "string" ? c : null;
}

export function isLinkRequired(err: unknown): boolean {
  const c = apiCode(err);
  const msg = (err as ErrLike)?.message ?? "";
  return c === "ACCOUNT_LINK_REQUIRED" || msg.includes("ACCOUNT_LINK_REQUIRED");
}

function serverMessage(err: unknown): string | null {
  const d = (err as ErrLike)?.data as Record<string, unknown> | null | undefined;
  const m = d && typeof d.message === "string" ? d.message : null;
  return m && m.length < 240 ? m : null;
}

export function describeAuthError(err: unknown, fallback = "Đã có lỗi xảy ra. Vui lòng thử lại."): string {
  const fb = localizeFirebaseError(err);
  if (fb) return fb;
  if (isLinkRequired(err)) return LINK_REQUIRED_MESSAGE;
  const status = (err as ErrLike)?.status;
  const sm = serverMessage(err);
  if (sm) return sm;
  if (status === 401) return "Email hoặc mật khẩu chưa đúng.";
  if (status === 429) return "Bạn thao tác quá nhanh. Đợi một chút rồi thử lại.";
  if (status === 503) return "Phương thức đăng nhập này chưa được cấu hình trên máy chủ.";
  if (status && status >= 500) return "Máy chủ đang gặp sự cố. Vui lòng thử lại sau.";
  if (err instanceof TypeError) return "Không thể kết nối máy chủ. Kiểm tra mạng rồi thử lại.";
  return fallback;
}

const ZALO_ERRORS: Record<string, string> = {
  recent_login_required: "Vui lòng đăng nhập lại bằng phương thức hiện tại, rồi liên kết Zalo trong vòng 10 phút.",
  provider_not_configured: "Đăng nhập Zalo chưa được cấu hình trên máy chủ.",
  provider_cancelled: "Bạn đã huỷ đăng nhập bằng Zalo.",
  provider_failed: "Chưa thể xác thực với Zalo. Vui lòng thử lại.",
  provider_already_linked: "Tài khoản đã liên kết với một tài khoản Zalo.",
  signup_required: "Zalo này chưa có tài khoản. Hãy chọn Đăng ký, hoặc liên kết sau khi đăng nhập tài khoản cũ.",
  access_denied: "Bạn đã từ chối cấp quyền trên Zalo.",
  cancelled: "Bạn đã huỷ đăng nhập bằng Zalo.",
  state_mismatch: "Phiên đăng nhập Zalo không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
  invalid_state: "Phiên đăng nhập Zalo không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
  expired: "Phiên đăng nhập Zalo đã hết hạn. Vui lòng thử lại.",
  not_configured: "Đăng nhập Zalo chưa được cấu hình trên máy chủ.",
  zalo_not_configured: "Đăng nhập Zalo chưa được cấu hình trên máy chủ.",
  account_link_required: LINK_REQUIRED_MESSAGE,
  ACCOUNT_LINK_REQUIRED: LINK_REQUIRED_MESSAGE,
  already_linked: "Tài khoản Zalo này đã được liên kết với một tài khoản khác.",
  identity_in_use: "Tài khoản Zalo này đã được liên kết với một tài khoản khác.",
  not_registered: "Chưa có tài khoản nào dùng Zalo này. Hãy đăng ký trước.",
  account_not_found: "Chưa có tài khoản nào dùng Zalo này. Hãy đăng ký trước.",
  login_required: "Bạn cần đăng nhập trước khi liên kết Zalo.",
  token_exchange_failed: "Không trao đổi được mã với Zalo. Vui lòng thử lại.",
  server_error: "Máy chủ gặp lỗi khi xử lý đăng nhập Zalo.",
};

/** Map an untrusted ?auth_error= value to safe Vietnamese text. Never echo the raw value. */
export function describeZaloError(raw: string): string {
  const key = raw.trim().slice(0, 64);
  return ZALO_ERRORS[key] ?? ZALO_ERRORS[key.toLowerCase()] ?? "Đăng nhập bằng Zalo không thành công. Vui lòng thử lại.";
}

export function roleHome(role: string): string {
  return role === "admin" ? "/admin" : role === "accountant" ? "/accounting" : role === "seller" ? "/seller" : "/";
}
