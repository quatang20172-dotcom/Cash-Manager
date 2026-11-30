import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuthLogin, useAuthExchange, type AuthResponse } from "@workspace/api-client-react";
import { Loader2, Mail } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, AuthCard, Divider, InlineError } from "@/components/auth/AuthShell";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { SocialAuthPanel, ZALO_INTENT_KEY } from "@/components/auth/SocialAuthPanel";
import { describeAuthError, describeZaloError, roleHome } from "@/lib/auth-errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const consumed = useRef(false);

  const [ref] = useState(() => new URLSearchParams(window.location.search).get("ref") ?? "");

  const finish = (res: AuthResponse, title = "Đăng nhập thành công") => {
    login(res.token);
    toast({ title, description: `Chào mừng trở lại, ${res.user.name}.` });
    setLocation(roleHome(res.user.role));
  };

  const loginMutation = useAuthLogin({
    mutation: {
      onSuccess: (res) => finish(res),
      onError: (e) => setError(describeAuthError(e, "Email hoặc mật khẩu chưa đúng.")),
    },
  });
  const exchange = useAuthExchange();
  const exchangeRef = useRef(exchange.mutate);
  exchangeRef.current = exchange.mutate;

  // Consume Zalo callback result exactly once; scrub URL before any request.
  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("auth_code");
    const authError = params.get("auth_error");
    if (!code && !authError) return;
    params.delete("auth_code");
    params.delete("auth_error");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
    const intent = sessionStorage.getItem(ZALO_INTENT_KEY());
    sessionStorage.removeItem(ZALO_INTENT_KEY());

    if (authError) {
      setError(describeZaloError(authError));
      return;
    }
    if (!code || code.length < 32 || code.length > 128) {
      setError("Mã đăng nhập Zalo không hợp lệ. Vui lòng thử lại.");
      return;
    }
    exchangeRef.current(
      { data: { code } },
      {
        onSuccess: (res) => {
          if (intent === "link") {
            login(res.token);
            toast({ title: "Đã liên kết Zalo", description: "Bạn có thể đăng nhập bằng Zalo từ lần sau." });
            setLocation("/account/security");
            return;
          }
          finish(res, intent === "register" ? "Tạo tài khoản thành công" : "Đăng nhập thành công");
        },
        onError: (e) => setError(describeAuthError(e, "Mã đăng nhập Zalo đã hết hạn hoặc đã được dùng.")),
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emailInvalid = touched && !EMAIL_RE.test(email.trim());
  const passwordInvalid = touched && !password;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (!EMAIL_RE.test(email.trim()) || !password) return;
    loginMutation.mutate({ data: { email: email.trim(), password } });
  };

  const registerHref = ref ? `/register?ref=${encodeURIComponent(ref)}` : "/register";

  if (exchange.isPending) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="py-10 text-center" data-testid="status-zalo-exchange">
            <Loader2 className="h-8 w-8 animate-spin text-[#0068FF] mx-auto" />
            <p className="mt-4 font-semibold">Đang hoàn tất đăng nhập Zalo</p>
            <p className="text-sm text-[#8A7166] mt-1">Giữ trang này mở trong giây lát.</p>
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      topRight={
        <Link href={registerHref} className="font-semibold text-[#EE4D2D] hover:underline" data-testid="link-register-top">
          Tạo tài khoản
        </Link>
      }
    >
      <AuthCard>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#EE4D2D]">Đăng nhập</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Chào mừng trở lại</h1>
        <p className="mt-1.5 text-sm text-[#8A7166]">Số dư và lịch sử hoàn tiền của bạn vẫn nguyên ở đây.</p>

        <div className="mt-6">
          <SocialAuthPanel intent="login" onAuthed={(res) => finish(res)} />
        </div>

        <Divider label="hoặc dùng email" />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email" className="font-semibold">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B39B8F]" />
              <Input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="username email"
                placeholder="ten@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={emailInvalid || undefined}
                data-testid="input-email"
                className={`h-12 pl-10 rounded-xl bg-[#FFFCFA] border-[#EADBD0] ${emailInvalid ? "border-[#E06A4E]" : ""}`}
              />
            </div>
            {emailInvalid && <p className="text-xs text-[#C2410C]">Vui lòng nhập email hợp lệ.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="font-semibold">Mật khẩu</Label>
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" invalid={passwordInvalid} />
            {passwordInvalid && <p className="text-xs text-[#C2410C]">Vui lòng nhập mật khẩu.</p>}
          </div>

          {error && <InlineError message={error} />}

          <Button
            type="submit"
            disabled={loginMutation.isPending}
            data-testid="button-login"
            className="w-full h-12 rounded-xl text-base font-bold bg-[#EE4D2D] hover:bg-[#d8401f] shadow-[0_10px_24px_-12px_rgba(238,77,45,0.9)]"
          >
            {loginMutation.isPending ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Đang đăng nhập...</> : "Đăng nhập"}
          </Button>
        </form>

        <p className="mt-6 text-sm text-center text-[#8A7166]">
          Chưa có tài khoản?{" "}
          <Link href={registerHref} className="font-semibold text-[#EE4D2D] hover:underline" data-testid="link-register">
            Đăng ký miễn phí
          </Link>
        </p>
      </AuthCard>
      <p className="mt-4 text-center text-xs text-[#A08B80]">
        Quản trị viên: <Link href="/auth/setup" className="underline hover:text-[#EE4D2D]" data-testid="link-setup-footer">hướng dẫn cấu hình đăng nhập</Link>
      </p>
    </AuthShell>
  );
}
