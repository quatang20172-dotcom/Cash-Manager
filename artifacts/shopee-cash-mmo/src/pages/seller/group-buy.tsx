import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader } from "@/components/ui/loader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Plus, Users, ExternalLink, Share2, Copy, ShoppingBag, Sparkles, Clock, CheckCircle2, LogOut, Trophy } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }

const PLATFORMS: Record<string, { label: string; color: string; bg: string }> = {
  shopee: { label: "Shopee", color: "text-orange-600", bg: "bg-orange-50" },
  lazada: { label: "Lazada", color: "text-blue-800", bg: "bg-blue-50" },
  tiktok: { label: "TikTok", color: "text-gray-900", bg: "bg-gray-50" },
};

type GroupBuy = {
  id: number;
  organizerId: number;
  organizerName: string | null;
  productUrl: string;
  productTitle: string;
  productImageUrl: string | null;
  platform: string;
  targetMembers: number;
  currentMembers: number;
  bonusMultiplier: string;
  shareCode: string;
  status: "open" | "closed" | "fulfilled" | "expired";
  expiresAt: string;
  createdAt: string;
  joined: boolean;
  isMine: boolean;
};

async function api(path: string, opts?: RequestInit) {
  const t = getToken();
  return fetch(`${BASE}/api/group-buy${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(opts?.headers || {}) },
  });
}

function timeLeft(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Hết hạn";
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  if (h >= 24) return `${Math.floor(h / 24)} ngày`;
  if (h > 0) return `${h}h ${m}p`;
  return `${m} phút`;
}

function CreateGroupDialog({ onCreated, autoOpen, prefill }: { onCreated: () => void; autoOpen?: boolean; prefill?: { productUrl?: string; productTitle?: string; productImageUrl?: string } }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [form, setForm] = useState({
    productUrl: prefill?.productUrl ?? "",
    productTitle: prefill?.productTitle ?? "",
    productImageUrl: prefill?.productImageUrl ?? "",
    targetMembers: "5",
    durationHours: "24",
    bonusMultiplier: "1.5",
  });
  const [detected, setDetected] = useState(!!prefill?.productTitle);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);

  const reset = () => { setForm({ productUrl: "", productTitle: "", productImageUrl: "", targetMembers: "5", durationHours: "24", bonusMultiplier: "1.5" }); setDetected(false); };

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
        setForm(f => ({ ...f, productTitle: f.productTitle || d.suggestedTitle || "", productImageUrl: f.productImageUrl || d.suggestedImage || "" }));
        setDetected(true);
      }
    } finally { setPreviewing(false); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api("/", {
        method: "POST",
        body: JSON.stringify({
          productUrl: form.productUrl,
          productTitle: form.productTitle,
          productImageUrl: form.productImageUrl || undefined,
          targetMembers: parseInt(form.targetMembers) || 5,
          durationHours: parseInt(form.durationHours) || 24,
          bonusMultiplier: parseFloat(form.bonusMultiplier) || 1.5,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Lỗi");
      toast({ title: "🎉 Đã mở nhóm Mua chung!", description: `Chia sẻ link cho ${form.targetMembers} người để mở khoá bonus x${form.bonusMultiplier}.` });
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
          <Plus className="w-4 h-4 mr-2" /> Mở nhóm Mua chung
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mở nhóm Mua chung</DialogTitle>
          <DialogDescription>Đủ thành viên trong thời hạn → cả nhóm nhận bonus cashback nhân lên.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>URL sản phẩm *</Label>
            <div className="relative">
              <Input value={form.productUrl} onChange={e => { setForm(f => ({ ...f, productUrl: e.target.value })); setDetected(false); }} onBlur={onUrlBlur} placeholder="https://shopee.vn/..." required />
              {previewing && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500">...</span>}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Tên sản phẩm *</Label>
              {detected && form.productTitle && <span className="text-[10px] font-bold text-green-600 flex items-center gap-1"><Sparkles className="w-3 h-3" /> Tự điền</span>}
            </div>
            <Input value={form.productTitle} onChange={e => setForm(f => ({ ...f, productTitle: e.target.value }))} required />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label className="text-xs">Số người</Label>
              <Input type="number" min={2} max={50} value={form.targetMembers} onChange={e => setForm(f => ({ ...f, targetMembers: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Thời hạn (giờ)</Label>
              <Input type="number" min={1} max={168} value={form.durationHours} onChange={e => setForm(f => ({ ...f, durationHours: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-orange-600 font-bold">Bonus x</Label>
              <Input type="number" min={1} max={5} step={0.1} value={form.bonusMultiplier} onChange={e => setForm(f => ({ ...f, bonusMultiplier: e.target.value }))} className="border-orange-300" />
            </div>
          </div>

          {form.productImageUrl && (
            <img src={form.productImageUrl} alt="" className="w-20 h-20 rounded-lg object-cover bg-gray-50 border border-gray-100" onError={e => (e.currentTarget.style.display = "none")} />
          )}

          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full bg-orange-500 hover:bg-orange-600">
              {loading ? "Đang mở..." : "Mở nhóm"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function GroupCard({ g, onUpdate }: { g: GroupBuy; onUpdate: () => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const plat = PLATFORMS[g.platform] || PLATFORMS.shopee;
  const pct = Math.min(100, (g.currentMembers / g.targetMembers) * 100);
  const fulfilled = g.status === "fulfilled" || g.currentMembers >= g.targetMembers;
  const shareUrl = `${window.location.origin}${BASE}/group-buy?code=${g.shareCode}`;

  const join = async () => {
    setBusy(true);
    try {
      const res = await api(`/${g.id}/join`, { method: "POST" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message || "Lỗi");
      toast({ title: "✅ Đã tham gia nhóm!", description: d.status === "fulfilled" ? `Đủ người! Bonus x${Number(g.bonusMultiplier)} đã kích hoạt 🎉` : "Hãy mời thêm bạn để mở khoá bonus." });
      onUpdate();
    } catch (err) {
      toast({ title: "Lỗi", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
    } finally { setBusy(false); }
  };

  const leave = async () => {
    if (!confirm("Rời nhóm này?")) return;
    setBusy(true);
    try {
      const res = await api(`/${g.id}/leave`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message);
      toast({ title: "Đã rời nhóm" });
      onUpdate();
    } catch (err) {
      toast({ title: "Lỗi", description: err instanceof Error ? err.message : "Lỗi không xác định", variant: "destructive" });
    } finally { setBusy(false); }
  };

  const share = async () => {
    const text = `Mua chung "${g.productTitle}" với mình — đủ ${g.targetMembers} người là cả nhóm nhận bonus cashback x${Number(g.bonusMultiplier)}! ${shareUrl}`;
    if (navigator.share) {
      try { await navigator.share({ title: g.productTitle, text, url: shareUrl }); return; }
      catch (err) { if ((err as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Đã copy nội dung chia sẻ" });
    } catch {
      toast({ title: "Không thể chia sẻ", variant: "destructive" });
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 space-y-3">
        <div className="flex gap-3">
          {g.productImageUrl ? (
            <img src={g.productImageUrl} alt="" className="w-14 h-14 rounded-xl object-cover bg-gray-50 shrink-0" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center shrink-0"><ShoppingBag className="w-6 h-6 text-gray-300" /></div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-gray-800 line-clamp-2 leading-snug">{g.productTitle}</p>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${plat.bg} ${plat.color}`}>{plat.label}</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 flex items-center gap-1"><Trophy className="w-2.5 h-2.5" /> Bonus x{Number(g.bonusMultiplier)}</span>
              {g.isMine && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">Bạn tạo</span>}
              {!g.isMine && g.joined && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-50 text-green-700">Đã tham gia</span>}
            </div>
            {g.organizerName && <p className="text-[10px] text-gray-400 mt-1">bởi {g.organizerName}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-gray-700 flex items-center gap-1"><Users className="w-3 h-3" /> {g.currentMembers}/{g.targetMembers} người</span>
            <span className={`flex items-center gap-1 ${fulfilled ? "text-green-600" : "text-gray-500"}`}>
              {fulfilled ? <><CheckCircle2 className="w-3 h-3" /> Đã đủ!</> : <><Clock className="w-3 h-3" /> Còn {timeLeft(g.expiresAt)}</>}
            </span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full transition-all ${fulfilled ? "bg-green-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          {fulfilled ? (
            <Button asChild size="sm" className="flex-1 bg-green-500 hover:bg-green-600">
              <a href={g.productUrl} target="_blank" rel="noreferrer"><ExternalLink className="w-3.5 h-3.5 mr-1" /> Mua ngay nhận x{Number(g.bonusMultiplier)}</a>
            </Button>
          ) : g.joined ? (
            <>
              <Button size="sm" onClick={share} className="flex-1 bg-orange-500 hover:bg-orange-600">
                <Share2 className="w-3.5 h-3.5 mr-1" /> Mời bạn
              </Button>
              {!g.isMine && (
                <Button variant="outline" size="sm" onClick={leave} disabled={busy} className="text-gray-500">
                  <LogOut className="w-3.5 h-3.5" />
                </Button>
              )}
            </>
          ) : (
            <Button size="sm" onClick={join} disabled={busy} className="flex-1 bg-orange-500 hover:bg-orange-600">
              <Users className="w-3.5 h-3.5 mr-1" /> {busy ? "..." : "Tham gia nhóm"}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => navigator.clipboard.writeText(shareUrl)} className="text-gray-500">
            <Copy className="w-3.5 h-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SellerGroupBuy() {
  const { toast } = useToast();
  const [items, setItems] = useState<GroupBuy[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "joined" | "mine">("all");
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [prefill, setPrefill] = useState<{ productUrl?: string; productTitle?: string; productImageUrl?: string } | null>(null);
  const [autoOpenCreate, setAutoOpenCreate] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api("/");
      if (res.ok) setItems(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  // Prefill create form from ?url=&title=&img= (from /affiliate CTA)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const url = p.get("url");
    if (!url || p.get("code")) return;
    setPrefill({ productUrl: url, productTitle: p.get("title") || undefined, productImageUrl: p.get("img") || undefined });
    setAutoOpenCreate(true);
  }, []);

  // Deep-link via ?code=XXXX → fetch that group, scroll to it, prompt join
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (!code) return;
    (async () => {
      try {
        const res = await api(`/${encodeURIComponent(code)}`);
        if (!res.ok) {
          toast({ title: "Không tìm thấy nhóm", description: `Mã ${code} không hợp lệ hoặc đã đóng`, variant: "destructive" });
          return;
        }
        const g = await res.json();
        await load();
        setHighlightedId(g.id);
        setTimeout(() => {
          const el = document.getElementById(`group-${g.id}`);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.classList.add("ring-4", "ring-orange-300");
        }, 250);
        if (!g.joined) {
          toast({ title: `Bạn được mời vào nhóm "${g.productTitle}"`, description: "Bấm Tham gia để cùng săn bonus." });
        }
      } catch {}
    })();
  }, []);

  const filtered = filter === "all" ? items : filter === "joined" ? items.filter(i => i.joined) : items.filter(i => i.isMine);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2"><Users className="w-6 h-6 text-orange-500" /> Mua chung</h1>
          <p className="text-sm text-gray-500 mt-1">Gom đủ người mua cùng SKU trong thời hạn → cả nhóm nhận bonus cashback nhân lên</p>
        </div>
        <CreateGroupDialog onCreated={load} autoOpen={autoOpenCreate} prefill={prefill ?? undefined} />
      </div>

      <div className="bg-gradient-to-r from-purple-50 to-orange-50 border border-orange-100 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-orange-500 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-gray-900 mb-1">Cách hoạt động</p>
            <p className="text-sm text-gray-600 leading-relaxed">
              Mở nhóm → đặt mục tiêu (ví dụ 5 người trong 24h) → chia sẻ link cho bạn bè. Khi đủ người, cả nhóm cùng được
              <span className="font-bold text-purple-600"> bonus cashback x1.5</span> trên đơn của mỗi thành viên.
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        {(["all", "joined", "mine"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${filter === f ? "bg-orange-500 text-white" : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"}`}>
            {f === "all" ? "Tất cả nhóm" : f === "joined" ? "Đã tham gia" : "Bạn tạo"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader size="lg" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 text-center">
          <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-orange-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-700 mb-2">Chưa có nhóm Mua chung nào</h3>
          <p className="text-sm text-gray-400 mb-6 max-w-sm mx-auto">Mở nhóm đầu tiên — chia sẻ link để mời bạn bè cùng săn bonus.</p>
          <CreateGroupDialog onCreated={load} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(g => (
            <div key={g.id} id={`group-${g.id}`} className={`rounded-2xl transition-shadow ${highlightedId === g.id ? "ring-4 ring-orange-300" : ""}`}>
              <GroupCard g={g} onUpdate={load} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
