import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import {
  Heart, Plus, Trash2, ExternalLink, Copy, Check, Tag, StickyNote,
  ShoppingBag, Search, Filter, MoreHorizontal, X, Edit2, Save,
  ChevronDown, Package, Link2, AlertCircle, BookmarkCheck, Sparkles, Clock
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(p: string) { return `${BASE}/api/wishlist${p}`; }
function authH() { return { Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" }; }

interface SavedProduct {
  id: number; userId: number; url: string; title: string | null;
  imageUrl: string | null; price: string | null; platform: string;
  notes: string | null; tag: string | null; isPurchased: boolean;
  cashbackPercent: string; createdAt: string;
}

const PLATFORM_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  shopee:  { label: "Shopee",  color: "text-red-600",    bg: "bg-red-50",    dot: "bg-red-500"  },
  lazada:  { label: "Lazada",  color: "text-blue-700",   bg: "bg-blue-50",   dot: "bg-blue-500" },
  tiktok:  { label: "TikTok",  color: "text-gray-900",   bg: "bg-gray-100",  dot: "bg-gray-800" },
  unknown: { label: "Khác",    color: "text-gray-500",   bg: "bg-gray-50",   dot: "bg-gray-400" },
};

function platformIcon(platform: string) {
  if (platform === "shopee") return "🛍️";
  if (platform === "lazada") return "🛒";
  if (platform === "tiktok") return "🎵";
  return "🔗";
}

function fmtPrice(p: string | null) {
  if (!p) return null;
  const n = parseFloat(p);
  if (isNaN(n)) return null;
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
}

// ── Add Form ──────────────────────────────────────────────────────
function AddForm({ onAdd }: { onAdd: (item: SavedProduct) => void }) {
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [tag, setTag] = useState("");
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(api(""), { method: "POST", headers: authH(), body: JSON.stringify({ url: url.trim(), notes: notes.trim() || null, tag: tag.trim() || null }) });
      if (!res.ok) {
        const d = await res.json();
        toast({ title: "Lỗi", description: d.message, variant: "destructive" });
        return;
      }
      const item = await res.json();
      onAdd(item);
      setUrl(""); setNotes(""); setTag(""); setExpanded(false);
      toast({ title: "Đã lưu sản phẩm!", description: item.title ?? "Sản phẩm đã được thêm vào danh sách yêu thích." });
    } finally { setAdding(false); }
  }

  function detectPlatform(u: string) {
    try { const h = new URL(u).hostname; if (h.includes("shopee")) return "shopee"; if (h.includes("lazada")) return "lazada"; if (h.includes("tiktok")) return "tiktok"; } catch {}
    return null;
  }
  const detectedPlatform = detectPlatform(url);
  const pc = detectedPlatform ? PLATFORM_CONFIG[detectedPlatform] : null;

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input ref={inputRef} value={url} onChange={e => setUrl(e.target.value)}
              placeholder="Dán link sản phẩm từ Shopee, Lazada, TikTok..."
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
            {pc && (
              <div className={`absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 ${pc.color}`}>
                <span className="text-xs font-bold">{platformIcon(detectedPlatform!)} {pc.label}</span>
              </div>
            )}
          </div>
          <button type="button" onClick={() => setExpanded(!expanded)}
            className="px-3 py-2.5 border border-gray-200 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors">
            <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
          <button type="submit" disabled={adding || !url.trim()}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 disabled:opacity-50 transition-colors shadow-sm shadow-orange-100">
            {adding ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
            {adding ? "Đang lưu..." : "Lưu"}
          </button>
        </div>

        {expanded && (
          <div className="grid sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-gray-50">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Ghi chú</label>
              <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Vd: Mua cho sinh nhật, giảm 30%..."
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Nhãn</label>
              <input value={tag} onChange={e => setTag(e.target.value)} placeholder="Vd: Quần áo, Điện tử..."
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-200" />
            </div>
          </div>
        )}
      </div>
    </form>
  );
}

// ── Product Card ──────────────────────────────────────────────────
function ProductCard({ item, onUpdate, onDelete }: {
  item: SavedProduct;
  onUpdate: (id: number, data: Partial<SavedProduct>) => void;
  onDelete: (id: number) => void;
}) {
  const [copiedId, setCopiedId] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteVal, setNoteVal] = useState(item.notes ?? "");
  const [showMenu, setShowMenu] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const pc = PLATFORM_CONFIG[item.platform] ?? PLATFORM_CONFIG.unknown;

  async function copyAffiliateLink() {
    const affiliateUrl = `${BASE}/affiliate?url=${encodeURIComponent(item.url)}`;
    await navigator.clipboard.writeText(affiliateUrl);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
    toast({ title: "Đã copy link affiliate!", description: "Chia sẻ link này để nhận cashback." });
  }

  async function togglePurchased() {
    const newVal = !item.isPurchased;
    onUpdate(item.id, { isPurchased: newVal });
    await fetch(api(`/${item.id}`), { method: "PATCH", headers: authH(), body: JSON.stringify({ isPurchased: newVal }) });
  }

  async function saveNote() {
    setEditingNote(false);
    onUpdate(item.id, { notes: noteVal || null });
    await fetch(api(`/${item.id}`), { method: "PATCH", headers: authH(), body: JSON.stringify({ notes: noteVal || null }) });
  }

  return (
    <div className={`group relative bg-white rounded-2xl border overflow-hidden transition-all hover:shadow-lg ${item.isPurchased ? "border-green-200 opacity-75" : "border-gray-100 hover:border-orange-100 hover:shadow-orange-50"}`}>
      {/* Purchased overlay */}
      {item.isPurchased && (
        <div className="absolute top-2 left-2 z-10 flex items-center gap-1 bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
          <BookmarkCheck className="w-3 h-3" /> Đã mua
        </div>
      )}

      {/* Menu */}
      <div className="absolute top-2 right-2 z-10">
        <button onClick={() => setShowMenu(!showMenu)}
          className="w-7 h-7 rounded-lg bg-white/80 backdrop-blur-sm border border-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 opacity-0 group-hover:opacity-100 transition-all shadow-sm">
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>
        {showMenu && (
          <div className="absolute right-0 top-8 bg-white border border-gray-100 rounded-xl shadow-lg py-1 w-40 z-20" onClick={() => setShowMenu(false)}>
            <button onClick={togglePurchased} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50">
              <BookmarkCheck className="w-3.5 h-3.5 text-green-500" />
              {item.isPurchased ? "Bỏ đánh dấu mua" : "Đánh dấu đã mua"}
            </button>
            <button onClick={() => setEditingNote(true)} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50">
              <StickyNote className="w-3.5 h-3.5 text-blue-500" /> Chỉnh sửa ghi chú
            </button>
            <a href={item.url} target="_blank" rel="noopener" className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50">
              <ExternalLink className="w-3.5 h-3.5 text-gray-400" /> Mở link gốc
            </a>
            <div className="border-t border-gray-50 mt-1" />
            <button onClick={() => { if (confirm("Xóa sản phẩm này?")) onDelete(item.id); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-500 hover:bg-red-50">
              <Trash2 className="w-3.5 h-3.5" /> Xóa
            </button>
          </div>
        )}
      </div>

      {/* Image */}
      <div className="h-40 bg-gray-50 overflow-hidden">
        {item.imageUrl && !imgError ? (
          <img src={item.imageUrl} alt={item.title ?? "Sản phẩm"} onError={() => setImgError(true)}
            className={`w-full h-full object-cover transition-transform group-hover:scale-105 ${item.isPurchased ? "grayscale" : ""}`} />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-10 h-10 text-gray-200" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3.5 space-y-2.5">
        {/* Platform + tag */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${pc.bg} ${pc.color} flex items-center gap-1`}>
            <span className={`w-1.5 h-1.5 rounded-full ${pc.dot}`} />
            {pc.label}
          </span>
          {item.tag && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 flex items-center gap-1">
              <Tag className="w-2.5 h-2.5" /> {item.tag}
            </span>
          )}
          <span className="ml-auto text-[10px] font-black text-green-600 bg-green-50 px-1.5 py-0.5 rounded-md">
            -{item.cashbackPercent}%
          </span>
        </div>

        {/* Title */}
        {item.title ? (
          <p className="text-sm font-semibold text-gray-800 line-clamp-2 leading-snug">{item.title}</p>
        ) : (
          <p className="text-sm text-gray-400 italic truncate">{item.url.slice(0, 50)}...</p>
        )}

        {/* Price */}
        {item.price && (
          <p className="text-sm font-bold text-orange-500">{fmtPrice(item.price)}</p>
        )}

        {/* Note */}
        {editingNote ? (
          <div className="flex items-center gap-1.5">
            <input value={noteVal} onChange={e => setNoteVal(e.target.value)} autoFocus
              placeholder="Ghi chú..." onKeyDown={e => e.key === "Enter" && saveNote()}
              className="flex-1 text-xs border border-orange-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-200" />
            <button onClick={saveNote} className="p-1.5 bg-orange-500 text-white rounded-lg"><Save className="w-3 h-3" /></button>
            <button onClick={() => { setEditingNote(false); setNoteVal(item.notes ?? ""); }} className="p-1.5 bg-gray-100 text-gray-500 rounded-lg"><X className="w-3 h-3" /></button>
          </div>
        ) : item.notes ? (
          <button onClick={() => setEditingNote(true)} className="flex items-start gap-1.5 text-left w-full group/note">
            <StickyNote className="w-3 h-3 text-blue-400 mt-0.5 shrink-0" />
            <p className="text-xs text-gray-500 line-clamp-1 group-hover/note:text-blue-500">{item.notes}</p>
          </button>
        ) : null}

        {/* Actions */}
        <div className="flex gap-2 pt-0.5">
          <button onClick={copyAffiliateLink}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
              copiedId ? "bg-green-500 text-white" : "bg-orange-500 text-white hover:bg-orange-600"
            } shadow-sm`}>
            {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedId ? "Đã copy!" : "Copy link hoàn tiền"}
          </button>
          <a href={`${BASE}/affiliate?url=${encodeURIComponent(item.url)}`}
            className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-orange-500 hover:border-orange-200 hover:bg-orange-50 transition-colors"
            title="Mở trang tạo link">
            <Link2 className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────
export default function WishlistPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [items, setItems] = useState<SavedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [showPurchased, setShowPurchased] = useState(true);
  const [, navigate] = useLocation();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(api(""), { headers: authH() });
      if (res.ok) setItems(await res.json());
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) { navigate("/login"); return; }
    if (isAuthenticated) load();
  }, [isAuthenticated, isLoading, load]);

  function handleAdd(item: SavedProduct) { setItems(prev => [item, ...prev]); }

  function handleDelete(id: number) {
    setItems(prev => prev.filter(i => i.id !== id));
    fetch(api(`/${id}`), { method: "DELETE", headers: authH() });
  }

  function handleUpdate(id: number, data: Partial<SavedProduct>) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, ...data } : i));
  }

  const filtered = items.filter(item => {
    if (!showPurchased && item.isPurchased) return false;
    if (platformFilter !== "all" && item.platform !== platformFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (item.title?.toLowerCase().includes(q) || item.url.toLowerCase().includes(q) || item.tag?.toLowerCase().includes(q) || item.notes?.toLowerCase().includes(q));
    }
    return true;
  });

  const platformCounts = items.reduce((acc, i) => { acc[i.platform] = (acc[i.platform] ?? 0) + 1; return acc; }, {} as Record<string, number>);
  const purchasedCount = items.filter(i => i.isPurchased).length;

  if (isLoading) return <div className="flex items-center justify-center py-20"><span className="w-6 h-6 border-2 border-orange-300 border-t-orange-500 rounded-full animate-spin" /></div>;

  return (
    <div className="max-w-5xl mx-auto pb-16 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <Heart className="w-5 h-5 text-red-400 fill-red-400" /> Sản phẩm yêu thích
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {items.length} sản phẩm đã lưu · {purchasedCount} đã mua
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer">
              <input type="checkbox" checked={showPurchased} onChange={e => setShowPurchased(e.target.checked)} />
              Hiện đã mua
            </label>
          </div>
        )}
      </div>

      {/* Add form */}
      <AddForm onAdd={handleAdd} />

      {/* Stats bar */}
      {items.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Tổng sản phẩm", value: items.length, icon: "🛍️" },
            { label: "Chưa mua", value: items.filter(i => !i.isPurchased).length, icon: "⏳" },
            { label: "Đã mua", value: purchasedCount, icon: "✅" },
            { label: "Cashback TB", value: items.length ? `${(items.reduce((s, i) => s + parseFloat(i.cashbackPercent), 0) / items.length).toFixed(1)}%` : "0%", icon: "💰" },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-gray-100 px-4 py-3">
              <p className="text-[10px] text-gray-400 mb-1">{s.icon} {s.label}</p>
              <p className="text-lg font-black text-gray-800">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      {items.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm sản phẩm..."
              className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-200" />
          </div>
          <div className="flex gap-1">
            {[
              { key: "all", label: "Tất cả", count: items.length },
              ...Object.entries(platformCounts).map(([k, v]) => ({ key: k, label: PLATFORM_CONFIG[k]?.label ?? k, count: v }))
            ].map(f => (
              <button key={f.key} onClick={() => setPlatformFilter(f.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  platformFilter === f.key ? "bg-orange-500 text-white shadow-sm" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}>
                {f.label} <span className="opacity-70">({f.count})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-72 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 && items.length === 0 ? (
        <EmptyState />
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center text-gray-400">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Không tìm thấy sản phẩm nào.</p>
          <button onClick={() => { setSearch(""); setPlatformFilter("all"); }} className="mt-3 text-xs text-orange-500 font-semibold hover:underline">Xóa bộ lọc</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filtered.map(item => (
            <ProductCard key={item.id} item={item} onUpdate={handleUpdate} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="py-20 text-center">
      <div className="w-20 h-20 rounded-full bg-orange-50 flex items-center justify-center mx-auto mb-5">
        <Heart className="w-9 h-9 text-orange-300" />
      </div>
      <h3 className="font-bold text-gray-700 text-lg mb-2">Chưa có sản phẩm yêu thích</h3>
      <p className="text-sm text-gray-400 max-w-xs mx-auto mb-6">
        Dán link sản phẩm từ Shopee, Lazada hoặc TikTok Shop vào ô trên để lưu và tạo link hoàn tiền nhanh.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-xs text-gray-400">
        {["🛍️ Shopee — 12% hoàn tiền", "🛒 Lazada — 10% hoàn tiền", "🎵 TikTok Shop — 9% hoàn tiền"].map(t => (
          <div key={t} className="flex items-center gap-1.5 bg-gray-50 border border-gray-100 px-3 py-2 rounded-xl font-medium">{t}</div>
        ))}
      </div>
    </div>
  );
}
