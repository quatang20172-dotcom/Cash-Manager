import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, MoreVertical, Copy, ExternalLink, Play, Pause, Trash2, Link2, MousePointerClick, ShoppingBag, QrCode, TrendingUp } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }

const PLATFORMS: Record<string, { label: string; color: string; defaultRate: number; bg: string }> = {
  shopee:  { label: "Shopee",     color: "text-orange-600", bg: "bg-orange-50", defaultRate: 12 },
  lazada:  { label: "Lazada",     color: "text-blue-800",   bg: "bg-blue-50",   defaultRate: 10 },
  tiktok:  { label: "TikTok",     color: "text-gray-900",   bg: "bg-gray-50",   defaultRate: 9  },
};

type ShopLink = {
  id: number;
  productTitle: string;
  productImageUrl: string | null;
  productUrl: string;
  platform: string;
  cashbackPercent: number;
  shortCode: string;
  clickCount: number;
  orderCount: number;
  revenue: number;
  status: string;
  createdAt: string;
};

async function apiFetch(path: string, opts?: RequestInit) {
  const t = getToken();
  return fetch(`${BASE}/api/seller-links${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts?.headers || {}) },
  });
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="flex items-center gap-1 text-xs text-gray-500 hover:text-orange-600 transition-colors"
    >
      <Copy className="w-3.5 h-3.5" />
      {copied ? "Đã copy!" : label}
    </button>
  );
}

function CreateLinkDialog({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ productTitle: "", productUrl: "", productImageUrl: "", platform: "shopee", cashbackPercent: "12" });

  const setPlatform = (p: string) => setForm(f => ({ ...f, platform: p, cashbackPercent: String(PLATFORMS[p]?.defaultRate ?? 12) }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productTitle || !form.productUrl) return;
    setLoading(true);
    try {
      const res = await apiFetch("/", {
        method: "POST",
        body: JSON.stringify({
          productTitle: form.productTitle,
          productUrl: form.productUrl,
          productImageUrl: form.productImageUrl || undefined,
          platform: form.platform,
          cashbackPercent: Number(form.cashbackPercent),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      toast({ title: "Tạo link thành công!" });
      setOpen(false);
      setForm({ productTitle: "", productUrl: "", productImageUrl: "", platform: "shopee", cashbackPercent: "12" });
      onCreated();
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-orange-500 hover:bg-orange-600">
          <Plus className="w-4 h-4 mr-2" /> Tạo link mới
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Tạo link hoàn tiền cho shop</DialogTitle>
          <DialogDescription>Link sẽ track người mua và tính hoàn tiền tự động</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Sàn thương mại</Label>
            <Select value={form.platform} onValueChange={setPlatform}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PLATFORMS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v.label} (mặc định {v.defaultRate}%)</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Tên sản phẩm *</Label>
            <Input value={form.productTitle} onChange={e => setForm(f => ({ ...f, productTitle: e.target.value }))} placeholder="Ví dụ: Áo thun nam basic" required />
          </div>
          <div className="space-y-2">
            <Label>URL sản phẩm *</Label>
            <Input value={form.productUrl} onChange={e => setForm(f => ({ ...f, productUrl: e.target.value }))} placeholder="https://shopee.vn/..." required />
          </div>
          <div className="space-y-2">
            <Label>URL ảnh sản phẩm (tuỳ chọn)</Label>
            <Input value={form.productImageUrl} onChange={e => setForm(f => ({ ...f, productImageUrl: e.target.value }))} placeholder="https://..." />
          </div>
          <div className="space-y-2">
            <Label>% Hoàn tiền cho người mua</Label>
            <div className="flex items-center gap-3">
              <Input type="number" min={1} max={30} value={form.cashbackPercent} onChange={e => setForm(f => ({ ...f, cashbackPercent: e.target.value }))} className="w-28" />
              <span className="text-sm text-gray-500">% trên giá trị đơn hàng</span>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full bg-orange-500 hover:bg-orange-600">
              {loading ? "Đang tạo..." : "Tạo link"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LinkCard({ link, shortUrl, onUpdate, onDelete }: { link: ShopLink; shortUrl: string; onUpdate: () => void; onDelete: () => void }) {
  const { toast } = useToast();
  const plat = PLATFORMS[link.platform] || PLATFORMS.shopee;
  const [updating, setUpdating] = useState(false);

  const toggleStatus = async () => {
    setUpdating(true);
    await apiFetch(`/${link.id}`, { method: "PUT", body: JSON.stringify({ status: link.status === "active" ? "paused" : "active" }) });
    setUpdating(false);
    onUpdate();
  };

  const del = async () => {
    if (!confirm("Xóa link này?")) return;
    await apiFetch(`/${link.id}`, { method: "DELETE" });
    toast({ title: "Đã xóa link" });
    onDelete();
  };

  const convRate = link.clickCount > 0 ? ((link.orderCount / link.clickCount) * 100).toFixed(1) : "0.0";

  return (
    <Card className={`overflow-hidden transition-all ${link.status === "paused" ? "opacity-60" : ""}`}>
      <CardContent className="p-0">
        {/* Product image + info */}
        <div className="flex gap-3 p-4 border-b border-gray-50">
          {link.productImageUrl ? (
            <img src={link.productImageUrl} alt={link.productTitle} className="w-16 h-16 rounded-xl object-cover shrink-0 bg-gray-50" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-7 h-7 text-gray-300" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-sm text-gray-800 leading-snug line-clamp-2">{link.productTitle}</p>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="shrink-0 p-1 rounded hover:bg-gray-100 transition-colors"><MoreVertical className="w-4 h-4 text-gray-400" /></button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <a href={link.productUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 cursor-pointer">
                      <ExternalLink className="w-4 h-4" /> Xem sản phẩm
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={toggleStatus} disabled={updating} className="flex items-center gap-2 cursor-pointer">
                    {link.status === "active" ? <><Pause className="w-4 h-4" /> Tạm dừng</> : <><Play className="w-4 h-4" /> Kích hoạt</>}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={del} className="text-red-600 focus:text-red-600 cursor-pointer flex items-center gap-2">
                    <Trash2 className="w-4 h-4" /> Xóa link
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="flex items-center gap-2 mt-1.5">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${plat.bg} ${plat.color}`}>{plat.label}</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-green-50 text-green-600">Hoàn {link.cashbackPercent}%</span>
              {link.status === "paused" && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-500">Đã tạm dừng</span>}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 divide-x border-b border-gray-50">
          {[
            { icon: MousePointerClick, label: "Clicks", value: link.clickCount.toLocaleString("vi-VN") },
            { icon: ShoppingBag, label: "Đơn hàng", value: link.orderCount.toLocaleString("vi-VN") },
            { icon: TrendingUp, label: "Tỉ lệ", value: `${convRate}%` },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex flex-col items-center py-3">
              <Icon className="w-3.5 h-3.5 text-gray-400 mb-0.5" />
              <span className="text-base font-black text-gray-800">{value}</span>
              <span className="text-[10px] text-gray-400">{label}</span>
            </div>
          ))}
        </div>

        {/* Short URL + copy */}
        <div className="flex items-center justify-between px-4 py-3 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="text-xs text-gray-500 font-mono truncate">{shortUrl}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CopyButton text={shortUrl} label="Copy link" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SellerLinks() {
  const { user } = useAuth();
  const [links, setLinks] = useState<ShopLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "paused">("all");

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/");
      if (res.ok) setLinks(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = filter === "all" ? links : links.filter(l => l.status === filter);
  const totalClicks = links.reduce((s, l) => s + l.clickCount, 0);
  const totalOrders = links.reduce((s, l) => s + l.orderCount, 0);

  const getShortUrl = (code: string) => `${window.location.origin}${BASE}/api/seller-links/r/${code}`;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900">Link Hoàn Tiền Shop</h1>
          <p className="text-sm text-gray-500 mt-1">Tạo link tracking cho sản phẩm của shop bạn — người mua click là tự hoàn tiền</p>
        </div>
        <CreateLinkDialog onCreated={load} />
      </div>

      {/* Stats bar */}
      {links.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Tổng link", value: links.length, color: "text-orange-600" },
            { label: "Tổng clicks", value: totalClicks.toLocaleString("vi-VN"), color: "text-blue-600" },
            { label: "Tổng đơn", value: totalOrders.toLocaleString("vi-VN"), color: "text-green-600" },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4 text-center shadow-sm">
              <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filter tabs */}
      {links.length > 0 && (
        <div className="flex gap-2">
          {(["all", "active", "paused"] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${filter === f ? "bg-orange-500 text-white" : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"}`}>
              {f === "all" ? "Tất cả" : f === "active" ? "Đang hoạt động" : "Tạm dừng"}
            </button>
          ))}
        </div>
      )}

      {/* Link grid */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : links.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 text-center">
          <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Link2 className="w-8 h-8 text-orange-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-700 mb-2">Chưa có link nào</h3>
          <p className="text-sm text-gray-400 mb-6 max-w-sm mx-auto">Tạo link hoàn tiền đầu tiên cho sản phẩm của shop bạn. Khách mua qua link sẽ nhận hoàn tiền tự động.</p>
          <CreateLinkDialog onCreated={load} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(link => (
            <LinkCard key={link.id} link={link} shortUrl={getShortUrl(link.shortCode)} onUpdate={load} onDelete={load} />
          ))}
        </div>
      )}

      {/* Public shop link */}
      {links.length > 0 && user?.referralCode && (
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl p-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-bold text-base mb-1">🏪 Trang shop công khai của bạn</p>
              <p className="text-sm text-orange-100 mb-3">Chia sẻ trang này để khách hàng xem tất cả sản phẩm và nhận hoàn tiền từ shop bạn</p>
              <p className="text-sm font-mono bg-white/20 rounded-lg px-3 py-1.5 inline-block">
                {window.location.origin}{BASE}/shop/{user.referralCode}
              </p>
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              onClick={() => { navigator.clipboard.writeText(`${window.location.origin}${BASE}/shop/${user?.referralCode}`); }}
              className="flex items-center gap-2 bg-white/20 hover:bg-white/30 transition-colors px-4 py-2 rounded-xl text-sm font-semibold"
            >
              <Copy className="w-4 h-4" /> Copy link shop
            </button>
            <a href={`${BASE}/shop/${user?.referralCode}`} target="_blank" rel="noreferrer"
              className="flex items-center gap-2 bg-white/20 hover:bg-white/30 transition-colors px-4 py-2 rounded-xl text-sm font-semibold">
              <ExternalLink className="w-4 h-4" /> Xem trang shop
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
