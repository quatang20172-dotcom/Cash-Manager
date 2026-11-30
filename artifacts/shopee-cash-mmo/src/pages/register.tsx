import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuthRegister, type AuthResponse } from "@workspace/api-client-react";
import { Loader2, ShoppingBag, Store, Phone, Mail, User, Tag, Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, AuthCard, Divider, InlineError } from "@/components/auth/AuthShell";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { SocialAuthPanel, type AuthExtras } from "@/components/auth/SocialAuthPanel";
import { describeAuthError, roleHome } from "@/lib/auth-errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Role = "shopper" | "seller";

function passwordStrength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

export default function Register() {
  const [role, setRole] = useState<Role>("shopper");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(() =>
    (new URLSearchParams(window.location.search).get("ref") ?? "").toUpperCase().slice(0, 40),
  );
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const finish = (res: AuthResponse) => {
    login(res.token);
    toast({ title: "Tạo tài khoản thành công", description: `Chào mừng ${res.user.name} đến với ShopCash.` });
    setLocation(roleHome(res.user.role));
  };

  const registerMutation = useAuthRegister({
    mutation: { onSuccess: finish, onError: (e) => setError(describeAuthError(e, "Không tạo được tài khoản. Kiểm tra lại thông tin.")) },
  });

  const phoneDigits = phone.replace(/\D/g, "");
  const errs = {
    name: name.trim().length < 2 ? "Họ tên cần ít nhất 2 ký tự." : null,
    email: !EMAIL_RE.test(email.trim()) ? "Vui lòng nhập email hợp lệ." : null,
    phone:
      role === "shopper" && !(phoneDigits.length === 10 && phoneDigits.startsWith("0"))
        ? "SĐT gồm 10 chữ số, bắt đầu bằng 0."
        : null,
    password: password.length < 8 ? "Mật khẩu cần tối thiểu 8 ký tự." : password.length > 128 ? "Mật khẩu tối đa 128 ký tự." : null,
  };
  const show = (k: keyof typeof errs) => (touched ? errs[k] : null);

  const socialExtras = (): AuthExtras | string => {
    if (name.trim() && name.trim().length < 2) return "Họ tên cần ít nhất 2 ký tự.";
    return { role, ...(name.trim() ? { name: name.trim() } : {}), ...(referralCode ? { referralCode } : {}) };
  };

  const strength = passwordStrength(password);
  const strengthLabel = ["Quá ngắn", "Tạm được", "Khá", "Mạnh", "Rất mạnh"][strength];

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (Object.values(errs).some(Boolean)) return;
    registerMutation.mutate({
      data: {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        ...(phoneDigits ? { phone: phoneDigits } : {}),
        ...(referralCode ? { referralCode } : {}),
      },
    });
  };

  return (
    <AuthShell
      topRight={
        <Link href="/login" className="font-semibold text-[#EE4D2D] hover:underline" data-testid="link-login-top">
          Đăng nhập
        </Link>
      }
    >
      <AuthCard>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#EE4D2D]">Tạo tài khoản</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Bắt đầu nhận hoàn tiền</h1>
        <p className="mt-1.5 text-sm text-[#8A7166]">Shopee, Lazada, TikTok Shop. Miễn phí, rút về ví hoặc ngân hàng.</p>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold mb-2">Bạn dùng ShopCash để</legend>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
            {([
              { v: "shopper", icon: ShoppingBag, t: "Mua sắm", d: "Nhận hoàn tiền" },
              { v: "seller", icon: Store, t: "Bán hàng", d: "Tăng doanh số" },
            ] as const).map(({ v, icon: Icon, t, d }) => {
              const on = role === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setRole(v)}
                  data-testid={`radio-role-${v}`}
                  className={`text-left rounded-xl border-2 p-3.5 transition-all ${on ? "border-[#EE4D2D] bg-[#FFF4EF]" : "border-[#EFE3DA] bg-white hover:border-[#E8C5B5]"}`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className={`h-5 w-5 ${on ? "text-[#EE4D2D]" : "text-[#8A7166]"}`} />
                    <span className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${on ? "border-[#EE4D2D] bg-[#EE4D2D]" : "border-[#D9C6BA]"}`}>
                      {on && <Check className="h-2.5 w-2.5 text-white" strokeWidth={4} />}
                    </span>
                  </div>
                  <p className="mt-2 font-bold text-sm">{t}</p>
                  <p className="text-xs text-[#8A7166]">{d}</p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-4 grid gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="name" className="font-semibold">Họ và tên</Label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B39B8F]" />
              <Input id="name" name="name" autoComplete="name" placeholder="Nguyễn Thu Hà" value={name} maxLength={100}
                onChange={(e) => setName(e.target.value)} data-testid="input-name"
                className={`h-12 pl-10 rounded-xl bg-[#FFFCFA] border-[#EADBD0] ${show("name") ? "border-[#E06A4E]" : ""}`} />
            </div>
            {show("name") && <p className="text-xs text-[#C2410C]">{errs.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ref" className="font-semibold">
              Mã giới thiệu <span className="font-normal text-[#A08B80]">(không bắt buộc)</span>
            </Label>
            <div className="relative">
              <Tag className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B39B8F]" />
              <Input id="ref" name="ref" autoComplete="off" placeholder="VD: AB12CD34" value={referralCode} maxLength={40}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase().replace(/\s/g, ""))} data-testid="input-referral"
                className="h-12 pl-10 rounded-xl bg-[#FFFCFA] border-[#EADBD0] font-mono tracking-widest uppercase" />
            </div>
            {referralCode && <p className="text-xs text-[#256029] flex items-center gap-1"><Check className="h-3 w-3" /> Mã sẽ được ghi nhận khi tạo tài khoản.</p>}
          </div>
        </div>

        <p className="mt-6 text-sm font-semibold">Đăng ký nhanh</p>
        <p className="text-xs text-[#8A7166] mb-3">Dùng vai trò, họ tên và mã giới thiệu ở trên. Không cần email nếu dùng số điện thoại.</p>
        <SocialAuthPanel intent="register" getExtras={socialExtras} onAuthed={finish} />

        <Divider label="hoặc dùng email" />

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {role === "shopper" && (
            <div className="space-y-1.5">
              <Label htmlFor="phone" className="font-semibold">Số điện thoại nhận hoàn tiền</Label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B39B8F]" />
                <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="0912 345 678" value={phone}
                  onChange={(e) => setPhone(e.target.value)} data-testid="input-phone"
                  className={`h-12 pl-10 rounded-xl bg-[#FFFCFA] border-[#EADBD0] ${show("phone") ? "border-[#E06A4E]" : ""}`} />
              </div>
              <p className={`text-xs ${show("phone") ? "text-[#C2410C]" : "text-[#A08B80]"}`}>{show("phone") ?? "Dùng để đối soát tiền hoàn cho đơn hàng của bạn."}</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="font-semibold">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B39B8F]" />
              <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="ten@email.com" value={email}
                onChange={(e) => setEmail(e.target.value)} data-testid="input-email"
                className={`h-12 pl-10 rounded-xl bg-[#FFFCFA] border-[#EADBD0] ${show("email") ? "border-[#E06A4E]" : ""}`} />
            </div>
            {show("email") && <p className="text-xs text-[#C2410C]">{errs.email}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="font-semibold">Mật khẩu</Label>
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự" invalid={!!show("password")} describedBy="pw-hint" />
            <div className="flex items-center gap-2" id="pw-hint">
              <div className="flex gap-1 flex-1">
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${password && strength >= i ? (strength <= 1 ? "bg-[#F59E0B]" : "bg-[#EE4D2D]") : "bg-[#F0E2D8]"}`} />
                ))}
              </div>
              <span className={`text-xs ${show("password") ? "text-[#C2410C]" : "text-[#A08B80]"}`}>
                {show("password") ?? (password ? strengthLabel : "Tối thiểu 8 ký tự")}
              </span>
            </div>
          </div>

          {error && <InlineError message={error} />}

          <Button type="submit" disabled={registerMutation.isPending} data-testid="button-register"
            className="w-full h-12 rounded-xl text-base font-bold bg-[#EE4D2D] hover:bg-[#d8401f] shadow-[0_10px_24px_-12px_rgba(238,77,45,0.9)]">
            {registerMutation.isPending ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Đang tạo tài khoản...</> : "Tạo tài khoản"}
          </Button>
        </form>

        <p className="mt-5 text-xs text-center text-[#A08B80] leading-relaxed">
          Khi đăng ký, bạn đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của ShopCash.
        </p>
        <p className="mt-3 text-sm text-center text-[#8A7166]">
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-semibold text-[#EE4D2D] hover:underline" data-testid="link-login">Đăng nhập</Link>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
