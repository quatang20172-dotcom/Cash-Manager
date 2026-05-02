import { useState } from "react";
import { useLocation } from "wouter";
import { useAuthRegister } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, ShoppingBag, Store } from "lucide-react";
import { Link } from "wouter";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"shopper" | "seller">("shopper");
  const [referralCode, setReferralCode] = useState("");
  
  const { login } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const registerMutation = useAuthRegister({
    mutation: {
      onSuccess: (data) => {
        login(data.token);
        toast({
          title: "Đăng ký thành công",
          description: `Chào mừng ${data.user.name} đến với ShopeeCash!`,
        });
        setLocation(data.user.role === "seller" ? "/seller" : "/");
      },
      onError: (error: any) => {
        toast({
          title: "Đăng ký thất bại",
          description: error?.message || "Vui lòng kiểm tra lại thông tin.",
          variant: "destructive",
        });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name) return;
    registerMutation.mutate({ 
      data: { 
        name, 
        email, 
        password, 
        role,
        ...(referralCode ? { referralCode } : {})
      } 
    });
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-muted/30 p-4 py-12">
      <Card className="w-full max-w-md shadow-xl border-primary/10">
        <CardHeader className="space-y-1 text-center pb-6">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center mx-auto mb-4">
            <span className="text-primary-foreground font-bold text-2xl">S</span>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Tạo tài khoản mới</CardTitle>
          <CardDescription className="text-muted-foreground">
            Bắt đầu kiếm tiền hoàn lại từ mỗi đơn hàng Shopee
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            
            <div className="space-y-3 pb-4">
              <Label>Bạn là ai?</Label>
              <RadioGroup 
                defaultValue="shopper" 
                onValueChange={(val) => setRole(val as "shopper" | "seller")}
                className="grid grid-cols-2 gap-4"
              >
                <div>
                  <RadioGroupItem value="shopper" id="role-shopper" className="peer sr-only" />
                  <Label
                    htmlFor="role-shopper"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer"
                  >
                    <ShoppingBag className="mb-2 h-6 w-6" />
                    <span className="font-semibold text-sm">Người mua</span>
                    <span className="text-xs text-muted-foreground mt-1 text-center">Nhận hoàn tiền</span>
                  </Label>
                </div>
                <div>
                  <RadioGroupItem value="seller" id="role-seller" className="peer sr-only" />
                  <Label
                    htmlFor="role-seller"
                    className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer"
                  >
                    <Store className="mb-2 h-6 w-6" />
                    <span className="font-semibold text-sm">Người bán</span>
                    <span className="text-xs text-muted-foreground mt-1 text-center">Tăng doanh số</span>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Họ và tên</Label>
              <Input
                id="name"
                placeholder="Nguyễn Văn A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-11"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="h-11"
              />
              <p className="text-xs text-muted-foreground">Tối thiểu 6 ký tự.</p>
            </div>

            {role === "shopper" && (
              <div className="space-y-2">
                <Label htmlFor="referralCode">Mã giới thiệu (Không bắt buộc)</Label>
                <Input
                  id="referralCode"
                  placeholder="Nhập mã giới thiệu"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  className="h-11 uppercase"
                />
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold mt-6"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                "Đăng ký ngay"
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 text-center">
          <div className="text-sm text-muted-foreground">
            Đã có tài khoản?{" "}
            <Link href="/login" className="text-primary hover:underline font-medium">
              Đăng nhập
            </Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
