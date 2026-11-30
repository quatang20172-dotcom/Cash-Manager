import { useState } from "react";
import { useLocation } from "wouter";
import { useAuthLogin } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { Link } from "wouter";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const loginMutation = useAuthLogin({
    mutation: {
      onSuccess: (data) => {
        login(data.token);
        toast({
          title: "Đăng nhập thành công",
          description: `Chào mừng trở lại, ${data.user.name}!`,
        });
        setLocation(data.user.role === "admin" ? "/admin" : data.user.role === "seller" ? "/seller" : "/");
      },
      onError: (error: any) => {
        toast({
          title: "Đăng nhập thất bại",
          description: error?.message || "Vui lòng kiểm tra lại email và mật khẩu.",
          variant: "destructive",
        });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    loginMutation.mutate({ data: { email, password } });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-muted/30">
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
        <Link href="/register" className="text-sm font-semibold text-orange-500 hover:underline">Đăng ký ngay →</Link>
      </header>
      <div className="flex-1 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl border-primary/10">
        <CardHeader className="space-y-1 text-center pb-8">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center mx-auto mb-4">
            <span className="text-primary-foreground font-bold text-2xl">S</span>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Đăng nhập</CardTitle>
          <CardDescription className="text-muted-foreground">
            Nhập email và mật khẩu để truy cập tài khoản ShopCash
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Mật khẩu</Label>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold mt-4"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                "Đăng nhập"
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 text-center">
          <div className="text-sm text-muted-foreground">
            Chưa có tài khoản?{" "}
            <Link href="/register" className="text-primary hover:underline font-medium">
              Đăng ký ngay
            </Link>
          </div>
        </CardFooter>
      </Card>
      </div>
    </div>
  );
}
