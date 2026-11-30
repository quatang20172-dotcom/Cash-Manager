import type { ReactNode } from "react";
import { Link } from "wouter";
import { ExternalLink, KeyRound, AlertTriangle, CheckCircle2, CircleDashed, RotateCw, ChevronDown } from "lucide-react";
import { useGetAuthProviders, getGetAuthProvidersQueryKey, type AuthProviders } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthShell } from "@/components/auth/AuthShell";
import { PROVIDER_META, ProviderIcon, type ProviderKey } from "@/components/auth/SocialAuthPanel";

function Doc({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-semibold text-[#EE4D2D] hover:underline">
      {children} <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function Env({ name, secret }: { name: string; secret?: boolean }) {
  return (
    <code className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[12.5px] ${secret ? "bg-[#2A1A14] text-[#FFD9CC]" : "bg-[#F5ECE5] text-[#5A3A2C]"}`}>
      {secret && <KeyRound className="h-3 w-3" />}
      {name}
    </code>
  );
}

function Step({ n, title, children, open }: { n: number; title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-2xl border border-[#F0E2D8] bg-white open:shadow-[0_18px_40px_-28px_rgba(120,50,20,0.4)]">
      <summary className="flex cursor-pointer list-none items-center gap-4 p-5 [&::-webkit-details-marker]:hidden" data-testid={`toggle-step-${n}`}>
        <span className="h-9 w-9 shrink-0 rounded-full bg-[#2A1A14] text-white font-bold flex items-center justify-center text-sm">{n}</span>
        <span className="flex-1 font-bold text-[17px] leading-snug">{title}</span>
        <ChevronDown className="h-4 w-4 text-[#A08B80] transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-5 pb-6 pl-[4.25rem] text-[15px] leading-relaxed text-[#4A342A] space-y-3">{children}</div>
    </details>
  );
}

export default function AuthSetup() {
  const providers = useGetAuthProviders({ query: { queryKey: getGetAuthProvidersQueryKey(), retry: 1 } });
  const data = providers.data as AuthProviders | undefined;
  const origin = window.location.origin;
  const authDomain = data?.firebase?.authDomain ?? "TEN-DU-AN.firebaseapp.com";

  return (
    <AuthShell
      topRight={<Link href="/login" className="font-semibold text-[#EE4D2D] hover:underline" data-testid="link-back-login">Về trang đăng nhập</Link>}
      aside={
        <div className="sticky top-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#EE4D2D]">Dành cho quản trị viên</p>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight">Bật đăng nhập Google, Facebook, SMS và Zalo</h1>
          <p className="text-[#6B5348] leading-relaxed">
            Làm lần lượt từ trên xuống. Bạn chưa cần có sẵn dịch vụ nào. Email/mật khẩu luôn hoạt động trong lúc cấu hình.
          </p>
        </div>
      }
    >
      <div className="space-y-5 lg:max-w-none">
        <div className="lg:hidden">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#EE4D2D]">Dành cho quản trị viên</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Cấu hình đăng nhập</h1>
        </div>

        <div className="rounded-2xl border border-[#F0E2D8] bg-white p-5" data-testid="section-provider-status">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Trạng thái hiện tại trên máy chủ</h2>
            <button onClick={() => void providers.refetch()} className="text-sm font-semibold text-[#EE4D2D] inline-flex items-center gap-1" data-testid="button-refresh-status">
              <RotateCw className={`h-3.5 w-3.5 ${providers.isFetching ? "animate-spin" : ""}`} /> Kiểm tra lại
            </button>
          </div>
          <div className="mt-3 grid sm:grid-cols-2 gap-2">
            {providers.isLoading ? (
              [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl bg-[#F5ECE5]" />)
            ) : providers.isError || !data ? (
              <div className="sm:col-span-2 flex gap-2 rounded-xl bg-[#FFF3EE] border border-[#F5C9BC] p-3 text-sm text-[#9A3412]">
                <AlertTriangle className="h-4 w-4 mt-0.5" /> Không đọc được trạng thái từ máy chủ. Kiểm tra API server đang chạy rồi bấm Kiểm tra lại.
              </div>
            ) : (
              (["google", "facebook", "phone", "zalo"] as ProviderKey[]).map((k) => {
                const on = data[k].enabled && (k === "zalo" || !!data.firebase);
                return (
                  <div key={k} className="flex items-start gap-3 rounded-xl border border-[#F0E2D8] p-3" data-testid={`status-provider-${k}`}>
                    <ProviderIcon p={k} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">{PROVIDER_META[k].label}</p>
                      <p className="text-xs text-[#8A7166]">{data[k].message || (on ? "Sẵn sàng" : "Chưa cấu hình")}</p>
                    </div>
                    {on ? <CheckCircle2 className="h-4 w-4 text-[#2F855A]" /> : <CircleDashed className="h-4 w-4 text-[#B39B8F]" />}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#2A1A14] text-[#F6E7DE] p-5 text-sm leading-relaxed">
          <p className="font-bold text-white flex items-center gap-2"><KeyRound className="h-4 w-4" /> Nguyên tắc về bí mật</p>
          <p className="mt-1.5">
            Mọi khoá bí mật chỉ nhập vào mục <strong className="text-white">Secrets</strong> của Replit (biểu tượng ổ khoá ở thanh công cụ). Không dán vào trang web, không gửi qua chat, không gửi cho ai. Trang này không bao giờ hỏi bạn khoá.
          </p>
        </div>

        <Step n={1} title="Tạo dự án Firebase" open>
          <p>Mở <Doc href="https://console.firebase.google.com/">Firebase Console</Doc>, bấm Add project, đặt tên (ví dụ shopeecash-auth). Có thể tắt Google Analytics.</p>
          <p>Trong dự án: Project settings, mục Your apps, bấm biểu tượng Web để đăng ký một ứng dụng web. Firebase hiển thị <code>apiKey</code>, <code>authDomain</code>, <code>projectId</code>. Ba giá trị này là công khai.</p>
          <p>Thêm vào Replit Secrets (hoặc biến môi trường): <Env name="FIREBASE_PROJECT_ID" />, <Env name="FIREBASE_WEB_API_KEY" />, <Env name="FIREBASE_AUTH_DOMAIN" />.</p>
          <p>Vào Project settings, Service accounts, bấm Generate new private key. Mở file JSON tải về, sao chép toàn bộ nội dung vào Secret <Env name="FIREBASE_SERVICE_ACCOUNT" secret />. Sau đó xoá file khỏi máy.</p>
        </Step>

        <Step n={2} title="Thêm tên miền được phép">
          <p>Authentication, Settings, <strong>Authorized domains</strong>: thêm tên miền đã xác minh mà người dùng truy cập. Tên miền bạn đang xem lúc này là <code className="font-mono">{new URL(origin).host}</code>; tên miền khi xuất bản có thể khác, hãy thêm cả hai.</p>
          <p>Đặt <Env name="AUTH_PUBLIC_ORIGIN" /> bằng địa chỉ đầy đủ của tên miền chính, dạng <code className="font-mono">https://ten-mien-da-xac-minh</code>, không có dấu / ở cuối.</p>
        </Step>

        <Step n={3} title="Bật đăng nhập Google">
          <p>Authentication, Sign-in method, Add new provider, chọn <strong>Google</strong>, bật Enable, chọn email hỗ trợ, Save. Không cần khoá riêng.</p>
          <p>Đặt <Env name="AUTH_GOOGLE_ENABLED" /> = <code>true</code>. <Doc href="https://firebase.google.com/docs/auth/web/google-signin">Tài liệu Google</Doc></p>
        </Step>

        <Step n={4} title="Bật đăng nhập Facebook">
          <p>Tạo ứng dụng tại <Doc href="https://developers.facebook.com/apps/">Meta for Developers</Doc>, loại Consumer, thêm sản phẩm Facebook Login. Lấy App ID và App Secret ở App settings, Basic.</p>
          <p>Trong Firebase: Sign-in method, <strong>Facebook</strong>, dán App ID và App Secret ngay trong Firebase Console. App Secret không bao giờ đặt ở frontend hay ở ứng dụng này.</p>
          <p>Sao chép OAuth redirect URI mà Firebase hiển thị (dạng <code className="font-mono break-all">https://{authDomain}/__/auth/handler</code>) vào Facebook Login, Settings, Valid OAuth Redirect URIs. Chuyển ứng dụng Meta sang chế độ Live để người ngoài dùng được.</p>
          <p>Đặt <Env name="AUTH_FACEBOOK_ENABLED" /> = <code>true</code>. <Doc href="https://firebase.google.com/docs/auth/web/facebook-login">Tài liệu Facebook</Doc></p>
        </Step>

        <Step n={5} title="Bật đăng nhập bằng số điện thoại (SMS)">
          <p>Sign-in method, <strong>Phone</strong>, Enable. Gửi SMS thật yêu cầu dự án dùng gói <strong>Blaze</strong> (trả theo dùng, cần thẻ thanh toán). Mỗi SMS sang Việt Nam bị tính phí theo <Doc href="https://firebase.google.com/pricing">bảng giá Firebase</Doc>; nên đặt cảnh báo ngân sách trong Google Cloud Billing.</p>
          <p>Authentication, Settings, <strong>SMS region policy</strong>: chọn Allow và chỉ giữ Việt Nam (VN) để chặn lạm dụng SMS sang nước khác.</p>
          <p>Có thể thêm số thử nghiệm ở Phone numbers for testing để kiểm tra mà không tốn phí; số này không nhận SMS thật.</p>
          <p>Đặt <Env name="AUTH_PHONE_ENABLED" /> = <code>true</code>. <Doc href="https://firebase.google.com/docs/auth/web/phone-auth">Tài liệu Phone Auth</Doc></p>
        </Step>

        <Step n={6} title="Bật đăng nhập Zalo (Social API, OAuth v4)">
          <p>Tạo ứng dụng tại <Doc href="https://developers.zalo.me/">Zalo for Developers</Doc>. Trong mục Đăng nhập (Social API), khai báo Callback URL:</p>
          <p><code className="block rounded-lg bg-[#F5ECE5] px-3 py-2 font-mono text-[13px] break-all">{"{AUTH_PUBLIC_ORIGIN}"}/api/auth/zalo/callback</code></p>
          <p>Lưu ý: dùng đúng giá trị <Env name="AUTH_PUBLIC_ORIGIN" /> đã đặt ở bước 2, khớp từng ký tự.</p>
          <p>Lấy App ID và Secret key: đặt <Env name="ZALO_APP_ID" /> và Secret <Env name="ZALO_APP_SECRET" secret />. <Doc href="https://developers.zalo.me/docs/social-api/tham-khao/user-access-token-v4">Tài liệu OAuth v4</Doc></p>
          <div className="rounded-xl border border-[#D6E4FF] bg-[#F3F7FF] p-3 text-sm text-[#1E3A8A]">
            Đăng nhập Zalo khác với ZNS (Zalo Notification Service). Đăng nhập Zalo miễn phí và chỉ xác thực người dùng; ZNS là dịch vụ gửi tin nhắn trả phí, cần Official Account và không dùng để đăng nhập. Ứng dụng này không gửi ZNS hay SMS qua Zalo.
          </div>
        </Step>

        <Step n={7} title="Khởi động lại và kiểm tra">
          <p>Sau khi thêm Secrets, khởi động lại API server. Quay lại trang này và bấm Kiểm tra lại: mỗi phương thức phải chuyển sang Sẵn sàng.</p>
          <p>Thử đăng nhập bằng tài khoản thật. Người dùng cũ nên đăng nhập bằng email/mật khẩu rồi vào <Link href="/account/security" className="font-semibold text-[#EE4D2D] hover:underline">Bảo mật tài khoản</Link> để liên kết, tránh tạo tài khoản trùng.</p>
        </Step>

        <details className="rounded-2xl border border-dashed border-[#E3D3C8] bg-[#FFFAF6] p-5 text-sm">
          <summary className="cursor-pointer font-bold" data-testid="toggle-env-summary">Tóm tắt biến môi trường</summary>
          <ul className="mt-3 space-y-1.5">
            <li><Env name="FIREBASE_PROJECT_ID" /> <Env name="FIREBASE_WEB_API_KEY" /> <Env name="FIREBASE_AUTH_DOMAIN" /></li>
            <li><Env name="FIREBASE_SERVICE_ACCOUNT" secret /> nội dung JSON service account</li>
            <li><Env name="AUTH_GOOGLE_ENABLED" /> <Env name="AUTH_FACEBOOK_ENABLED" /> <Env name="AUTH_PHONE_ENABLED" /> đặt bằng true</li>
            <li><Env name="ZALO_APP_ID" /> <Env name="ZALO_APP_SECRET" secret /></li>
            <li><Env name="AUTH_PUBLIC_ORIGIN" /> dạng https://ten-mien-da-xac-minh</li>
          </ul>
          <p className="mt-3 text-[#8A7166]">Biến có biểu tượng ổ khoá là bí mật: chỉ đặt trong Replit Secrets.</p>
        </details>
      </div>
    </AuthShell>
  );
}
