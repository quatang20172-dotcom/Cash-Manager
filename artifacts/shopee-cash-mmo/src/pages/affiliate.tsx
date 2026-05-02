import { useState, useCallback, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatPercent } from "@/lib/format";
import {
  Copy,
  Check,
  Star,
  ShoppingCart,
  ExternalLink,
  MousePointerClick,
  Clock,
  Share2,
  Clipboard,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const API_BASE = "/api";

interface ProductPreview {
  platform: string;
  shopId?: string;
  itemId?: string;
  productTitle: string | null;
  productImage: string | null;
  productPrice: number | null;
  shopName: string | null;
  rating: number | null;
  totalSold: number | null;
  cashbackPercent: number;
  cashbackAmount: number | null;
  originalUrl: string;
  available: boolean;
}

interface AffiliateLink {
  id: number;
  trackingCode: string;
  originalUrl: string;
  platform: string;
  productTitle: string | null;
  productImage: string | null;
  productPrice: number | null;
  shopName: string | null;
  cashbackPercent: number;
  cashbackAmount: number | null;
  clickCount: number;
  createdAt: string;
}

function getToken() {
  return localStorage.getItem("scm_token");
}

function getTrackingUrl(code: string): string {
  return `${window.location.origin}/api/affiliate/go/${code}`;
}

const PLATFORM_META: Record<string, { label: string; color: string; bg: string; border: string; rate: string }> = {
  shopee: { label: "Shopee", color: "text-orange-600", bg: "bg-orange-50", border: "border-orange-200", rate: "Hoàn 12%" },
  lazada: { label: "Lazada", color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200", rate: "Hoàn 10%" },
  tiktok: { label: "TikTok Shop", color: "text-gray-800", bg: "bg-gray-50", border: "border-gray-200", rate: "Hoàn 9%" },
  unknown: { label: "Sàn khác", color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-200", rate: "Hoàn 8%" },
};

function detectPlatformClient(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("shopee")) return "shopee";
    if (host.includes("lazada")) return "lazada";
    if (host.includes("tiktok")) return "tiktok";
  } catch {}
  return "unknown";
}

function PlatformBadge({ platform }: { platform: string }) {
  const meta = PLATFORM_META[platform] ?? PLATFORM_META.unknown;
  const icons: Record<string, string> = { shopee: "🛒", lazada: "🏪", tiktok: "🎵", unknown: "🔗" };
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${meta.bg} ${meta.color} ${meta.border}`}>
      {icons[platform] ?? "🔗"} {meta.label} · {meta.rate}
    </span>
  );
}

function CopyButton({ text, label = "Sao chép link" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({ title: "Đã sao chép vào clipboard!" });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({ title: "Không thể sao chép", variant: "destructive" });
    }
  };
  return (
    <button
      onClick={handleCopy}
      data-testid="button-copy-link"
      className={`flex-1 flex items-center justify-center gap-2 h-11 rounded-xl font-semibold text-sm transition-all border ${
        copied
          ? "bg-green-50 text-green-700 border-green-300"
          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
      }`}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Đã sao chép!" : label}
    </button>
  );
}

function ProductCard({
  preview,
  onSave,
  saving,
}: {
  preview: ProductPreview;
  onSave: () => void;
  saving: boolean;
}) {
  const meta = PLATFORM_META[preview.platform] ?? PLATFORM_META.unknown;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden" data-testid="card-product-preview">
      {/* Platform strip */}
      <div className={`h-1 ${preview.platform === "shopee" ? "bg-orange-500" : preview.platform === "lazada" ? "bg-blue-600" : "bg-gray-800"}`} />

      <div className="p-5 space-y-4">
        {/* Product info */}
        <div className="flex gap-4">
          {preview.productImage ? (
            <img
              src={preview.productImage}
              alt={preview.productTitle ?? "Sản phẩm"}
              className="w-24 h-24 object-cover rounded-xl border border-gray-100 shrink-0"
              data-testid="img-product-preview"
            />
          ) : (
            <div className={`w-24 h-24 ${meta.bg} rounded-xl flex items-center justify-center shrink-0 border ${meta.border}`}>
              <ShoppingCart className={`h-9 w-9 ${meta.color} opacity-40`} />
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-1.5">
            <PlatformBadge platform={preview.platform} />
            {preview.productTitle ? (
              <p className="font-semibold text-sm leading-snug line-clamp-3 text-gray-900" data-testid="text-product-title">
                {preview.productTitle}
              </p>
            ) : (
              <p className="text-sm text-gray-400 italic">Không lấy được tên sản phẩm</p>
            )}
            {preview.shopName && (
              <p className="text-xs text-gray-500" data-testid="text-shop-name">{preview.shopName}</p>
            )}
            {(preview.rating || preview.totalSold != null) && (
              <div className="flex items-center gap-3">
                {preview.rating && (
                  <span className="flex items-center gap-1 text-xs text-amber-600 font-medium">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {preview.rating}
                  </span>
                )}
                {preview.totalSold != null && preview.totalSold > 0 && (
                  <span className="text-xs text-gray-400">Đã bán {preview.totalSold.toLocaleString("vi-VN")}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Cashback info — the key metrics */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-[10px] text-gray-500 mb-1 uppercase tracking-wide">Giá bán</p>
            <p className="font-bold text-sm text-gray-800" data-testid="text-product-price">
              {preview.productPrice ? formatCurrency(preview.productPrice) : "—"}
            </p>
          </div>
          <div className={`${meta.bg} rounded-xl p-3 border ${meta.border}`}>
            <p className={`text-[10px] ${meta.color} mb-1 uppercase tracking-wide`}>Hoàn tiền</p>
            <p className={`font-bold text-sm ${meta.color}`} data-testid="text-cashback-percent">
              {formatPercent(preview.cashbackPercent)}
            </p>
          </div>
          <div className="bg-green-50 rounded-xl p-3 border border-green-100">
            <p className="text-[10px] text-green-600 mb-1 uppercase tracking-wide">Bạn nhận</p>
            <p className="font-bold text-sm text-green-700" data-testid="text-cashback-amount">
              {preview.cashbackAmount ? formatCurrency(preview.cashbackAmount) : "—"}
            </p>
          </div>
        </div>

        {!preview.available && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2.5">
            ℹ️ Không lấy được thông tin chi tiết. Bạn vẫn có thể tạo link hoàn tiền với mức ước tính {formatPercent(preview.cashbackPercent)}.
          </p>
        )}

        {/* CTA */}
        <button
          onClick={onSave}
          disabled={saving}
          data-testid="button-create-affiliate"
          className="w-full h-12 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Đang tạo link...
            </span>
          ) : (
            <>
              <Clipboard className="h-4 w-4" />
              Tạo link & Sao chép
            </>
          )}
        </button>

        <p className="text-center text-xs text-gray-400">
          Mua hàng hoặc chia sẻ link cho bạn bè đều nhận được tiền hoàn!
        </p>
      </div>
    </div>
  );
}

function SavedLinkCard({ link }: { link: AffiliateLink }) {
  const trackingUrl = getTrackingUrl(link.trackingCode);
  const meta = PLATFORM_META[link.platform ?? "shopee"] ?? PLATFORM_META.shopee;
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4" data-testid={`card-affiliate-${link.id}`}>
      <div className="flex gap-3">
        {link.productImage ? (
          <img src={link.productImage} alt={link.productTitle ?? ""} className="w-12 h-12 object-cover rounded-lg border border-gray-100 shrink-0" />
        ) : (
          <div className={`w-12 h-12 ${meta.bg} rounded-lg flex items-center justify-center shrink-0`}>
            <ShoppingCart className={`h-5 w-5 ${meta.color} opacity-40`} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 leading-snug line-clamp-2" data-testid={`text-affiliate-title-${link.id}`}>
            {link.productTitle ?? "Sản phẩm"}
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {link.productPrice && (
              <span className="text-xs text-gray-500">{formatCurrency(link.productPrice)}</span>
            )}
            {link.cashbackAmount && (
              <span className="text-xs font-semibold text-green-600">+{formatCurrency(link.cashbackAmount)}</span>
            )}
          </div>
        </div>
      </div>

      {/* Tracking URL */}
      <div className="mt-3 flex items-center gap-2">
        <div className="flex-1 bg-gray-50 rounded-lg px-3 py-2 overflow-hidden border border-gray-100">
          <p className="text-xs font-mono text-gray-500 truncate" data-testid={`text-affiliate-url-${link.id}`}>
            {trackingUrl}
          </p>
        </div>
        <CopyButton text={trackingUrl} label="Sao chép" />
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between mt-2.5 text-xs text-gray-400">
        <span className="flex items-center gap-1">
          <MousePointerClick className="h-3.5 w-3.5" />
          {link.clickCount} lượt click
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {new Date(link.createdAt).toLocaleDateString("vi-VN")}
        </span>
        <a href={link.originalUrl} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1 hover:text-orange-500 transition-colors">
          Xem <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

export default function Affiliate() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [inputUrl, setInputUrl] = useState("");
  const [detectedPlatform, setDetectedPlatform] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [myLinks, setMyLinks] = useState<AffiliateLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [showAllLinks, setShowAllLinks] = useState(false);

  if (!isAuthenticated) {
    setLocation("/login");
    return null;
  }

  const loadMyLinks = useCallback(async () => {
    setLoadingLinks(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/links`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setMyLinks(Array.isArray(data) ? data : []);
    } catch {
      /* silent */
    } finally {
      setLoadingLinks(false);
    }
  }, []);

  useEffect(() => { loadMyLinks(); }, [loadMyLinks]);

  const handleUrlChange = (val: string) => {
    setInputUrl(val);
    setPreview(null);
    if (val.trim()) {
      setDetectedPlatform(detectPlatformClient(val.trim()));
    } else {
      setDetectedPlatform(null);
    }
  };

  const fetchPreview = useCallback(async () => {
    const trimmed = inputUrl.trim();
    if (!trimmed) return;

    const platform = detectPlatformClient(trimmed);
    if (!["shopee", "lazada", "tiktok"].includes(platform)) {
      toast({ title: "Chỉ hỗ trợ Shopee, Lazada và TikTok Shop", variant: "destructive" });
      return;
    }

    setLoading(true);
    setPreview(null);

    try {
      const res = await fetch(`${API_BASE}/affiliate/preview?url=${encodeURIComponent(trimmed)}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }
      setPreview(data);
    } catch {
      toast({ title: "Không thể kết nối máy chủ", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [inputUrl, toast]);

  const handleSave = useCallback(async () => {
    if (!preview) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/links`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({
          url: preview.originalUrl,
          platform: preview.platform,
          shopId: preview.shopId,
          itemId: preview.itemId,
          productTitle: preview.productTitle,
          productImage: preview.productImage,
          productPrice: preview.productPrice,
          shopName: preview.shopName,
          cashbackPercent: preview.cashbackPercent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }
      // Copy to clipboard automatically
      try {
        await navigator.clipboard.writeText(getTrackingUrl(data.trackingCode));
        toast({ title: "✅ Link đã tạo & sao chép!", description: "Dán và chia sẻ ngay!" });
      } catch {
        toast({ title: "✅ Link đã tạo thành công!" });
      }
      setMyLinks(prev => [data, ...prev]);
      setPreview(null);
      setInputUrl("");
      setDetectedPlatform(null);
    } catch {
      toast({ title: "Không thể tạo link", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }, [preview, toast]);

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      handleUrlChange(text.trim());
    } catch {
      inputRef.current?.focus();
    }
  }, []);

  const visibleLinks = showAllLinks ? myLinks : myLinks.slice(0, 3);

  return (
    <div className="max-w-lg mx-auto pb-12 px-4">
      {/* Header */}
      <div className="pt-6 pb-4">
        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight" data-testid="heading-affiliate">
          Tạo link hoàn tiền
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Dán link sản phẩm từ Shopee, Lazada hoặc TikTok Shop
        </p>
      </div>

      {/* Timeline info bar */}
      <div className="grid grid-cols-3 text-center text-xs mb-5">
        <div>
          <p className="text-gray-500 mb-1">Ngày mua</p>
          <span className="bg-green-600 text-white rounded-full px-3 py-0.5 font-semibold">Hôm nay</span>
        </div>
        <div>
          <p className="text-gray-500 mb-1">Ghi nhận</p>
          <span className="bg-green-500 text-white rounded-full px-3 py-0.5 font-semibold">Ngày mai</span>
        </div>
        <div>
          <p className="text-gray-500 mb-1">Có thể rút</p>
          <span className="bg-gray-200 text-gray-700 rounded-full px-3 py-0.5 font-semibold">7 ngày</span>
        </div>
      </div>

      {/* Main input card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-4">
        <div className="p-4 space-y-3">
          {/* Textarea URL input */}
          <div className="relative">
            <textarea
              ref={inputRef}
              value={inputUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); fetchPreview(); } }}
              placeholder="Nhập hoặc dán link sản phẩm (Shopee / Lazada / TikTok)"
              data-testid="input-shopee-url"
              rows={2}
              className="w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent transition"
            />
            {/* Platform badge in top-right */}
            {detectedPlatform && (
              <div className="absolute top-2 right-2">
                <PlatformBadge platform={detectedPlatform} />
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex gap-2">
            <button
              onClick={handlePaste}
              className="flex items-center gap-1.5 px-4 h-11 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <Clipboard className="h-4 w-4" />
              Dán
            </button>
            <button
              onClick={fetchPreview}
              disabled={loading || !inputUrl.trim()}
              data-testid="button-preview-url"
              className="flex-1 h-11 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Đang tải...
                </span>
              ) : (
                "Xem thông tin hoàn tiền"
              )}
            </button>
          </div>
        </div>

        {/* Supported platforms */}
        <div className="px-4 pb-3 flex items-center gap-2 text-xs text-gray-400">
          <span>Hỗ trợ:</span>
          <span className="text-orange-500 font-medium">Shopee 12%</span>
          <span>·</span>
          <span className="text-blue-500 font-medium">Lazada 10%</span>
          <span>·</span>
          <span className="text-gray-600 font-medium">TikTok Shop 9%</span>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4 mb-4">
          <div className="flex gap-4">
            <Skeleton className="w-24 h-24 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2 pt-2">
              <Skeleton className="h-3 w-20 rounded-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      )}

      {/* Product preview */}
      {preview && !loading && (
        <div className="mb-4">
          <ProductCard preview={preview} onSave={handleSave} saving={saving} />
        </div>
      )}

      {/* My links section */}
      <div className="space-y-3 mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-gray-800" data-testid="heading-my-links">
            Link của tôi {myLinks.length > 0 && <span className="text-gray-400 font-normal text-sm">({myLinks.length})</span>}
          </h2>
          <button onClick={loadMyLinks} className="text-xs text-orange-500 hover:underline">
            Làm mới
          </button>
        </div>

        {loadingLinks ? (
          <div className="space-y-3">
            {[1, 2].map(i => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-4">
                <div className="flex gap-3">
                  <Skeleton className="w-12 h-12 rounded-lg shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : myLinks.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-gray-200 py-12 text-center">
            <Share2 className="h-8 w-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-400">Bạn chưa tạo link nào.</p>
            <p className="text-xs text-gray-400 mt-1">Dán link Shopee/Lazada/TikTok để bắt đầu!</p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {visibleLinks.map(link => (
                <SavedLinkCard key={link.id} link={link} />
              ))}
            </div>
            {myLinks.length > 3 && (
              <button
                onClick={() => setShowAllLinks(!showAllLinks)}
                className="w-full text-sm text-orange-500 hover:underline flex items-center justify-center gap-1 py-1"
              >
                {showAllLinks ? (
                  <><ChevronUp className="h-4 w-4" /> Thu gọn</>
                ) : (
                  <><ChevronDown className="h-4 w-4" /> Xem thêm {myLinks.length - 3} link</>
                )}
              </button>
            )}
          </>
        )}
      </div>

      {/* Footer note */}
      <p className="text-center text-xs text-gray-400 mt-8 leading-relaxed">
        *Số tiền hoàn thực tế phụ thuộc vào giá trị đơn hàng.<br />
        Một số shop có thể giới hạn hoàn tiền.
      </p>
    </div>
  );
}
