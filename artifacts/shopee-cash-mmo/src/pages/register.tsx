import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuthRegister } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, ShoppingBag, Store, Phone, Mail, Lock, User, Tag, Check } from "lucide-react";
import { Link } from "wouter";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"shopper" | "seller">("shopper");
  const [referralCode, setReferralCode] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();

  // Pre-fill referral code from URL ?ref=CODE
  useEffect(() => {
    const params = new URLSearchParams(search);
    const ref = params.get("ref");
    if (ref) setReferralCode(ref.toUpperCase());
  }, [search]);

  function validatePhone(val: string): boolean {
    const digits = val.replace(/\D/g, "");
    if (!digits) { setPhoneError("Vui lòng nhập số điện thoại"); return false; }
    if (digits.length !== 10 || !digits.startsWith("0")) {
      setPhoneError("SĐT không hợp lệ (10 chữ số, bắt đầu 0)");
      return false;
    }
    setPhoneError("");
    return true;
  }

  const registerMutation = useAuthRegister({
    mutation: {
      onSuccess: (data) => {
        login(data.token);
        toast({ title: "Đăng ký thành công!", description: `Chào mừng ${data.user.name} đến với ShopCash!` });
        setLocation(data.user.role === "seller" ? "/seller" : "/");
      },
      onError: (error: any) => {
        toast({ title: "Đăng ký thất bại", description: error?.message || "Vui lòng kiểm tra lại thông tin.", variant: "destructive" });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name) return;
    if (role === "shopper" && !validatePhone(phone)) return;

    registerMutation.mutate({
      data: {
        name,
        email,
        password,
        role,
        ...(referralCode ? { referralCode } : {}),
      } as any,
    }, {
      // pass phone via extra body field — mutate sends to API
    });

    // We need to pass phone — the generated hook doesn't support extra fields.
    // Directly call fetch instead for full control.
  };

  // Use direct fetch since Orval hook may not support extra body fields
  const handleSubmitDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name) return;
    if (role === "shopper" && !validatePhone(phone)) return;

    const body: any = { name, email, password, role };
    if (phone) body.phone = phone;
    if (referralCode) body.referralCode = referralCode;

    try {
      registerMutation.reset?.();
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Đăng ký thất bại", description: data.message || "Vui lòng kiểm tra lại thông tin.", variant: "destructive" });
        return;
      }
      login(data.token);
      toast({ title: "Đăng ký thành công!", description: `Chào mừng ${data.user.name} đến với ShopCash!` });
      setLocation(data.user.role === "seller" ? "/seller" : "/");
    } catch {
      toast({ title: "Lỗi kết nối", description: "Không thể kết nối máy chủ. Thử lại sau.", variant: "destructive" });
    }
  };

  const [isPending, setIsPending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name) return;
    if (role === "shopper" && !validatePhone(phone)) return;

    setIsPending(true);
    const body: any = { name, email, password, role };
    if (phone) body.phone = phone;
    if (referralCode) body.referralCode = referralCode;

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Đăng ký thất bại", description: data.message || "Vui lòng kiểm tra lại.", variant: "destructive" });
        return;
      }
      login(data.token);
      toast({ title: "Đăng ký thành công!", description: `Chào mừng ${data.user.name}!` });
      setLocation(data.user.role === "seller" ? "/seller" : "/");
    } catch {
      toast({ title: "Lỗi kết nối", variant: "destructive" });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-gradient-to-br from-orange-50 to-amber-50">
      <header className="bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-black text-lg text-orange-500">
          <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center">
            <span className="text-white font-black text-sm">S</span>
          </div>
          <span>Shop<span className="text-gray-800">Cash</span></span>
        </Link>
        <nav className="hidden sm:flex items-center gap-5 text-sm text-gray-500">
          <Link href="/" className="hover:text-orange-500 transition-colors">Trang chủ</Link>
          <Link href="/affiliate" className="hover:text-orange-500 transition-colors">Hoàn tiền</Link>
          <Link href="/huong-dan" className="hover:text-orange-500 transition-colors">Hướng dẫn</Link>
          <Link href="/ho-tro" className="hover:text-orange-500 transition-colors">Hỗ trợ</Link>
        </nav>
        <Link href="/login" className="text-sm font-semibold text-orange-500 hover:underline">Đăng nhập →</Link>
      </header>
      <div className="flex-1 flex items-center justify-center p-4 py-8">
      <Card className="w-full max-w-md shadow-xl border-orange-100">
        <CardHeader className="space-y-1 text-center pb-4">
          <div className="w-14 h-14 rounded-2xl bg-orange-500 flex items-center justify-center mx-auto mb-4 shadow-md">
            <span className="text-white font-black text-3xl">S</span>
          </div>
          <CardTitle className="text-2xl font-extrabold tracking-tight">Tạo tài khoản</CardTitle>
          <CardDescription>Kiếm tiền hoàn từ Shopee · Lazada · TikTok</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {/* Role picker */}
            <div className="space-y-2">
              <Label className="text-xs text-gray-500 uppercase tracking-wide">Bạn là ai?</Label>
              <RadioGroup defaultValue="shopper" onValueChange={(v) => setRole(v as "shopper" | "seller")} className="grid grid-cols-2 gap-3">
                {[
                  { value: "shopper", icon: ShoppingBag, label: "Người mua", desc: "Nhận hoàn tiền" },
                  { value: "seller", icon: Store, label: "Người bán", desc: "Tăng doanh số" },
                ].map(({ value, icon: Icon, label, desc }) => (
                  <div key={value}>
                    <RadioGroupItem value={value} id={`role-${value}`} className="peer sr-only" />
                    <Label htmlFor={`role-${value}`} className="flex flex-col items-center gap-1 rounded-xl border-2 border-muted bg-white p-3 hover:border-orange-200 peer-data-[state=checked]:border-orange-500 peer-data-[state=checked]:bg-orange-50 cursor-pointer transition-all">
                      <Icon className="h-5 w-5 text-gray-600 peer-data-[state=checked]:text-orange-500" />
                      <span className="font-semibold text-sm">{label}</span>
                      <span className="text-xs text-gray-400">{desc}</span>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            {/* Name */}
            <div className="space-y-1.5">
              <Label htmlFor="name">Họ và tên</Label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input id="name" placeholder="Nguyễn Văn A" value={name} onChange={(e) => setName(e.target.value)} required className="pl-9 h-11" />
              </div>
            </div>

            {/* Phone — required for shopper */}
            {role === "shopper" && (
              <div className="space-y-1.5">
                <Label htmlFor="phone">
                  Số điện thoại <span className="text-orange-500">*</span>
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="0912 345 678"
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value); if (phoneError) validatePhone(e.target.value); }}
                    onBlur={() => phone && validatePhone(phone)}
                    className={`pl-9 h-11 ${phoneError ? "border-red-300 focus-visible:ring-red-300" : ""}`}
                  />
                  {phone && !phoneError && <Check className="absolute right-3 top-3 h-4 w-4 text-green-500" />}
                </div>
                {phoneError ? (
                  <p className="text-xs text-red-500">{phoneError}</p>
                ) : (
                  <p className="text-xs text-gray-400">SĐT dùng để nhận tiền hoàn — cả gia đình có thể dùng chung</p>
                )}
              </div>
            )}

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input id="email" type="email" placeholder="m@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required className="pl-9 h-11" />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <Label htmlFor="password">Mật khẩu</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input id="password" type="password" placeholder="Tối thiểu 6 ký tự" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="pl-9 h-11" />
              </div>
            </div>

            {/* Referral code */}
            <div className="space-y-1.5">
              <Label htmlFor="ref">
                Mã giới thiệu <span className="text-gray-400 font-normal">(không bắt buộc)</span>
              </Label>
              <div className="relative">
                <Tag className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  id="ref"
                  placeholder="VD: AB12CD34"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  className="pl-9 h-11 uppercase font-mono tracking-widest"
                />
              </div>
              {referralCode && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <Check className="h-3 w-3" /> Bạn được giới thiệu bởi thành viên SCM
                </p>
              )}
            </div>

            <Button type="submit" className="w-full h-12 text-base font-bold bg-orange-500 hover:bg-orange-600 mt-2" disabled={isPending}>
              {isPending ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang xử lý...</> : "Đăng ký ngay"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col gap-3 text-center pt-2">
          <p className="text-xs text-gray-400 leading-relaxed">
            Bằng cách đăng ký, bạn đồng ý với <span className="text-orange-500 cursor-pointer hover:underline">Điều khoản dịch vụ</span> của SCM
          </p>
          <p className="text-sm text-gray-500">
            Đã có tài khoản?{" "}
            <Link href="/login" className="text-orange-500 hover:underline font-semibold">Đăng nhập</Link>
          </p>
        </CardFooter>
      </Card>
      </div>
    </div>
  );
}
