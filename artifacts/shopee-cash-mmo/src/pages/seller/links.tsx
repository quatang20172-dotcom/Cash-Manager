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
import { Plus, MoreVertical, Copy, ExternalLink, Play, Pause, Trash2, Link2, MousePointerClick, ShoppingBag, QrCode, TrendingUp, Sparkles, Wallet, Download, FileDown, Layers, ShoppingCart, Share2, CheckCircle2, Image as ImageIcon, Receipt } from "lucide-react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { toPng } from "html-to-image";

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

function BulkLinkDialog({ onCreated }: { onCreated: (link?: ShopLink) => void }) {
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

function CreateLinkDialog({ onCreated }: { onCreated: (link?: ShopLink) => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [form, setForm] = useState({ productTitle: "", productUrl: "", productImageUrl: "", platform: "shopee" });
  const [autoDetected, setAutoDetected] = useState(false);
  const [autoFilledTitle, setAutoFilledTitle] = useState(false);
  const [autoFilledImage, setAutoFilledImage] = useState(false);

  const reset = () => {
    setForm({ productTitle: "", productUrl: "", productImageUrl: "", platform: "shopee" });
    setAutoDetected(false);
    setAutoFilledTitle(false);
    setAutoFilledImage(false);
  };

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
        setForm(f => ({
          ...f,
          platform: d.platform,
          // Only auto-fill if the user hasn't typed anything
          productTitle: f.productTitle || d.suggestedTitle || "",
          productImageUrl: f.productImageUrl || d.suggestedImage || "",
        }));
        setAutoDetected(true);
        if (d.suggestedTitle) setAutoFilledTitle(true);
        if (d.suggestedImage) setAutoFilledImage(true);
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
      const created: ShopLink = await res.json();
      setOpen(false);
      reset();
      onCreated(created);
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
            <div className="flex items-center justify-between">
              <Label>Tên sản phẩm *</Label>
              {autoFilledTitle && <span className="text-[10px] font-bold text-green-600 flex items-center gap-1"><Sparkles className="w-3 h-3" /> Đã tự điền</span>}
            </div>
            <Input value={form.productTitle} onChange={e => { setForm(f => ({ ...f, productTitle: e.target.value })); setAutoFilledTitle(false); }} placeholder="Ví dụ: Áo thun nam basic" required />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>URL ảnh sản phẩm (tuỳ chọn)</Label>
              {autoFilledImage && <span className="text-[10px] font-bold text-green-600 flex items-center gap-1"><Sparkles className="w-3 h-3" /> Đã tự điền</span>}
            </div>
            <Input value={form.productImageUrl} onChange={e => { setForm(f => ({ ...f, productImageUrl: e.target.value })); setAutoFilledImage(false); }} placeholder="https://..." />
            {form.productImageUrl && (
              <img src={form.productImageUrl} alt="" className="w-20 h-20 rounded-lg object-cover bg-gray-50 border border-gray-100" onError={e => (e.currentTarget.style.display = "none")} />
            )}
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

function SuccessLinkModal({ link, shortUrl, onClose }: { link: ShopLink | null; shortUrl: string; onClose: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  if (!link) return null;
  const plat = PLATFORMS[link.platform] || PLATFORMS.shopee;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ title: "Không thể sao chép", variant: "destructive" });
    }
  };

  const share = async () => {
    const text = `Mua ${link.productTitle} qua link hoàn tiền của mình để tiết kiệm tới ${link.cashbackPercent}%! ${shortUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: link.productTitle, text, url: shortUrl });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Đã copy nội dung chia sẻ", description: "Trình duyệt không hỗ trợ chia sẻ trực tiếp — đã copy text vào clipboard." });
    } catch {
      toast({ title: "Không thể chia sẻ", variant: "destructive" });
    }
  };

  return (
    <Dialog open={!!link} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        <div className="bg-gradient-to-br from-orange-500 via-orange-500 to-amber-500 px-6 pt-6 pb-5 text-white">
          <div className="flex items-center justify-center w-14 h-14 rounded-full bg-white/20 mx-auto mb-3 backdrop-blur-sm">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h3 className="text-xl font-black text-center mb-1">Tạo link hoàn tiền thành công!</h3>
          <p className="text-sm text-orange-50 text-center">
            Bạn nhận <span className="font-bold">hoa hồng {link.cashbackPercent}%</span> mỗi đơn hàng qua link này
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex gap-3 items-start">
            {link.productImageUrl ? (
              <img src={link.productImageUrl} alt={link.productTitle} className="w-14 h-14 rounded-xl object-cover bg-gray-50 shrink-0" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-6 h-6 text-gray-300" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-gray-800 line-clamp-2 leading-snug">{link.productTitle}</p>
              <span className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${plat.bg} ${plat.color}`}>{plat.label}</span>
            </div>
          </div>

          <div className="bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-dashed border-orange-200 rounded-xl p-4">
            <p className="text-[10px] font-bold text-orange-600 uppercase tracking-wider mb-1.5">Link hoàn tiền của bạn</p>
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-orange-500 shrink-0" />
              <p className="text-sm font-mono text-gray-800 truncate flex-1">{shortUrl}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <a
              href={shortUrl}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center gap-1.5 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white rounded-xl py-3 px-2 font-bold text-xs transition-colors"
            >
              <ShoppingCart className="w-5 h-5" />
              Mua ngay
            </a>
            <button
              onClick={copy}
              className="flex flex-col items-center gap-1.5 bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-gray-700 rounded-xl py-3 px-2 font-bold text-xs transition-colors"
            >
              {copied ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5" />}
              {copied ? "Đã copy" : "Sao chép"}
            </button>
            <button
              onClick={share}
              className="flex flex-col items-center gap-1.5 bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white rounded-xl py-3 px-2 font-bold text-xs transition-colors"
            >
              <Share2 className="w-5 h-5" />
              Chia sẻ
            </button>
          </div>

          <p className="text-[11px] text-gray-400 text-center">
            Mẹo: chia sẻ link này lên fanpage, group, TikTok bio để nhận hoa hồng cho mỗi đơn hàng
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReceiptCardDialog({ link, shortUrl }: { link: ShopLink; shortUrl: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const plat = PLATFORMS[link.platform] || PLATFORMS.shopee;

  const totalSavings = Math.round(link.revenue * link.cashbackPercent / 100);

  const generatePng = async (): Promise<{ blob: Blob; dataUrl: string } | null> => {
    if (!cardRef.current) return null;
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      return { blob, dataUrl };
    } catch (err) {
      toast({ title: "Không thể tạo ảnh", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
      return null;
    }
  };

  const download = async () => {
    setBusy(true);
    const out = await generatePng();
    if (out) {
      const a = document.createElement("a");
      a.href = out.dataUrl;
      a.download = `shopeecash-${link.shortCode}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    setBusy(false);
  };

  const share = async () => {
    setBusy(true);
    const out = await generatePng();
    setBusy(false);
    if (!out) return;
    const file = new File([out.blob], `shopeecash-${link.shortCode}.png`, { type: "image/png" });
    const text = `Tôi vừa tiết kiệm ${totalSavings.toLocaleString("vi-VN")}đ nhờ ShopeeCash MMO! ${shortUrl}`;
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({ files: [file], text, title: "Hoá đơn tiết kiệm" });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Đã copy text", description: "Trình duyệt không hỗ trợ share file. Hãy tải ảnh và đính kèm thủ công." });
    } catch {
      toast({ title: "Không hỗ trợ chia sẻ", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="flex items-center gap-1 text-xs text-gray-500 hover:text-orange-600 transition-colors">
          <Receipt className="w-3.5 h-3.5" /> Thẻ
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-sm p-0 overflow-hidden max-h-[92vh] overflow-y-auto">
        <DialogHeader className="px-5 pt-5">
          <DialogTitle className="text-base">Thẻ tiết kiệm để chia sẻ</DialogTitle>
          <DialogDescription className="text-xs">Tải về hoặc chia sẻ trực tiếp lên TikTok, Facebook</DialogDescription>
        </DialogHeader>

        <div className="p-4">
          {/* The actual receipt card to render */}
          <div
            ref={cardRef}
            className="relative w-full rounded-2xl overflow-hidden shadow-lg"
            style={{ aspectRatio: "9 / 16", maxWidth: "320px", margin: "0 auto", background: "linear-gradient(160deg, #fff7ed 0%, #fed7aa 50%, #fb923c 100%)" }}
          >
            <div className="absolute inset-0 flex flex-col px-5 py-6">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center">
                  <Wallet className="w-4 h-4 text-white" />
                </div>
                <span className="text-sm font-black text-orange-700">ShopeeCash MMO</span>
              </div>

              <div className="text-center mt-6 mb-4">
                <p className="text-[11px] font-bold text-orange-700 uppercase tracking-widest mb-2">Hôm nay tôi tiết kiệm</p>
                <p className="text-5xl font-black text-orange-600 leading-none">
                  {totalSavings.toLocaleString("vi-VN")}<span className="text-2xl">đ</span>
                </p>
                <p className="text-xs text-orange-700/80 mt-2">nhờ link hoàn tiền {link.cashbackPercent}%</p>
              </div>

              {link.productImageUrl ? (
                <div className="bg-white/80 backdrop-blur-sm rounded-xl p-3 mt-2 flex gap-2 items-center shadow-sm">
                  <img src={link.productImageUrl} alt="" crossOrigin="anonymous" className="w-12 h-12 rounded-lg object-cover bg-gray-100" onError={e => (e.currentTarget.style.display = "none")} />
                  <p className="text-[11px] font-semibold text-gray-700 line-clamp-2 flex-1 leading-tight">{link.productTitle}</p>
                </div>
              ) : (
                <div className="bg-white/80 backdrop-blur-sm rounded-xl p-3 mt-2 shadow-sm">
                  <p className="text-[11px] font-semibold text-gray-700 line-clamp-2 leading-tight text-center">{link.productTitle}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="bg-white/70 backdrop-blur-sm rounded-lg p-2 text-center">
                  <p className="text-base font-black text-orange-600">{link.orderCount}</p>
                  <p className="text-[9px] text-orange-700/70 uppercase font-bold">đơn</p>
                </div>
                <div className="bg-white/70 backdrop-blur-sm rounded-lg p-2 text-center">
                  <p className="text-base font-black text-orange-600">{link.clickCount}</p>
                  <p className="text-[9px] text-orange-700/70 uppercase font-bold">clicks</p>
                </div>
              </div>

              <div className="mt-auto pt-3 flex items-end justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] text-orange-700/70 uppercase font-bold mb-0.5">Quét để mua + nhận hoàn tiền</p>
                  <p className="text-[10px] font-mono text-orange-700 truncate">{shortUrl.replace(/^https?:\/\//, "")}</p>
                </div>
                <div className="bg-white p-1.5 rounded-lg shrink-0 shadow-sm">
                  <QRCodeSVG value={shortUrl} size={56} bgColor="#ffffff" fgColor="#9a3412" />
                </div>
              </div>

              <div className="absolute top-3 right-4 text-[9px] font-bold text-orange-700/60 uppercase tracking-wider">
                {plat.label}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="px-5 pb-5 gap-2">
          <Button variant="outline" onClick={download} disabled={busy} className="flex-1">
            <Download className="w-4 h-4 mr-1.5" /> {busy ? "..." : "Tải PNG"}
          </Button>
          <Button onClick={share} disabled={busy} className="flex-1 bg-orange-500 hover:bg-orange-600">
            <Share2 className="w-4 h-4 mr-1.5" /> Chia sẻ
          </Button>
        </DialogFooter>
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
            <ReceiptCardDialog link={link} shortUrl={shortUrl} />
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
  const [successLink, setSuccessLink] = useState<ShopLink | null>(null);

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

  const onCreated = (link?: ShopLink) => {
    load();
    if (link) setSuccessLink(link);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <SuccessLinkModal
        link={successLink}
        shortUrl={successLink ? getShortUrl(successLink.shortCode) : ""}
        onClose={() => setSuccessLink(null)}
      />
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
              <BulkLinkDialog onCreated={onCreated} />
            </>
          )}
          <CreateLinkDialog onCreated={onCreated} />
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
            <CreateLinkDialog onCreated={onCreated} />
            <BulkLinkDialog onCreated={onCreated} />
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
