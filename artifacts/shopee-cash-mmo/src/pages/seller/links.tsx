import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, MoreVertical, Copy, ExternalLink, Play, Pause, Trash2, Link2, MousePointerClick, ShoppingBag, QrCode, TrendingUp, Sparkles, Wallet, Download, FileDown, Layers } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";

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
  commissionPercent: number;
  cashbackPercent: number;
  shortCode: string;
  clickCount: number;
  orderCount: number;
  revenue: number;
  commissionEarned: number;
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

function QrDialog({ link, shortUrl }: { link: ShopLink; shortUrl: string }) {
  const canvasId = `qr-canvas-${link.id}`;
  const qrUrl = `${shortUrl}?src=qr`;

  const downloadQr = () => {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-${link.shortCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="flex items-center gap-1 text-xs text-gray-500 hover:text-orange-600 transition-colors">
          <QrCode className="w-3.5 h-3.5" /> QR
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>QR Code Link</DialogTitle>
          <DialogDescription className="text-xs line-clamp-1">{link.productTitle}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-inner">
            <QRCodeCanvas id={canvasId} value={qrUrl} size={200} includeMargin />
          </div>
          <p className="text-xs text-gray-400 font-mono break-all text-center px-2">{qrUrl}</p>
          <div className="flex gap-2 w-full">
            <CopyButton text={qrUrl} label="Copy QR link" />
            <Button onClick={downloadQr} size="sm" className="ml-auto bg-orange-500 hover:bg-orange-600">
              <Download className="w-3.5 h-3.5 mr-1.5" /> Tải PNG
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BulkLinkDialog({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [urls, setUrls] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const lines = urls.split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) { toast({ title: "Vui lòng nhập ít nhất 1 URL", variant: "destructive" }); return; }
    if (lines.length > 50) { toast({ title: "Tối đa 50 URL mỗi lần", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const res = await apiFetch("/bulk", { method: "POST", body: JSON.stringify({ urls: lines }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Lỗi");
      toast({ title: `Đã tạo ${data.created} link thành công!`, description: data.failed > 0 ? `${data.failed} URL không hợp lệ đã bị bỏ qua` : undefined });
      setOpen(false);
      setUrls("");
      onCreated();
    } catch (err) {
      toast({ title: "Lỗi", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="border-orange-200 text-orange-700 hover:bg-orange-50">
          <Layers className="w-4 h-4 mr-2" /> Thêm hàng loạt
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Tạo link hàng loạt</DialogTitle>
          <DialogDescription>Dán nhiều URL sản phẩm (mỗi dòng 1 URL, tối đa 50). Hệ thống tự nhận diện sàn và đặt tên tự động.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Textarea
            value={urls}
            onChange={e => setUrls(e.target.value)}
            placeholder={"https://shopee.vn/san-pham-1\nhttps://lazada.vn/san-pham-2\nhttps://tiktok.com/san-pham-3"}
            rows={8}
            className="font-mono text-xs"
          />
          <p className="text-xs text-gray-400">{urls.split("\n").filter(l => l.trim()).length} / 50 URL</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={loading} onClick={submit} className="bg-orange-500 hover:bg-orange-600">
            {loading ? "Đang tạo..." : "Tạo tất cả link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateLinkDialog({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [form, setForm] = useState({ productTitle: "", productUrl: "", productImageUrl: "", platform: "shopee" });
  const [autoDetected, setAutoDetected] = useState(false);

  const onUrlBlur = async () => {
    const url = form.productUrl.trim();
    if (!url || !/^https?:\/\//.test(url)) return;
    setPreviewing(true);
    try {
      const t = getToken();
      const res = await fetch(`${BASE}/api/seller-links/preview?url=${encodeURIComponent(url)}`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (res.ok) {
        const d = await res.json();
        setForm(f => ({ ...f, platform: d.platform }));
        setAutoDetected(true);
      } else {
        setAutoDetected(false);
      }
    } finally {
      setPreviewing(false);
    }
  };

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
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      toast({ title: "Tạo link thành công!", description: `Bạn sẽ nhận hoa hồng ${PLATFORMS[form.platform].defaultRate}% mỗi đơn hàng qua link này.` });
      setOpen(false);
      setForm({ productTitle: "", productUrl: "", productImageUrl: "", platform: "shopee" });
      setAutoDetected(false);
      onCreated();
    } catch (err) {
      toast({ title: "Lỗi", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const platInfo = PLATFORMS[form.platform];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-orange-500 hover:bg-orange-600">
          <Plus className="w-4 h-4 mr-2" /> Tạo link mới
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Tạo link affiliate cho sản phẩm shop</DialogTitle>
          <DialogDescription>Dán URL sản phẩm — hệ thống tự nhận diện sàn và tính hoa hồng cho bạn</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>URL sản phẩm * <span className="text-xs font-normal text-gray-400">(Shopee / Lazada / TikTok Shop)</span></Label>
            <div className="relative">
              <Input
                value={form.productUrl}
                onChange={e => { setForm(f => ({ ...f, productUrl: e.target.value })); setAutoDetected(false); }}
                onBlur={onUrlBlur}
                placeholder="https://shopee.vn/..."
                required
              />
              {previewing && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500">Đang kiểm tra...</span>}
            </div>
          </div>

          {autoDetected && platInfo && (
            <div className={`flex items-center gap-3 p-3 rounded-xl ${platInfo.bg} border border-orange-100`}>
              <Sparkles className={`w-5 h-5 ${platInfo.color} shrink-0`} />
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold ${platInfo.color}`}>{platInfo.label} — Hoa hồng {platInfo.defaultRate}%</p>
                <p className="text-[11px] text-gray-500">Bạn nhận {platInfo.defaultRate}% giá trị đơn hàng cho mỗi lượt mua qua link này</p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Tên sản phẩm *</Label>
            <Input value={form.productTitle} onChange={e => setForm(f => ({ ...f, productTitle: e.target.value }))} placeholder="Ví dụ: Áo thun nam basic" required />
          </div>
          <div className="space-y-2">
            <Label>URL ảnh sản phẩm (tuỳ chọn)</Label>
            <Input value={form.productImageUrl} onChange={e => setForm(f => ({ ...f, productImageUrl: e.target.value }))} placeholder="https://..." />
          </div>

          {!autoDetected && (
            <div className="space-y-2">
              <Label>Sàn (chọn thủ công nếu chưa tự nhận diện)</Label>
              <Select value={form.platform} onValueChange={p => setForm(f => ({ ...f, platform: p }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PLATFORMS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label} — Hoa hồng {v.defaultRate}%</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full bg-orange-500 hover:bg-orange-600">
              {loading ? "Đang tạo..." : "Tạo link & nhận hoa hồng"}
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
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-green-50 text-green-600">Hoa hồng {link.commissionPercent}%</span>
              {link.status === "paused" && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-500">Đã tạm dừng</span>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 divide-x border-b border-gray-50">
          {[
            { icon: MousePointerClick, label: "Clicks", value: link.clickCount.toLocaleString("vi-VN") },
            { icon: ShoppingBag, label: "Đơn", value: link.orderCount.toLocaleString("vi-VN") },
            { icon: TrendingUp, label: "Tỉ lệ", value: `${convRate}%` },
            { icon: Wallet, label: "Hoa hồng", value: `${(link.commissionEarned / 1000).toFixed(0)}k` },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex flex-col items-center py-3">
              <Icon className="w-3.5 h-3.5 text-gray-400 mb-0.5" />
              <span className="text-base font-black text-gray-800">{value}</span>
              <span className="text-[10px] text-gray-400">{label}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between px-4 py-3 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="text-xs text-gray-500 font-mono truncate">{shortUrl}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <QrDialog link={link} shortUrl={shortUrl} />
            <CopyButton text={shortUrl} label="Copy" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SellerLinks() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [links, setLinks] = useState<ShopLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "paused">("all");
  const [exporting, setExporting] = useState(false);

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

  const exportCsv = async () => {
    setExporting(true);
    try {
      const t = getToken();
      const res = await fetch(`${BASE}/api/seller-links/export`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!res.ok) throw new Error("Không thể xuất CSV");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `seller-links-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: "Lỗi xuất CSV", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const filtered = filter === "all" ? links : links.filter(l => l.status === filter);
  const totalClicks = links.reduce((s, l) => s + l.clickCount, 0);
  const totalOrders = links.reduce((s, l) => s + l.orderCount, 0);
  const totalCommission = links.reduce((s, l) => s + (l.commissionEarned || 0), 0);

  const getShortUrl = (code: string) => `${window.location.origin}${BASE}/api/seller-links/r/${code}`;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900">Link Affiliate Shop</h1>
          <p className="text-sm text-gray-500 mt-1">Tạo link cho chính sản phẩm shop bạn — vừa bán vừa nhận hoa hồng theo từng đơn, tối ưu chi phí marketing</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {links.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={exportCsv} disabled={exporting} className="text-gray-600">
                <FileDown className="w-4 h-4 mr-1.5" /> {exporting ? "Đang xuất..." : "Xuất CSV"}
              </Button>
              <BulkLinkDialog onCreated={load} />
            </>
          )}
          <CreateLinkDialog onCreated={load} />
        </div>
      </div>

      {links.length === 0 && (
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-100 rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-gray-900 mb-1">Cách hoạt động</p>
              <p className="text-sm text-gray-600 leading-relaxed">
                Dán URL sản phẩm shop bạn → tạo link affiliate riêng → chia sẻ trên fanpage, group, TikTok... Mỗi lượt mua qua link, bạn tự nhận
                <span className="font-bold text-orange-600"> hoa hồng 9-12%</span> từ sàn — không cần chạy ads tốn tiền.
              </p>
            </div>
          </div>
        </div>
      )}

      {links.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Tổng link", value: links.length, color: "text-orange-600" },
            { label: "Tổng clicks", value: totalClicks.toLocaleString("vi-VN"), color: "text-blue-600" },
            { label: "Tổng đơn", value: totalOrders.toLocaleString("vi-VN"), color: "text-green-600" },
            { label: "Hoa hồng đã nhận", value: `${totalCommission.toLocaleString("vi-VN")}đ`, color: "text-emerald-600" },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4 text-center shadow-sm">
              <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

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

      {loading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : links.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 text-center">
          <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Link2 className="w-8 h-8 text-orange-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-700 mb-2">Chưa có link nào</h3>
          <p className="text-sm text-gray-400 mb-6 max-w-sm mx-auto">Dán URL sản phẩm shop bạn để tạo link affiliate đầu tiên. Mỗi đơn qua link, bạn nhận ngay hoa hồng.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <CreateLinkDialog onCreated={load} />
            <BulkLinkDialog onCreated={load} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(link => (
            <LinkCard key={link.id} link={link} shortUrl={getShortUrl(link.shortCode)} onUpdate={load} onDelete={load} />
          ))}
        </div>
      )}

      {links.length > 0 && user?.referralCode && (
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl p-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-bold text-base mb-1">🏪 Trang shop công khai của bạn</p>
              <p className="text-sm text-orange-100 mb-3">Chia sẻ trang này để khách xem tất cả sản phẩm — mỗi đơn qua link, bạn nhận hoa hồng từ sàn</p>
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
