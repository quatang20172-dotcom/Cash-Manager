import type { ReactNode } from "react";
import { Link } from "wouter";
import { ShieldCheck, Wallet, Users } from "lucide-react";

export function BrandMark({ size = "md" }: { size?: "md" | "lg" }) {
  const s = size === "lg" ? "w-11 h-11 text-xl" : "w-8 h-8 text-sm";
  return (
    <div className={`${s} rounded-xl bg-[#EE4D2D] flex items-center justify-center shadow-[0_6px_16px_-6px_rgba(238,77,45,0.7)]`}>
      <span className="text-white font-extrabold">S</span>
    </div>
  );
}

export function AuthShell({
  children,
  aside,
  topRight,
}: {
  children: ReactNode;
  aside?: ReactNode;
  topRight?: ReactNode;
}) {
  return (
    <div
      className="min-h-[100dvh] flex flex-col bg-[#FBF6F1] text-[#2A1A14]"
      style={{ fontFamily: "'Be Vietnam Pro', system-ui, sans-serif" }}
    >
      <header className="px-5 sm:px-8 py-4 flex items-center justify-between">
        <Link href="/" data-testid="link-home" className="flex items-center gap-2.5 font-extrabold text-lg tracking-tight">
          <BrandMark />
          <span>
            <span className="text-[#EE4D2D]">Shop</span>
            <span className="text-[#2A1A14]">Cash</span>
          </span>
        </Link>
        <div className="text-sm">{topRight}</div>
      </header>

      <main className="flex-1 grid lg:grid-cols-[1fr_minmax(0,560px)] gap-0 lg:gap-10 px-4 sm:px-8 pb-10 max-w-6xl w-full mx-auto items-start">
        <aside className="hidden lg:flex flex-col justify-center pt-16 pr-6 animate-in fade-in slide-in-from-left-4 duration-700">
          {aside ?? <DefaultAside />}
        </aside>
        <section className="w-full pt-2 lg:pt-8 animate-in fade-in slide-in-from-bottom-3 duration-500">{children}</section>
      </main>
    </div>
  );
}

function DefaultAside() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#EE4D2D]">Ví hoàn tiền của bạn</p>
        <h2 className="mt-3 text-4xl xl:text-5xl font-extrabold leading-[1.05] tracking-tight">
          Mua sắm như thường.
          <br />
          <span className="text-[#EE4D2D]">Tiền về</span> ví riêng.
        </h2>
        <p className="mt-4 text-[#6B5348] max-w-sm leading-relaxed">
          Đổi cách đăng nhập không làm mất số dư. Mọi phương thức đều dẫn về cùng một ví khi bạn liên kết chúng.
        </p>
      </div>
      <ul className="space-y-4 max-w-sm">
        {[
          { icon: Wallet, t: "Số dư gắn với tài khoản", d: "Không gắn với Google, Facebook hay số điện thoại." },
          { icon: ShieldCheck, t: "Mật khẩu cũ vẫn dùng được", d: "Bạn không phải đặt lại gì cả." },
          { icon: Users, t: "Mã giới thiệu được giữ", d: "Đăng ký bằng phương thức nào cũng ghi nhận." },
        ].map(({ icon: Icon, t, d }) => (
          <li key={t} className="flex gap-3">
            <div className="w-9 h-9 shrink-0 rounded-lg bg-white border border-[#F0E2D8] flex items-center justify-center">
              <Icon className="w-4 h-4 text-[#EE4D2D]" />
            </div>
            <div>
              <p className="font-semibold text-sm">{t}</p>
              <p className="text-sm text-[#8A7166]">{d}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-[#F0E2D8] shadow-[0_24px_60px_-30px_rgba(120,50,20,0.35)] p-6 sm:p-8">
      {children}
    </div>
  );
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 my-6 text-xs text-[#A08B80] uppercase tracking-wider">
      <span className="h-px flex-1 bg-[#F0E2D8]" />
      {label}
      <span className="h-px flex-1 bg-[#F0E2D8]" />
    </div>
  );
}

export function InlineError({ message, testId }: { message: string; testId?: string }) {
  return (
    <div
      role="alert"
      data-testid={testId ?? "text-auth-error"}
      className="rounded-xl border border-[#F5C9BC] bg-[#FFF3EE] px-4 py-3 text-sm text-[#9A3412] leading-relaxed"
    >
      {message}
    </div>
  );
}
