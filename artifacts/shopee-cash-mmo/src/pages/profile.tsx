import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Copy, ShieldCheck, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Profile() {
  const { user } = useAuth();
  const { toast } = useToast();

  if (!user) return null;

  const copyReferral = () => {
    navigator.clipboard.writeText(user.referralCode);
    toast({
      title: "Đã sao chép",
      description: "Mã giới thiệu đã được sao chép vào clipboard."
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold mb-2">Tài khoản của tôi</h1>
        <p className="text-muted-foreground">
          Quản lý thông tin cá nhân và bảo mật.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1 border-primary/20">
          <CardContent className="p-6 flex flex-col items-center text-center">
            <Avatar className="h-24 w-24 mb-4 border-2 border-primary/20">
              <AvatarImage src={user.avatarUrl} alt={user.name} />
              <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                {user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-xl font-bold">{user.name}</h2>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <div className="mt-4 px-3 py-1 bg-primary/10 text-primary font-medium rounded-full text-sm">
              {user.role === "shopper" ? "Người mua" : "Người bán"}
            </div>
          </CardContent>
        </Card>

        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" /> Thông tin cá nhân
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Họ và tên</Label>
                  <Input defaultValue={user.name} readOnly className="bg-muted/50" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input defaultValue={user.email} readOnly className="bg-muted/50" />
                </div>
              </div>
            </CardContent>
          </Card>

          {user.role === "shopper" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" /> Mã giới thiệu
                </CardTitle>
                <CardDescription>
                  Chia sẻ mã này với bạn bè để nhận thưởng khi họ mua hàng
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 max-w-sm">
                  <Input defaultValue={user.referralCode} readOnly className="font-mono font-bold text-primary tracking-widest bg-primary/5" />
                  <Button variant="outline" size="icon" onClick={copyReferral}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
