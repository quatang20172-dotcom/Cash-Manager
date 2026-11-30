import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Search, ShoppingBag, Star, Flame, ExternalLink, Link2, Copy, Check,
  Filter, X, ShoppingCart, Sparkles, Tag,
} from "lucide-react";

interface CuratedProduct {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  originalUrl: string;
  platform: string;
  category: string | null;
  price: string | null;
  originalPrice: string | null;
  cashbackPercent: string;
  badge: string | null;
  shopName: string | null;
  rating: string | null;
  soldCount: number;
  isFeatured: boolean;
  viewCount: number;
  clickCount: number;
}

const PHONE_KEY = "scm_phone";
const formatVnd = (n: number | null | undefined) =>
  n == null ? "" : new Intl.NumberFormat("vi-VN").format(Math.round(n)) + "đ";

function PlatformBadge({ platform }: { platform: string }) {
  const map: Record<string, { bg: string; label: string }> = {
    shopee: { bg: "bg-orange-500", label: "Shopee" },
    lazada: { bg: "bg-blue-700", label: "Lazada" },
    tiktok: { bg: "bg-gray-900", label: "TikTok" },
  };
  const m = map[platform] ?? { bg: "bg-gray-400", label: platform };
  return <span className={`max-w-full truncate text-[10px] font-bold px-1.5 py-0.5 rounded text-white ${m.bg}`}>{m.label}</span>;
}

function BadgeChip({ text }: { text: string }) {
  const t = text.toLowerCase();
  let cls = "bg-gray-100 text-gray-700";
  if (t.includes("hot") || t.includes("hiếm")) cls = "bg-red-500 text-white";
  else if (t.includes("new") || t.includes("mới")) cls = "bg-green-500 text-white";
  else if (t.includes("sale") || t.includes("giảm")) cls = "bg-amber-500 text-white";
  return <span className={`max-w-full truncate text-[10px] font-black px-1.5 py-0.5 rounded ${cls}`}>{text}</span>;
}

export default function ProductsPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [products, setProducts] = useState<CuratedProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [activePlatform, setActivePlatform] = useState<string | null>(null);
  const [showFeaturedOnly, setShowFeaturedOnly] = useState(false);

  const [linkModal, setLinkModal] = useState<{ url: string; product: CuratedProduct } | null>(null);
  const [genBusy, setGenBusy] = useState<number | null>(null);
  const [phone, setPhone] = useState(() => localStorage.getItem(PHONE_KEY) ?? "");
  const [phoneInput, setPhoneInput] = useState(false);
  const [pendingProduct, setPendingProduct] = useState<CuratedProduct | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetch("/api/products?limit=80").then(r => r.json()),
      fetch("/api/products/categories").then(r => r.json()),
    ]).then(([prods, cats]) => {
      if (!mounted) return;
      setProducts(Array.isArray(prods) ? prods : []);
      setCategories(Array.isArray(cats) ? cats : []);
    }).catch(() => {
      if (mounted) toast({ title: "Không tải được sản phẩm", variant: "destructive" });
    }).finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [toast]);

  const filtered = useMemo(() => {
    return products.filter(p => {
      if (activeCat && p.category !== activeCat) return false;
      if (activePlatform && p.platform !== activePlatform) return false;
      if (showFeaturedOnly && !p.isFeatured) return false;
      if (q.trim()) {
        const s = q.trim().toLowerCase();
        if (!p.title.toLowerCase().includes(s) &&
            !(p.description ?? "").toLowerCase().includes(s) &&
            !(p.shopName ?? "").toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [products, q, activeCat, activePlatform, showFeaturedOnly]);

  const handleBuy = async (p: CuratedProduct) => {
    try {
      const res = await fetch(`/api/products/${p.id}/click`, { method: "POST" });
      const data = await res.json();
      window.open(data.url ?? p.originalUrl, "_blank", "noopener,noreferrer");
    } catch {
      window.open(p.originalUrl, "_blank", "noopener,noreferrer");
    }
  };

  const generateLink = async (p: CuratedProduct, providedPhone?: string) => {
    const usePhone = providedPhone ?? phone;
    if (!isAuthenticated && !usePhone) {
      setPendingProduct(p);
      setPhoneInput(true);
      return;
    }
    setGenBusy(p.id);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = localStorage.getItem("token");
      if (isAuthenticated && token) headers["Authorization"] = `Bearer ${token}`;
      const body = isAuthenticated ? {} : { phone: usePhone };
      const res = await fetch(`/api/products/${p.id}/affiliate-link`, {
        method: "POST", headers, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message ?? "Không tạo được link", variant: "destructive" });
        return;
      }
      const affUrl = data.affiliateUrl;
      const base = window.location.origin;
      const basePath = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");
      const trackUrl = affUrl || `${base}${basePath}/api/affiliate/go/${data.trackingCode}`;
      try { await navigator.clipboard.writeText(trackUrl); } catch {}
      setLinkModal({ url: trackUrl, product: p });
      if (!isAuthenticated && usePhone) localStorage.setItem(PHONE_KEY, usePhone);
    } catch {
      toast({ title: "Không tạo được link", variant: "destructive" });
    } finally {
      setGenBusy(null);
      setPhoneInput(false);
      setPendingProduct(null);
    }
  };

  const copyLink = async () => {
    if (!linkModal) return;
    try { await navigator.clipboard.writeText(linkModal.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };

  const platforms = ["shopee", "lazada", "tiktok"];
  const hasFilter = !!activeCat || !!activePlatform || showFeaturedOnly || !!q.trim();

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto px-0 pt-0 pb-16 sm:px-4 sm:pt-6">
      {/* Hero */}
      <div className="bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl p-5 mb-5 text-white shadow-md">
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="w-5 h-5 shrink-0" />
          <h1 className="text-xl font-black">Sản phẩm hoàn tiền</h1>
        </div>
        <p className="text-sm text-white/90">
          Tuyển chọn sản phẩm hot — bấm <b>Mua ngay</b> để nhận hoàn tiền hoặc <b>Lấy link</b> để chia sẻ &amp; ăn hoa hồng.
        </p>
      </div>

      {/* Search + filters */}
      <div className="space-y-3 mb-5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Tìm theo tên, mô tả, shop..."
            className="pl-9 h-10 bg-white"
            data-testid="input-product-search"
          />
        </div>

        <div className="flex max-w-full items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setShowFeaturedOnly(v => !v)}
            className={`shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors ${
              showFeaturedOnly ? "bg-orange-500 text-white" : "bg-white text-gray-600 border border-gray-200 hover:border-orange-300"
            }`}
          >
            <Flame className="w-3.5 h-3.5" /> Nổi bật
          </button>
          {platforms.map(p => (
            <button
              key={p}
              onClick={() => setActivePlatform(activePlatform === p ? null : p)}
              className={`shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors capitalize ${
                activePlatform === p ? "bg-orange-500 text-white" : "bg-white text-gray-600 border border-gray-200 hover:border-orange-300"
              }`}
            >
              {p}
            </button>
          ))}
          {categories.length > 0 && <span className="shrink-0 w-px h-5 bg-gray-200 mx-1" />}
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCat(activeCat === cat ? null : cat)}
              className={`shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors ${
                activeCat === cat ? "bg-orange-500 text-white" : "bg-white text-gray-600 border border-gray-200 hover:border-orange-300"
              }`}
            >
              <Tag className="w-3 h-3" /> {cat}
            </button>
          ))}
          {hasFilter && (
            <button
              onClick={() => { setActiveCat(null); setActivePlatform(null); setShowFeaturedOnly(false); setQ(""); }}
              className="shrink-0 text-xs text-gray-400 hover:text-gray-600 inline-flex items-center gap-1 px-2"
            >
              <X className="w-3 h-3" /> Xoá lọc
            </button>
          )}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
          {[1,2,3,4,5,6,7,8].map(i => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <Skeleton className="w-full aspect-square" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-8 w-full mt-2" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-gray-200 py-16 text-center">
          <ShoppingBag className="w-10 h-10 mx-auto text-gray-300 mb-2" />
          <p className="text-sm text-gray-500 font-semibold">Không có sản phẩm nào</p>
          <p className="text-xs text-gray-400 mt-1">Thử bỏ bộ lọc hoặc quay lại sau nhé</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
          {filtered.map(p => {
            const price = p.price ? Number(p.price) : null;
            const oldPrice = p.originalPrice ? Number(p.originalPrice) : null;
            const cashback = price ? Math.round(price * Number(p.cashbackPercent) / 100) : null;
            const discount = (price && oldPrice && oldPrice > price)
              ? Math.round((1 - price / oldPrice) * 100) : null;
            return (
              <div key={p.id} className="min-w-0 bg-white rounded-xl border border-gray-100 overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-shadow group" data-testid={`product-card-${p.id}`}>
                <div className="relative aspect-square bg-gray-50 overflow-hidden">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" onError={e => (e.currentTarget.style.display = "none")} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ShoppingCart className="w-10 h-10 text-gray-200" />
                    </div>
                  )}
                  <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
                    <div className="min-w-0 flex flex-wrap items-start gap-1">
                      <PlatformBadge platform={p.platform} />
                      {p.badge && <BadgeChip text={p.badge} />}
                      {p.isFeatured && !p.badge?.toLowerCase().includes("hot") && (
                        <span className="max-w-full text-[10px] font-black px-1.5 py-0.5 rounded bg-gradient-to-r from-orange-500 to-amber-500 text-white inline-flex items-center gap-0.5">
                          <Flame className="w-2.5 h-2.5 shrink-0" /> HOT
                        </span>
                      )}
                    </div>
                    {discount && (
                      <div className="shrink-0 bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded">
                        -{discount}%
                      </div>
                    )}
                  </div>
                </div>
                <div className="min-w-0 p-2.5 sm:p-3 flex-1 flex flex-col">
                  <p className="text-xs font-semibold text-gray-800 line-clamp-2 break-words leading-snug min-h-[2.25rem]">{p.title}</p>
                  {p.shopName && <p className="text-[10px] text-gray-400 mt-0.5 truncate">{p.shopName}</p>}

                  <div className="mt-1.5">
                    {price != null && (
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span className="break-words text-orange-600 font-black text-sm">{formatVnd(price)}</span>
                        {oldPrice && oldPrice > price && (
                          <span className="text-[10px] text-gray-400 line-through">{formatVnd(oldPrice)}</span>
                        )}
                      </div>
                    )}
                    {cashback != null && (
                      <p className="text-[10px] text-green-600 font-bold mt-0.5">
                        Hoàn ~{formatVnd(cashback)} ({Number(p.cashbackPercent)}%)
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 mb-2 text-[10px] text-gray-400">
                    {p.rating && (
                      <span className="inline-flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" /> {Number(p.rating).toFixed(1)}
                      </span>
                    )}
                    {p.soldCount > 0 && <span>Đã bán {p.soldCount.toLocaleString("vi-VN")}</span>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-auto pt-1">
                    <Button
                      onClick={() => handleBuy(p)}
                      className="min-w-0 w-full min-h-11 sm:min-h-9 px-1.5 py-2 gap-1 text-xs sm:text-[11px] [&_svg]:size-3.5 bg-orange-500 hover:bg-orange-600 text-white font-bold"
                      data-testid={`button-buy-${p.id}`}
                    >
                      <ShoppingCart /> Mua ngay
                    </Button>
                    <Button
                      onClick={() => generateLink(p)}
                      disabled={genBusy === p.id}
                      variant="outline"
                      className="min-w-0 w-full min-h-11 sm:min-h-9 px-1.5 py-2 gap-1 text-xs sm:text-[11px] [&_svg]:size-3.5 border-orange-200 text-orange-600 hover:bg-orange-50 font-bold"
                      data-testid={`button-get-link-${p.id}`}
                    >
                      <Link2 /> {genBusy === p.id ? "..." : "Lấy link"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-center text-xs text-gray-400 mt-8">
        Mua qua link để được hoàn tiền sau khi đơn hoàn tất.
        {!isAuthenticated && <> · <Link href="/register" className="text-orange-500 font-semibold underline">Đăng ký</Link> để rút tiền dễ hơn.</>}
      </p>

      {/* Phone modal for guests when generating link */}
      {phoneInput && pendingProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => { setPhoneInput(false); setPendingProduct(null); }}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-base text-gray-900 mb-1">Nhập SĐT để nhận tiền hoàn</h3>
            <p className="text-xs text-gray-500 mb-3">Dùng SĐT đã đăng ký MoMo / ngân hàng để nhận tiền hoàn về ví.</p>
            <Input
              type="tel"
              autoFocus
              placeholder="0xxxxxxxxx"
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              data-testid="input-guest-phone"
            />
            <div className="flex gap-2 mt-3">
              <Button variant="outline" className="flex-1" onClick={() => { setPhoneInput(false); setPendingProduct(null); }}>Huỷ</Button>
              <Button
                className="flex-1 bg-orange-500 hover:bg-orange-600"
                onClick={() => {
                  if (phone.length !== 10 || !phone.startsWith("0")) {
                    toast({ title: "SĐT không hợp lệ", variant: "destructive" });
                    return;
                  }
                  generateLink(pendingProduct, phone);
                }}
              >
                Tạo link
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Generated link modal */}
      {linkModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setLinkModal(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="bg-gradient-to-br from-orange-500 to-amber-500 px-5 py-5 text-white text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/25 backdrop-blur mb-2">
                <Check className="w-6 h-6 text-white" strokeWidth={3} />
              </div>
              <h3 className="text-lg font-black">Link hoàn tiền sẵn sàng!</h3>
              <p className="text-xs text-white/90 mt-0.5">{linkModal.product.title}</p>
            </div>
            <div className="p-4 space-y-3">
              <div className="bg-orange-50 rounded-xl p-3 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-orange-500 shrink-0" />
                <p className="text-xs font-mono text-orange-700 truncate flex-1">{linkModal.url}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button onClick={() => window.open(linkModal.url, "_blank", "noopener,noreferrer")} className="h-auto flex-col gap-1 py-3 bg-orange-500 hover:bg-orange-600">
                  <ShoppingCart className="w-5 h-5" /> <span className="text-xs font-bold">Mua ngay</span>
                </Button>
                <Button onClick={copyLink} variant="outline" className="h-auto flex-col gap-1 py-3 border-orange-200 text-orange-600">
                  {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  <span className="text-xs font-bold">{copied ? "Đã chép" : "Sao chép"}</span>
                </Button>
                <Button
                  onClick={async () => {
                    const text = `Mua "${linkModal.product.title}" qua link này để được hoàn tiền: ${linkModal.url}`;
                    if (navigator.share) {
                      try { await navigator.share({ title: linkModal.product.title, text, url: linkModal.url }); } catch {}
                    } else {
                      try { await navigator.clipboard.writeText(text); toast({ title: "Đã sao chép nội dung" }); } catch {}
                    }
                  }}
                  variant="outline"
                  className="h-auto flex-col gap-1 py-3 border-orange-200 text-orange-600"
                >
                  <ExternalLink className="w-5 h-5" /> <span className="text-xs font-bold">Chia sẻ</span>
                </Button>
              </div>
              <Button onClick={() => setLinkModal(null)} variant="ghost" className="w-full text-gray-500 text-xs">Đóng</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
