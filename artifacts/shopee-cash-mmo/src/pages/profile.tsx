import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  User, Phone, Mail, Copy, Check, Link2, MousePointerClick,
  TrendingUp, Wallet, CreditCard, Smartphone, History,
  ExternalLink, Tag, Share2, ShoppingCart, Gift,
} from "lucide-react";

const API_BASE = "/api";

function getToken() { return localStorage.getItem("scm_token") ?? localStorage.getItem("token"); }
function getHeaders() {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

interface UserStats {
  totalLinks: number;
  totalClicks: number;
  totalEarned: number;
  balance: number;
  pendingCashback: number;
  totalWithdrawn: number;
  referralEarnings: number;
}

interface LinkHistory {
  id: number;
  trackingCode: string;
  originalUrl: string;
  platform: string;
  productTitle: string | null;
  productImage: string | null;
  cashbackPercent: number;
  cashbackAmount: number | null;
  clickCount: number;
  createdAt: string;
}

export default function Profile() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [links, setLinks] = useState<LinkHistory[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Edit fields
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editMomo, setEditMomo] = useState("");
  const [editBankName, setEditBankName] = useState("");
  const [editBankAccount, setEditBankAccount] = useState("");
  const [editBankOwner, setEditBankOwner] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setEditName(user.name ?? "");
    setEditPhone((user as any).phone ?? "");
    setEditMomo((user as any).momoPhone ?? "");
    setEditBankName((user as any).bankName ?? "");
    setEditBankAccount((user as any).bankAccount ?? "");
    setEditBankOwner((user as any).bankOwnerName ?? "");
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // Load stats
    fetch(`${API_BASE}/user/stats`, { headers: getHeaders() as any })
      .then(r => r.json()).then(setStats).catch(() => {});
    // Load link history
    fetch(`${API_BASE}/user/links`, { headers: getHeaders() as any })
      .then(r => r.json()).then(d => setLinks(Array.isArray(d) ? d : [])).catch(() => {});
  }, [user]);

  if (!user) return null;

  const referralLink = `${window.location.origin}${import.meta.env.BASE_URL?.replace(/\/$/, "") ?? ""}/register?ref=${user.referralCode}`;

  const copyCode = async () => {
    await navigator.clipboard.writeText(user.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyReferralLink = async () => {
    await navigator.clipboard.writeText(referralLink);
    toast({ title: "Đã sao chép link giới thiệu!" });
  };

  const copyTrackingUrl = async (code: string) => {
    const base = window.location.origin;
    const basePath = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
    await navigator.clipboard.writeText(`${base}${basePath}/api/affiliate/go/${code}`);
    setCopiedLink(code);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/user/profile`, {
        method: "PATCH",
        headers: getHeaders() as any,
        body: JSON.stringify({
          name: editName,
          phone: editPhone || undefined,
          momoPhone: editMomo || undefined,
          bankName: editBankName || undefined,
          bankAccount: editBankAccount || undefined,
          bankOwnerName: editBankOwner || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }
      toast({ title: "✅ Đã cập nhật hồ sơ!" });
    } catch {
      toast({ title: "Lỗi kết nối", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const BANKS = ["Vietcombank", "Techcombank", "MB Bank", "BIDV", "VietinBank", "ACB", "VPBank", "TPBank", "Sacombank", "HDBank", "SHB", "Agribank"];

  return (
    <div className="max-w-3xl mx-auto pb-16 space-y-6">
      {/* Profile header */}
      <div className="bg-gradient-to-r from-orange-500 to-amber-400 rounded-2xl p-6 text-white shadow-md">
        <div className="flex items-center gap-4">
          <Avatar className="h-20 w-20 border-4 border-white/30 shadow-lg">
            <AvatarImage src={user.avatarUrl} alt={user.name} />
            <AvatarFallback className="bg-white/20 text-white text-2xl font-black">
              {user.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-extrabold truncate">{user.name}</h1>
            <p className="text-white/80 text-sm">{user.email}</p>
            {(user as any).phone && (
              <p className="text-white/80 text-sm flex items-center gap-1 mt-0.5">
                <Phone className="h-3.5 w-3.5" /> {(user as any).phone}
              </p>
            )}
            <Badge className="mt-2 bg-white/20 hover:bg-white/30 text-white border-none">
              {user.role === "shopper" ? "Người mua" : "Người bán"}
            </Badge>
          </div>
        </div>

        {/* Quick stats strip */}
        {stats && (
          <div className="grid grid-cols-4 gap-3 mt-6 bg-white/10 rounded-xl p-4">
            {[
              { label: "Link tạo", value: stats.totalLinks, icon: Link2 },
              { label: "Click", value: stats.totalClicks, icon: MousePointerClick },
              { label: "Đã kiếm", value: formatCurrency(stats.totalEarned), icon: TrendingUp },
              { label: "Số dư", value: formatCurrency(stats.balance), icon: Wallet },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="text-center">
                <Icon className="h-4 w-4 mx-auto mb-1 text-white/70" />
                <p className="font-bold text-sm">{value}</p>
                <p className="text-[10px] text-white/70">{label}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="info">
        <TabsList className="w-full grid grid-cols-4 h-11">
          <TabsTrigger value="info" className="text-xs gap-1"><User className="h-3.5 w-3.5" />Thông tin</TabsTrigger>
          <TabsTrigger value="payment" className="text-xs gap-1"><CreditCard className="h-3.5 w-3.5" />Nhận tiền</TabsTrigger>
          <TabsTrigger value="links" className="text-xs gap-1"><Link2 className="h-3.5 w-3.5" />Link</TabsTrigger>
          <TabsTrigger value="referral" className="text-xs gap-1"><Gift className="h-3.5 w-3.5" />Giới thiệu</TabsTrigger>
        </TabsList>

        {/* TAB 1: Profile info */}
        <TabsContent value="info" className="mt-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <User className="h-4 w-4 text-orange-500" /> Thông tin cá nhân
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Họ và tên</Label>
                <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input value={user.email} readOnly className="pl-9 h-11 bg-gray-50 text-gray-500" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Số điện thoại <span className="text-orange-500 text-xs">(gia đình dùng chung)</span></Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    type="tel"
                    placeholder="0912 345 678"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="pl-9 h-11"
                  />
                </div>
                <p className="text-xs text-gray-400">Ai có SĐT này đều có thể tạo link → tiền hoàn về tài khoản bạn</p>
              </div>
            </div>

            <Button onClick={saveProfile} disabled={saving} className="bg-orange-500 hover:bg-orange-600">
              {saving ? "Đang lưu..." : "Lưu thông tin"}
            </Button>
          </div>
        </TabsContent>

        {/* TAB 2: Payment accounts */}
        <TabsContent value="payment" className="mt-4 space-y-4">
          {/* MoMo */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-pink-500" /> MoMo
            </h2>
            <div className="space-y-1.5">
              <Label>Số điện thoại MoMo</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 h-4 w-4 text-pink-400" />
                <Input
                  type="tel"
                  placeholder="0912 345 678"
                  value={editMomo}
                  onChange={e => setEditMomo(e.target.value)}
                  className="pl-9 h-11 border-pink-100 focus-visible:ring-pink-300"
                />
              </div>
            </div>
            <Button onClick={saveProfile} disabled={saving} variant="outline" className="border-pink-200 text-pink-600 hover:bg-pink-50">
              {saving ? "Đang lưu..." : "Lưu tài khoản MoMo"}
            </Button>
          </div>

          {/* Bank account */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-blue-500" /> Tài khoản ngân hàng
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Tên ngân hàng</Label>
                <select
                  value={editBankName}
                  onChange={e => setEditBankName(e.target.value)}
                  className="w-full h-11 rounded-lg border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                >
                  <option value="">-- Chọn ngân hàng --</option>
                  {BANKS.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Số tài khoản</Label>
                <Input
                  placeholder="VD: 0123456789"
                  value={editBankAccount}
                  onChange={e => setEditBankAccount(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tên chủ tài khoản</Label>
                <Input
                  placeholder="NGUYEN VAN A"
                  value={editBankOwner}
                  onChange={e => setEditBankOwner(e.target.value.toUpperCase())}
                  className="h-11 uppercase"
                />
              </div>
            </div>
            <Button onClick={saveProfile} disabled={saving} variant="outline" className="border-blue-200 text-blue-600 hover:bg-blue-50">
              {saving ? "Đang lưu..." : "Lưu tài khoản ngân hàng"}
            </Button>
          </div>
        </TabsContent>

        {/* TAB 3: Link history */}
        <TabsContent value="links" className="mt-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
              <h2 className="font-bold text-gray-800 flex items-center gap-2">
                <History className="h-4 w-4 text-orange-500" /> Lịch sử tạo link
              </h2>
              <span className="text-xs text-gray-400">{links.length} link</span>
            </div>
            {links.length === 0 ? (
              <div className="py-16 text-center">
                <Link2 className="h-10 w-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">Bạn chưa tạo link nào</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {links.map(link => (
                  <div key={link.id} className="flex items-center gap-3 px-5 py-4">
                    {link.productImage ? (
                      <img src={link.productImage} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0 border border-gray-100" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-gray-100 shrink-0 flex items-center justify-center">
                        <ShoppingCart className="h-5 w-5 text-gray-300" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 line-clamp-1">
                        {link.productTitle ?? link.originalUrl}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap text-xs text-gray-400">
                        <span className="flex items-center gap-0.5"><MousePointerClick className="h-3 w-3" />{link.clickCount}</span>
                        {link.cashbackAmount && (
                          <span className="text-green-600 font-semibold">+{formatCurrency(link.cashbackAmount)}</span>
                        )}
                        <span>{new Date(link.createdAt).toLocaleDateString("vi-VN")}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => copyTrackingUrl(link.trackingCode)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-orange-500 transition-colors">
                        {copiedLink === link.trackingCode ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                      </button>
                      <a href={link.originalUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-orange-500 transition-colors">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 4: Referral */}
        <TabsContent value="referral" className="mt-4 space-y-4">
          <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl border border-orange-100 p-6 space-y-4">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <Gift className="h-4 w-4 text-orange-500" /> Mã giới thiệu của bạn
            </h2>
            <p className="text-sm text-gray-500">
              Chia sẻ mã hoặc link để bạn bè đăng ký → bạn nhận <span className="font-semibold text-orange-600">1% hoa hồng</span> từ mỗi đơn hoàn tiền của họ mãi mãi
            </p>

            {/* Code */}
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-white border-2 border-orange-200 rounded-xl px-4 py-3 font-mono font-black text-xl text-orange-600 tracking-[0.3em] text-center">
                {user.referralCode}
              </div>
              <Button variant="outline" size="icon" onClick={copyCode} className="h-12 w-12 border-orange-200 text-orange-500 hover:bg-orange-50">
                {copiedCode ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>

            {/* Referral link */}
            <div className="space-y-2">
              <Label className="text-xs text-gray-500">Link đăng ký với mã của bạn</Label>
              <div className="flex items-center gap-2 bg-white rounded-xl border border-gray-200 px-3 py-2">
                <code className="flex-1 text-xs text-gray-500 truncate">{referralLink}</code>
                <button onClick={copyReferralLink} className="shrink-0 text-orange-500 hover:text-orange-600">
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Share buttons */}
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 border-gray-200"
                onClick={async () => {
                  if (navigator.share) {
                    await navigator.share({ title: "ShopeeCash MMO", text: `Dùng mã ${user.referralCode} để nhận hoàn tiền cao hơn!`, url: referralLink });
                  } else {
                    await navigator.clipboard.writeText(referralLink);
                    toast({ title: "Đã sao chép link!" });
                  }
                }}
              >
                <Share2 className="h-4 w-4" /> Chia sẻ
              </Button>
              <a
                href={`https://zalo.me/share?url=${encodeURIComponent(referralLink)}&title=${encodeURIComponent(`Kiếm tiền hoàn với mã ${user.referralCode}`)}`}
                target="_blank" rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="gap-1.5 border-blue-200 text-blue-600 hover:bg-blue-50">
                  Zalo
                </Button>
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralLink)}`}
                target="_blank" rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="gap-1.5 border-blue-400 text-blue-700 hover:bg-blue-50">
                  Facebook
                </Button>
              </a>
            </div>

            {/* Stats if available */}
            {stats && (
              <div className="bg-white rounded-xl border border-orange-100 p-4 grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-extrabold text-orange-600">{formatCurrency(stats.referralEarnings)}</p>
                  <p className="text-xs text-gray-500 mt-1">Hoa hồng đã nhận</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-extrabold text-orange-600">{user.referredByCode ? "Có" : "—"}</p>
                  <p className="text-xs text-gray-500 mt-1">Người giới thiệu bạn</p>
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
