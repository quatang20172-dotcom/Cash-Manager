import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/format";
import {
  Star, ShoppingCart, Link2, Copy, Check, Phone, Info,
  TrendingUp, Search, ChevronDown, Share2, ExternalLink,
  Filter, X,
} from "lucide-react";

const API_BASE = "/api";
const PHONE_STORAGE_KEY = "scm_phone";

interface Deal {
  id: number;
  title: string;
  imageUrl?: string;
  shopName: string;
  originalPrice: number;
  discountedPrice?: number;
  cashbackPercent: number;
  cashbackAmount: number;
  category: string;
  shopeeUrl: string;
  isTrending: boolean;
  totalOrders: number;
  rating?: number;
}

function getToken() { return localStorage.getItem("token") ?? ""; }
function getSavedPhone() { return localStorage.getItem(PHONE_STORAGE_KEY) ?? ""; }
function savePhone(p: string) { if (p) localStorage.setItem(PHONE_STORAGE_KEY, p); }

function normalizePhone(p: string) { return p.replace(/\D/g, ""); }

async function smartCopy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.cssText = "position:fixed;top:-9999px;opacity:0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta); return ok;
    } catch { return false; }
  }
}

function getTrackingUrl(code: string) {
  const base = window.location.origin;
  const basePath = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
  return `${base}${basePath}/api/affiliate/go/${code}`;
}

const CATEGORIES = ["Tất cả", "Thời trang", "Điện tử", "Nhà cửa", "Làm đẹp", "Thể thao", "Sách", "Đồ chơi", "Thực phẩm", "Sức khỏe", "Khác"];

function ShopeeIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="5" fill="#EE4D2D" />
      <path d="M12 4C9.8 4 8 5.8 8 8H6.5C6.2 8 6 8.2 6 8.5L5.5 18C5.5 18.3 5.7 18.5 6 18.5H18C18.3 18.5 18.5 18.3 18.5 18L18 8.5C18 8.2 17.8 8 17.5 8H16C16 5.8 14.2 4 12 4ZM12 5.5C13.4 5.5 14.5 6.6 14.5 8H9.5C9.5 6.6 10.6 5.5 12 5.5Z" fill="white" />
    </svg>
  );
}

function PhoneModal({ onConfirm, onClose }: { onConfirm: (phone: string) => void; onClose: () => void }) {
  const [phone, setPhone] = useState(getSavedPhone());
  const [err, setErr] = useState("");

  const handleConfirm = () => {
    const digits = normalizePhone(phone);
    if (digits.length !== 10 || !digits.startsWith("0")) {
      setErr("SĐT không hợp lệ (10 chữ số, bắt đầu 0)");
      return;
    }
    savePhone(phone);
    onConfirm(phone);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900">Nhập SĐT nhận tiền hoàn</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-4">Dùng để xác nhận tiền hoàn. Không cần đăng ký tài khoản.</p>
        <div className={`flex items-center gap-2 border rounded-xl px-3 h-11 mb-2 ${err ? "border-red-300" : "border-gray-200"}`}>
          <Phone className="w-4 h-4 text-gray-400 shrink-0" />
          <input
            type="tel"
            value={phone}
            onChange={e => { setPhone(e.target.value); setErr(""); }}
            onKeyDown={e => e.key === "Enter" && handleConfirm()}
            placeholder="VD: 0912345678"
            className="flex-1 text-sm bg-transparent outline-none"
            autoFocus
          />
        </div>
        {err && <p className="text-xs text-red-500 mb-3">{err}</p>}
        <button
          onClick={handleConfirm}
          className="w-full h-11 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-sm transition-colors"
        >
          Tạo link hoàn tiền
        </button>
      </div>
    </div>
  );
}

function DealCard({ deal, onGetLink }: { deal: Deal; onGetLink: (deal: Deal) => void }) {
  const price = deal.discountedPrice ?? deal.originalPrice;
  const hasDiscount = !!deal.discountedPrice && deal.discountedPrice < deal.originalPrice;
  const discountPct = hasDiscount
    ? Math.round((1 - deal.discountedPrice! / deal.originalPrice) * 100)
    : 0;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow group">
      {/* Image */}
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        {deal.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ShoppingCart className="w-10 h-10 text-gray-300" />
          </div>
        )}
        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {deal.isTrending && (
            <span className="bg-yellow-400 text-yellow-900 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
              <TrendingUp className="w-2.5 h-2.5" /> Hot
            </span>
          )}
          {hasDiscount && (
            <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              -{discountPct}%
            </span>
          )}
        </div>
        <span className="absolute top-2 right-2 bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
          Hoàn {deal.cashbackPercent}%
        </span>
        {deal.totalOrders > 0 && (
          <span className="absolute bottom-2 left-2 bg-black/60 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full">
            Đã bán {deal.totalOrders >= 1000 ? `${(deal.totalOrders / 1000).toFixed(1)}k` : deal.totalOrders}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="p-3 flex flex-col flex-1">
        <p className="text-xs text-gray-400 mb-0.5 truncate flex items-center gap-1">
          <ShopeeIcon size={12} /> {deal.shopName}
        </p>
        <p className="text-sm font-medium text-gray-800 line-clamp-2 leading-tight mb-2 flex-1">
          {deal.title}
        </p>

        {/* Price row */}
        <div className="flex items-end justify-between mb-2.5">
          <div>
            <p className="text-orange-600 font-bold text-sm">{formatCurrency(price)}</p>
            {hasDiscount && (
              <p className="text-xs text-gray-400 line-through">{formatCurrency(deal.originalPrice)}</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-[10px] text-gray-400">Hoàn tiền</p>
            <p className="text-green-600 font-bold text-sm">~{formatCurrency(deal.cashbackAmount)}</p>
          </div>
        </div>

        {/* Rating */}
        {deal.rating && (
          <p className="text-[10px] text-yellow-500 flex items-center gap-0.5 mb-2">
            <Star className="w-3 h-3 fill-current" />{deal.rating}
            <span className="text-gray-400 ml-0.5">({deal.totalOrders.toLocaleString()} đánh giá)</span>
          </p>
        )}

        {/* CTA */}
        <button
          onClick={() => onGetLink(deal)}
          className="w-full h-9 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Link2 className="w-3.5 h-3.5" /> Lấy link hoàn tiền
        </button>
      </div>
    </div>
  );
}

function LinkResultModal({ trackingUrl, deal, onClose }: { trackingUrl: string; deal: Deal; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await smartCopy(trackingUrl);
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2500); }
  };

  const handleShare = async () => {
    const text = `Mua "${deal.title}" qua link này để được hoàn ${deal.cashbackPercent}% tiền mặt!\n${trackingUrl}`;
    if (navigator.share) {
      try { await navigator.share({ title: "ShopeeCash — Link hoàn tiền", text, url: trackingUrl }); return; } catch {}
    }
    await smartCopy(trackingUrl);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
        {/* Green success header */}
        <div className="bg-green-500 px-6 py-5 text-white text-center">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
            <Check className="w-6 h-6" />
          </div>
          <p className="font-bold text-lg">Link đã tạo!</p>
          <p className="text-white/80 text-sm mt-1">Chia sẻ link này để nhận hoàn tiền {deal.cashbackPercent}%</p>
        </div>

        <div className="p-6">
          {/* Product mini card */}
          <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3 mb-4">
            {deal.imageUrl && <img src={deal.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 line-clamp-1">{deal.title}</p>
              <p className="text-xs text-green-600 font-semibold mt-0.5">Hoàn ~{formatCurrency(deal.cashbackAmount)}</p>
            </div>
          </div>

          {/* Tracking URL */}
          <div className="bg-gray-50 rounded-xl px-3 py-2.5 mb-4 flex items-center gap-2">
            <code className="text-xs text-gray-500 flex-1 truncate">{trackingUrl}</code>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <button
              onClick={handleCopy}
              className={`h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                copied ? "bg-green-100 text-green-700" : "bg-orange-500 hover:bg-orange-600 text-white"
              }`}
            >
              {copied ? <><Check className="w-4 h-4" /> Đã sao chép!</> : <><Copy className="w-4 h-4" /> Sao chép link</>}
            </button>
            <button
              onClick={handleShare}
              className="h-11 rounded-xl border border-gray-200 text-sm font-semibold flex items-center justify-center gap-2 text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Share2 className="w-4 h-4" /> Chia sẻ
            </button>
          </div>

          <a href={deal.shopeeUrl} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-xs text-gray-400 hover:text-orange-500 transition-colors mb-4">
            Xem sản phẩm gốc trên Shopee <ExternalLink className="w-3 h-3" />
          </a>

          <button onClick={onClose} className="w-full text-sm text-gray-400 hover:text-gray-600 py-1">
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CashbackPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Tất cả");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [pendingDeal, setPendingDeal] = useState<Deal | null>(null);
  const [creatingLink, setCreatingLink] = useState<number | null>(null);
  const [resultModal, setResultModal] = useState<{ url: string; deal: Deal } | null>(null);

  const limit = 12;

  const loadDeals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set("search", search);
      if (category !== "Tất cả") params.set("category", category);
      const res = await fetch(`${API_BASE}/deals?${params}`);
      if (!res.ok) return;
      const data = await res.json();
      setDeals(data.deals ?? []);
      setTotal(data.total ?? 0);
    } catch { /* silent */ } finally { setLoading(false); }
  }, [page, search, category]);

  useEffect(() => { loadDeals(); }, [loadDeals]);

  const createLink = useCallback(async (deal: Deal, phone?: string) => {
    setCreatingLink(deal.id);
    try {
      const body: Record<string, any> = {
        url: deal.shopeeUrl,
        platform: "shopee",
        productTitle: deal.title,
        productImage: deal.imageUrl ?? null,
        productPrice: deal.discountedPrice ?? deal.originalPrice,
        shopName: deal.shopName,
        cashbackPercent: deal.cashbackPercent,
      };
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (isAuthenticated && getToken()) {
        headers["Authorization"] = `Bearer ${getToken()}`;
      } else if (phone) {
        body.phone = phone;
      } else {
        const saved = getSavedPhone();
        if (saved) body.phone = saved;
      }

      const res = await fetch(`${API_BASE}/affiliate/links`, { method: "POST", headers, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }
      const url = getTrackingUrl(data.trackingCode);
      setResultModal({ url, deal });
    } catch {
      toast({ title: "Không thể tạo link", variant: "destructive" });
    } finally {
      setCreatingLink(null);
      setPendingDeal(null);
    }
  }, [isAuthenticated, toast]);

  const handleGetLink = useCallback((deal: Deal) => {
    if (!isAuthenticated && !getSavedPhone()) {
      setPendingDeal(deal);
      setShowPhoneModal(true);
      return;
    }
    createLink(deal);
  }, [isAuthenticated, createLink]);

  const handlePhoneConfirm = (phone: string) => {
    setShowPhoneModal(false);
    if (pendingDeal) createLink(pendingDeal, phone);
  };

  const totalPages = Math.ceil(total / limit);
  const isEmpty = !loading && deals.length === 0;

  return (
    <div className="max-w-6xl mx-auto px-4 pb-16">
      {/* Hero */}
      <div className="pt-8 pb-6">
        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
          Sản phẩm hoàn tiền
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Chọn sản phẩm, lấy link affiliate, chia sẻ và nhận tiền hoàn tự động
        </p>
      </div>

      {/* How it works — compact bar */}
      <div className="grid grid-cols-3 gap-3 mb-6 text-center">
        {[
          { step: "1", label: "Chọn sản phẩm", sub: "từ danh sách bên dưới" },
          { step: "2", label: "Lấy link hoàn tiền", sub: "hệ thống tạo link riêng" },
          { step: "3", label: "Chia sẻ & nhận tiền", sub: "khi ai đó mua qua link" },
        ].map(s => (
          <div key={s.step} className="bg-orange-50 rounded-xl p-3 border border-orange-100">
            <div className="w-6 h-6 bg-orange-500 text-white rounded-full flex items-center justify-center text-xs font-bold mx-auto mb-1.5">
              {s.step}
            </div>
            <p className="text-xs font-semibold text-gray-800">{s.label}</p>
            <p className="text-[10px] text-gray-500 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Tìm sản phẩm..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={category}
            onChange={e => { setCategory(e.target.value); setPage(1); }}
            className="pl-9 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-400 appearance-none cursor-pointer"
          >
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Results count */}
      {!loading && (
        <p className="text-xs text-gray-400 mb-4">
          {total > 0 ? `${total} sản phẩm` : "Không tìm thấy sản phẩm"}
          {category !== "Tất cả" && ` · Danh mục: ${category}`}
        </p>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <Skeleton className="aspect-square w-full" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-8 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : isEmpty ? (
        <div className="py-20 text-center">
          <ShoppingCart className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 font-semibold">Chưa có sản phẩm nào</p>
          <p className="text-gray-400 text-sm mt-1">
            {search ? `Không tìm thấy "${search}"` : "Admin chưa thêm sản phẩm affiliate"}
          </p>
          {search && (
            <button onClick={() => setSearch("")} className="mt-3 text-orange-500 text-sm hover:underline">
              Xoá bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {deals.map(deal => (
            <div key={deal.id} className="relative">
              {creatingLink === deal.id && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 rounded-2xl flex items-center justify-center">
                  <span className="w-6 h-6 border-2 border-orange-300 border-t-orange-500 rounded-full animate-spin" />
                </div>
              )}
              <DealCard deal={deal} onGetLink={handleGetLink} />
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 border rounded-xl text-sm disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >← Trước</button>
          <span className="text-sm text-gray-500">Trang {page}/{totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-4 py-2 border rounded-xl text-sm disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >Sau →</button>
        </div>
      )}

      {/* Guest note */}
      {!isAuthenticated && (
        <div className="mt-8 bg-orange-50 rounded-2xl border border-orange-100 p-5 flex items-start gap-3">
          <Info className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-gray-800">Muốn rút tiền hoàn về MoMo / ngân hàng?</p>
            <p className="text-xs text-gray-500 mt-0.5">Đăng ký miễn phí để theo dõi link và rút tiền bất cứ lúc nào</p>
            <a href="/register" className="inline-block mt-2 px-4 py-1.5 bg-orange-500 text-white text-xs font-bold rounded-lg hover:bg-orange-600 transition-colors">
              Đăng ký ngay
            </a>
          </div>
        </div>
      )}

      {showPhoneModal && (
        <PhoneModal
          onConfirm={handlePhoneConfirm}
          onClose={() => { setShowPhoneModal(false); setPendingDeal(null); }}
        />
      )}

      {resultModal && (
        <LinkResultModal
          trackingUrl={resultModal.url}
          deal={resultModal.deal}
          onClose={() => setResultModal(null)}
        />
      )}
    </div>
  );
}
