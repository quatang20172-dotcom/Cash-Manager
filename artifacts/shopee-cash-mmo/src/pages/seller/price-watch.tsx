import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Bell, Plus, Trash2, ExternalLink, RefreshCw, Target, ShoppingBag, Sparkles, CheckCircle2, Clock } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }

const PLATFORMS: Record<string, { label: string; color: string; bg: string }> = {
  shopee: { label: "Shopee", color: "text-orange-600", bg: "bg-orange-50" },
  lazada: { label: "Lazada", color: "text-blue-800", bg: "bg-blue-50" },
  tiktok: { label: "TikTok", color: "text-gray-900", bg: "bg-gray-50" },
};

type PriceWatch = {
  id: number;
  productUrl: string;
  productTitle: string;
  productImageUrl: string | null;
  platform: string;
  targetPrice: string;
  currentPrice: string | null;
  status: "active" | "triggered" | "expired";
  createdAt: string;
  triggeredAt: string | null;
  lastCheckedAt: string | null;
};

async function api(path: string, opts?: RequestInit) {
  const t = getToken();
  return fetch(`${BASE}/api/price-watch${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts?.headers || {}) },
  });
}

function fmtVND(n: number | string | null | undefined) {
  if (n == null) return "—";
  return Number(n).toLocaleString("vi-VN") + "đ";
}

function CreateWatchDialog({ onCreated, autoOpen, prefill }: { onCreated: () => void; autoOpen?: boolean; prefill?: { productUrl?: string; productTitle?: string; productImageUrl?: string; currentPrice?: string } }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [form, setForm] = useState({
    productUrl: prefill?.productUrl ?? "",
    productTitle: prefill?.productTitle ?? "",
    productImageUrl: prefill?.productImageUrl ?? "",
    targetPrice: "",
    currentPrice: prefill?.currentPrice ?? "",
  });
  const [detected, setDetected] = useState(!!prefill?.productTitle);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);

  const reset = () => { setForm({ productUrl: "", productTitle: "", productImageUrl: "", targetPrice: "", currentPrice: "" }); setDetected(false); };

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
          productTitle: f.productTitle || d.suggestedTitle || "",
          productImageUrl: f.productImageUrl || d.suggestedImage || "",
        }));
        setDetected(true);
      } else setDetected(false);
    } finally { setPreviewing(false); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseInt(form.targetPrice.replace(/[^\d]/g, ""));
    if (!target || target <= 0) { toast({ title: "Giá mục tiêu không hợp lệ", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const res = await api("/", {
        method: "POST",
        body: JSON.stringify({
          productUrl: form.productUrl,
          productTitle: form.productTitle,
          productImageUrl: form.productImageUrl || undefined,
          targetPrice: target,
          currentPrice: form.currentPrice ? parseInt(form.currentPrice.replace(/[^\d]/g, "")) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Lỗi");
      toast({ title: "Đã thêm vào danh sách săn deal!", description: `Bạn sẽ nhận thông báo khi "${form.productTitle}" về giá ${fmtVND(target)}.` });
      setOpen(false);
      reset();
      onCreated();
    } catch (err) {
      toast({ title: "Lỗi", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
    } finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-orange-500 hover:bg-orange-600">
          <Plus className="w-4 h-4 mr-2" /> Săn deal mới
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Săn deal hộ — đặt giá kỳ vọng</DialogTitle>
          <DialogDescription>Dán link sản phẩm + giá bạn muốn. Khi sản phẩm về giá đó, hệ thống sẽ báo bạn ngay.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>URL sản phẩm *</Label>
            <div className="relative">
              <Input value={form.productUrl} onChange={e => { setForm(f => ({ ...f, productUrl: e.target.value })); setDetected(false); }} onBlur={onUrlBlur} placeholder="https://shopee.vn/..." required />
              {previewing && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500">Đang kiểm tra...</span>}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Tên sản phẩm *</Label>
              {detected && form.productTitle && <span className="text-[10px] font-bold text-green-600 flex items-center gap-1"><Sparkles className="w-3 h-3" /> Tự điền</span>}
            </div>
            <Input value={form.productTitle} onChange={e => setForm(f => ({ ...f, productTitle: e.target.value }))} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Giá hiện tại (tuỳ chọn)</Label>
              <Input value={form.currentPrice} onChange={e => setForm(f => ({ ...f, currentPrice: e.target.value }))} placeholder="VD: 250000" inputMode="numeric" />
            </div>
            <div className="space-y-2">
              <Label className="text-orange-600 font-bold">Giá mục tiêu *</Label>
              <Input value={form.targetPrice} onChange={e => setForm(f => ({ ...f, targetPrice: e.target.value }))} placeholder="VD: 200000" required inputMode="numeric" className="border-orange-300 focus-visible:ring-orange-400" />
            </div>
          </div>

          {form.productImageUrl && (
            <img src={form.productImageUrl} alt="" className="w-20 h-20 rounded-lg object-cover bg-gray-50 border border-gray-100" onError={e => (e.currentTarget.style.display = "none")} />
          )}

          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full bg-orange-500 hover:bg-orange-600">
              {loading ? "Đang thêm..." : "Bắt đầu săn deal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WatchCard({ w, onUpdate }: { w: PriceWatch; onUpdate: () => void }) {
  const { toast } = useToast();
  const plat = PLATFORMS[w.platform] || PLATFORMS.shopee;
  const [busy, setBusy] = useState(false);

  const target = Number(w.targetPrice);
  const current = w.currentPrice != null ? Number(w.currentPrice) : null;
  const diff = current != null ? current - target : null;
  const pct = current && target ? Math.max(0, Math.min(100, (target / current) * 100)) : 0;

  const refresh = async () => {
    setBusy(true);
    try {
      const res = await api(`/${w.id}/refresh`, { method: "POST" });
      if (res.ok) {
        const d = await res.json();
        if (d.status === "triggered") toast({ title: "🎯 Đã đến giá mục tiêu!", description: `${w.productTitle} hiện đang ở ${fmtVND(d.currentPrice)}` });
      }
    } finally { setBusy(false); onUpdate(); }
  };

  const trigger = async () => {
    setBusy(true);
    try {
      const res = await api(`/${w.id}/trigger`, { method: "POST" });
      if (res.ok) toast({ title: "🎯 Đã giả lập đến giá mục tiêu" });
    } finally { setBusy(false); onUpdate(); }
  };

  const del = async () => {
    if (!confirm("Xoá lệnh săn deal này?")) return;
    await api(`/${w.id}`, { method: "DELETE" });
    toast({ title: "Đã xoá" });
    onUpdate();
  };

  return (
    <Card className={`overflow-hidden ${w.status === "expired" ? "opacity-60" : ""}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex gap-3">
          {w.productImageUrl ? (
            <img src={w.productImageUrl} alt="" className="w-14 h-14 rounded-xl object-cover bg-gray-50 shrink-0" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center shrink-0"><ShoppingBag className="w-6 h-6 text-gray-300" /></div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-gray-800 line-clamp-2 leading-snug">{w.productTitle}</p>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${plat.bg} ${plat.color}`}>{plat.label}</span>
              {w.status === "active" && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 flex items-center gap-1"><Clock className="w-2.5 h-2.5" /> Đang theo dõi</span>}
              {w.status === "triggered" && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-50 text-green-700 flex items-center gap-1"><CheckCircle2 className="w-2.5 h-2.5" /> Đã đến giá!</span>}
              {w.status === "expired" && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">Hết hạn</span>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-gray-50 rounded-xl p-3">
          <div>
            <p className="text-[10px] text-gray-400 uppercase font-bold">Giá hiện tại</p>
            <p className={`text-base font-black ${current != null && current <= target ? "text-green-600" : "text-gray-700"}`}>{fmtVND(current)}</p>
          </div>
          <div>
            <p className="text-[10px] text-orange-600 uppercase font-bold flex items-center gap-1"><Target className="w-2.5 h-2.5" /> Mục tiêu</p>
            <p className="text-base font-black text-orange-600">{fmtVND(target)}</p>
          </div>
        </div>

        {current != null && (
          <div className="space-y-1">
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${w.status === "triggered" ? "bg-green-500" : "bg-orange-500"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-gray-500">
              {diff != null && diff > 0 ? `Cần giảm thêm ${fmtVND(diff)} nữa` : "Đã đạt mục tiêu! 🎉"}
            </p>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          {w.status === "triggered" ? (
            <Button asChild size="sm" className="flex-1 bg-green-500 hover:bg-green-600">
              <a href={w.productUrl} target="_blank" rel="noreferrer"><ExternalLink className="w-3.5 h-3.5 mr-1" /> Mua ngay</a>
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" className="flex-1" onClick={refresh} disabled={busy}>
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${busy ? "animate-spin" : ""}`} /> Kiểm tra
              </Button>
              <Button variant="outline" size="sm" onClick={trigger} disabled={busy} className="border-orange-200 text-orange-600">
                <Sparkles className="w-3.5 h-3.5 mr-1" /> Demo
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={del} className="text-red-500 hover:text-red-600">
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SellerPriceWatch() {
  const [items, setItems] = useState<PriceWatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [prefill, setPrefill] = useState<{ productUrl?: string; productTitle?: string; productImageUrl?: string; currentPrice?: string } | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api("/");
      if (res.ok) setItems(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const url = p.get("url");
    if (!url) return;
    setPrefill({
      productUrl: url,
      productTitle: p.get("title") || undefined,
      productImageUrl: p.get("img") || undefined,
      currentPrice: p.get("price") || undefined,
    });
    setAutoOpen(true);
  }, []);

  const active = items.filter(i => i.status === "active").length;
  const triggered = items.filter(i => i.status === "triggered").length;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2"><Target className="w-6 h-6 text-orange-500" /> Săn deal hộ</h1>
          <p className="text-sm text-gray-500 mt-1">Đặt giá kỳ vọng — hệ thống tự theo dõi và báo bạn ngay khi sản phẩm về giá</p>
        </div>
        <CreateWatchDialog onCreated={load} autoOpen={autoOpen} prefill={prefill ?? undefined} />
      </div>

      <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-100 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-gray-900 mb-1">Cách hoạt động</p>
            <p className="text-sm text-gray-600 leading-relaxed">
              Dán link sản phẩm + đặt giá bạn muốn. Khi giá về mức đó, bạn nhận thông báo + link hoàn tiền sẵn sàng để mua.
              <span className="block mt-1 text-xs text-orange-600 font-semibold">Demo: Bấm "Demo" để giả lập sản phẩm về giá ngay.</span>
            </p>
          </div>
        </div>
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Tổng lệnh", value: items.length, color: "text-orange-600" },
            { label: "Đang theo dõi", value: active, color: "text-amber-600" },
            { label: "Đã đến giá", value: triggered, color: "text-green-600" },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4 text-center shadow-sm">
              <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 text-center">
          <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Target className="w-8 h-8 text-orange-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-700 mb-2">Chưa có lệnh săn deal nào</h3>
          <p className="text-sm text-gray-400 mb-6 max-w-sm mx-auto">Dán link sản phẩm + đặt giá kỳ vọng để hệ thống theo dõi giúp bạn.</p>
          <CreateWatchDialog onCreated={load} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map(w => <WatchCard key={w.id} w={w} onUpdate={load} />)}
        </div>
      )}
    </div>
  );
}
