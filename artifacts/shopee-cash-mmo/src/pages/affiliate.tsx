import { useState, useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Link } from "wouter";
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
  Phone,
  Info,
  UserPlus,
  BadgeCheck,
  Wallet,
  ArrowRight,
  Link2,
} from "lucide-react";

const API_BASE = "/api";
const PHONE_STORAGE_KEY = "scm_phone";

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

interface SuggestedProduct {
  platform: string;
  shopId: string | null;
  itemId: string | null;
  dealId?: number;
  productTitle: string | null;
  productImage: string | null;
  productPrice: number | null;
  shopName: string | null;
  rating: number | null;
  totalSold: number;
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

function getSavedPhone(): string {
  return localStorage.getItem(PHONE_STORAGE_KEY) ?? "";
}

function savePhone(phone: string) {
  if (phone) localStorage.setItem(PHONE_STORAGE_KEY, phone);
}

function getTrackingUrl(code: string): string {
  const base = window.location.origin;
  const basePath = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  return `${base}${basePath}/api/affiliate/go/${code}`;
}

function detectPlatformClient(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("shopee")) return "shopee";
    if (host.includes("lazada")) return "lazada";
    if (host.includes("tiktok")) return "tiktok";
    return "unknown";
  } catch {
    return "unknown";
  }
}

function PlatformBadge({ platform }: { platform: string }) {
  const map: Record<string, { label: string; className: string }> = {
    shopee: { label: "Shopee 12%", className: "bg-orange-100 text-orange-700 border-orange-200" },
    lazada: { label: "Lazada 10%", className: "bg-blue-100 text-blue-700 border-blue-200" },
    tiktok: { label: "TikTok 9%", className: "bg-gray-100 text-gray-700 border-gray-200" },
    unknown: { label: "Không rõ", className: "bg-gray-100 text-gray-500 border-gray-200" },
  };
  const { label, className } = map[platform] ?? map.unknown;
  return <Badge variant="outline" className={`text-[10px] font-semibold ${className}`}>{label}</Badge>;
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
  const [copied, setCopied] = useState(false);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Platform banner */}
      <div className={`px-4 py-2 text-xs font-semibold flex items-center gap-2 ${
        preview.platform === "shopee" ? "bg-orange-50 text-orange-600 border-b border-orange-100" :
        preview.platform === "lazada" ? "bg-blue-50 text-blue-600 border-b border-blue-100" :
        "bg-gray-50 text-gray-600 border-b border-gray-100"
      }`}>
        <PlatformBadge platform={preview.platform} />
        <span>Hoàn tiền {preview.cashbackPercent}% cho đơn này</span>
      </div>

      <div className="p-4">
        {/* Product row */}
        <div className="flex gap-3 mb-4">
          {preview.productImage ? (
            <img
              src={preview.productImage}
              alt={preview.productTitle ?? ""}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-gray-100"
            />
          ) : (
            <div className="w-20 h-20 rounded-xl bg-gray-100 shrink-0 flex items-center justify-center">
              <ShoppingCart className="h-8 w-8 text-gray-300" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            {preview.shopName && (
              <p className="text-xs text-gray-400 mb-0.5 truncate">{preview.shopName}</p>
            )}
            <p className="font-semibold text-gray-900 text-sm leading-snug line-clamp-2">
              {preview.productTitle ?? preview.originalUrl}
            </p>
            {preview.rating && (
              <p className="text-xs text-yellow-500 flex items-center gap-1 mt-1">
                <Star className="h-3 w-3 fill-current" />
                {preview.rating}
                {preview.totalSold ? <span className="text-gray-400">· {preview.totalSold.toLocaleString()} đã bán</span> : null}
              </p>
            )}
          </div>
        </div>

        {/* 3 metrics */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="bg-gray-50 rounded-xl p-3 text-center">
            <p className="text-[10px] text-gray-400 mb-0.5">Giá sản phẩm</p>
            <p className="font-bold text-gray-800 text-sm">{preview.productPrice ? formatCurrency(preview.productPrice) : "—"}</p>
          </div>
          <div className="bg-orange-50 rounded-xl p-3 text-center border border-orange-100">
            <p className="text-[10px] text-orange-500 mb-0.5">Tỉ lệ hoàn</p>
            <p className="font-bold text-orange-600 text-sm">{formatPercent(preview.cashbackPercent)}</p>
          </div>
          <div className="bg-green-50 rounded-xl p-3 text-center border border-green-100">
            <p className="text-[10px] text-green-600 mb-0.5">Bạn nhận</p>
            <p className="font-bold text-green-700 text-sm">{preview.cashbackAmount ? formatCurrency(preview.cashbackAmount) : "—"}</p>
          </div>
        </div>

        {/* Non-Shopee note */}
        {!preview.available && (
          <p className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2 mb-3 text-center">
            Link {preview.platform} sẽ được xử lý sau khi mua hàng
          </p>
        )}

        {/* CTA */}
        <button
          onClick={onSave}
          disabled={saving}
          data-testid="button-create-link"
          className="w-full h-12 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Đang tạo...
            </span>
          ) : copied ? (
            <><Check className="h-4 w-4" /> Đã sao chép!</>
          ) : (
            <>Tạo link & Sao chép</>
          )}
        </button>
      </div>
    </div>
  );
}

function SavedLinkCard({ link }: { link: AffiliateLink }) {
  const [copied, setCopied] = useState(false);
  const trackingUrl = getTrackingUrl(link.trackingCode);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleShare = async () => {
    const text = link.productTitle
      ? `Mua "${link.productTitle}" qua link này để được hoàn tiền ${link.cashbackPercent}%!\n${trackingUrl}`
      : `Link hoàn tiền ${link.cashbackPercent}% ShopeeCash:\n${trackingUrl}`;
    if (navigator.share) {
      try { await navigator.share({ title: "ShopeeCash — Link hoàn tiền", text, url: trackingUrl }); return; }
      catch {}
    }
    await navigator.clipboard.writeText(trackingUrl);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
      <div className="flex gap-3 mb-3">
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
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <PlatformBadge platform={link.platform ?? "shopee"} />
            <span className="text-xs text-green-600 font-semibold">
              Hoàn ~{formatCurrency(link.cashbackAmount ?? 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Tracking URL row */}
      <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 mb-3">
        <code className="text-xs text-gray-500 flex-1 truncate">{trackingUrl}</code>
        <button onClick={handleCopy} className="text-orange-500 hover:text-orange-600 transition-colors shrink-0">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>

      {/* Action row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs text-gray-400">
          <span className="flex items-center gap-1">
            <MousePointerClick className="h-3 w-3" />{link.clickCount} click
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {new Date(link.createdAt).toLocaleDateString("vi-VN")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-orange-50 text-orange-600 hover:bg-orange-100 font-semibold transition-colors"
          >
            <Share2 className="h-3.5 w-3.5" /> Chia sẻ
          </button>
          <a href={link.originalUrl} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-orange-500 transition-colors">
            Xem <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

export default function Affiliate() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [inputUrl, setInputUrl] = useState("");
  const [phone, setPhone] = useState(getSavedPhone);
  const [detectedPlatform, setDetectedPlatform] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [myLinks, setMyLinks] = useState<AffiliateLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [showAllLinks, setShowAllLinks] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestedProduct[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [quickSaving, setQuickSaving] = useState<string | null>(null); // unique key being saved

  // Validate phone
  function validatePhone(val: string): boolean {
    const digits = val.replace(/\D/g, "");
    if (!digits) { setPhoneError("Vui lòng nhập SĐT để nhận tiền hoàn"); return false; }
    if (digits.length !== 10 || !digits.startsWith("0")) {
      setPhoneError("SĐT không hợp lệ (10 chữ số, bắt đầu 0)");
      return false;
    }
    setPhoneError("");
    return true;
  }

  const loadMyLinks = useCallback(async (phoneVal?: string) => {
    const effectivePhone = phoneVal ?? phone;
    if (!isAuthenticated && !effectivePhone) return;
    setLoadingLinks(true);
    try {
      let url = `${API_BASE}/affiliate/links`;
      const headers: Record<string, string> = {};
      if (isAuthenticated && getToken()) {
        headers["Authorization"] = `Bearer ${getToken()}`;
      } else if (effectivePhone) {
        url += `?phone=${encodeURIComponent(effectivePhone)}`;
      }
      const res = await fetch(url, { headers });
      const data = await res.json();
      setMyLinks(Array.isArray(data) ? data : []);
    } catch {
      /* silent */
    } finally {
      setLoadingLinks(false);
    }
  }, [isAuthenticated, phone]);

  // Auto-load links on mount if phone is saved or user is authenticated
  useEffect(() => {
    if (isAuthenticated || getSavedPhone()) {
      loadMyLinks();
    } else {
      setLoadingLinks(false);
    }
  }, [loadMyLinks]);

  const handleUrlChange = (val: string) => {
    setInputUrl(val);
    setPreview(null);
    setDetectedPlatform(val.trim() ? detectPlatformClient(val.trim()) : null);
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (phoneError) validatePhone(val);
  };

  const fetchSuggestions = useCallback(async (url: string) => {
    setSuggestions([]);
    setLoadingSuggestions(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/suggestions?url=${encodeURIComponent(url)}`);
      if (!res.ok) return;
      const data = await res.json();
      setSuggestions(Array.isArray(data) ? data : []);
    } catch {
      /* silent */
    } finally {
      setLoadingSuggestions(false);
    }
  }, []);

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
    setSuggestions([]);

    try {
      const res = await fetch(`${API_BASE}/affiliate/preview?url=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }
      setPreview(data);
      // Fetch similar products in background (Shopee only)
      if (platform === "shopee") fetchSuggestions(trimmed);
    } catch {
      toast({ title: "Không thể kết nối máy chủ", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [inputUrl, toast, fetchSuggestions]);

  // Load trending suggestions on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchSuggestions(""); }, []);

  // Quick save: create link from a suggestion card directly
  const handleQuickSave = useCallback(async (product: SuggestedProduct) => {
    if (!isAuthenticated && !validatePhone(phone)) {
      toast({ title: "Nhập SĐT để tạo link", description: "Điền SĐT vào ô phía trên trước", variant: "destructive" });
      return;
    }
    if (!isAuthenticated) savePhone(phone);

    const savingKey = String(product.dealId ?? product.itemId ?? product.originalUrl);
    setQuickSaving(savingKey);
    try {
      const body: Record<string, any> = {
        url: product.originalUrl,
        platform: product.platform,
        shopId: product.shopId,
        itemId: product.itemId,
        productTitle: product.productTitle,
        productImage: product.productImage,
        productPrice: product.productPrice,
        shopName: product.shopName,
        cashbackPercent: product.cashbackPercent,
      };
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (isAuthenticated && localStorage.getItem("token")) {
        headers["Authorization"] = `Bearer ${localStorage.getItem("token")}`;
      } else {
        body.phone = phone;
      }

      const res = await fetch(`${API_BASE}/affiliate/links`, { method: "POST", headers, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Lỗi", description: data.message, variant: "destructive" }); return; }

      try {
        const base = window.location.origin;
        const basePath = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
        await navigator.clipboard.writeText(`${base}${basePath}/api/affiliate/go/${data.trackingCode}`);
        toast({ title: "✅ Link đã tạo & sao chép!", description: product.productTitle?.slice(0, 40) ?? "" });
      } catch {
        toast({ title: "✅ Link đã tạo thành công!" });
      }

      setMyLinks(prev => [data, ...prev]);
    } catch {
      toast({ title: "Không thể tạo link", variant: "destructive" });
    } finally {
      setQuickSaving(null);
    }
  }, [isAuthenticated, phone, toast]);

  const handleSave = useCallback(async () => {
    if (!preview) return;

    // For non-auth users, validate phone
    if (!isAuthenticated) {
      if (!validatePhone(phone)) {
        toast({ title: "Vui lòng nhập SĐT hợp lệ", variant: "destructive" });
        return;
      }
      savePhone(phone);
    }

    setSaving(true);
    try {
      const body: Record<string, any> = {
        url: preview.originalUrl,
        platform: preview.platform,
        shopId: preview.shopId,
        itemId: preview.itemId,
        productTitle: preview.productTitle,
        productImage: preview.productImage,
        productPrice: preview.productPrice,
        shopName: preview.shopName,
        cashbackPercent: preview.cashbackPercent,
      };

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (isAuthenticated && getToken()) {
        headers["Authorization"] = `Bearer ${getToken()}`;
      } else {
        body.phone = phone;
      }

      const res = await fetch(`${API_BASE}/affiliate/links`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }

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
  }, [preview, phone, isAuthenticated, toast]);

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
            {detectedPlatform && (
              <div className="absolute top-2 right-2">
                <PlatformBadge platform={detectedPlatform} />
              </div>
            )}
          </div>

          {/* Phone input — only for non-authenticated users */}
          {!isAuthenticated && (
            <div className="space-y-1">
              <div className={`flex items-center gap-2 rounded-xl border px-3 h-11 transition ${phoneError ? "border-red-300 bg-red-50" : "border-gray-200"}`}>
                <Phone className="h-4 w-4 text-gray-400 shrink-0" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  onBlur={() => phone && validatePhone(phone)}
                  placeholder="SĐT nhận tiền hoàn (VD: 0912345678)"
                  data-testid="input-phone"
                  className="flex-1 text-sm bg-transparent outline-none placeholder-gray-400"
                />
                {phone && !phoneError && (
                  <Check className="h-4 w-4 text-green-500 shrink-0" />
                )}
              </div>
              {phoneError ? (
                <p className="text-xs text-red-500 px-1">{phoneError}</p>
              ) : phone ? (
                <p className="text-xs text-green-600 px-1 flex items-center gap-1">
                  <Check className="h-3 w-3" /> SĐT đã lưu — tự động điền lần sau
                </p>
              ) : (
                <p className="text-xs text-gray-400 px-1 flex items-center gap-1">
                  <Info className="h-3 w-3" /> SĐT dùng để xác nhận tiền hoàn, không cần đăng ký
                </p>
              )}
            </div>
          )}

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
              ) : "Xem thông tin hoàn tiền"}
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

      {/* Register CTA — only for non-authenticated users */}
      {!isAuthenticated && (
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-4 mb-4 shadow-sm">
          <p className="text-white font-bold text-sm mb-3">Tối đa hoá tiền hoàn của bạn</p>
          <div className="flex items-center gap-0 mb-4">
            {[
              { icon: UserPlus, label: "Đăng ký\nmiễn phí" },
              { icon: BadgeCheck, label: "Cập nhật\nthông tin" },
              { icon: Wallet, label: "Nhận\nhoàn tiền" },
            ].map((step, i) => (
              <div key={i} className="flex items-center flex-1 min-w-0">
                <div className="flex flex-col items-center flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mb-1.5 shrink-0">
                    <step.icon className="w-4 h-4 text-white" />
                  </div>
                  <p className="text-white/90 text-[10px] font-medium text-center leading-tight whitespace-pre-line">{step.label}</p>
                </div>
                {i < 2 && (
                  <ArrowRight className="w-3.5 h-3.5 text-white/50 shrink-0 mx-1 mb-3" />
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Link href="/register" className="flex-1 h-10 rounded-xl bg-white text-orange-600 font-bold text-xs flex items-center justify-center hover:bg-orange-50 transition-colors">
              Đăng ký miễn phí
            </Link>
            <Link href="/login" className="h-10 px-4 rounded-xl bg-white/20 text-white font-semibold text-xs flex items-center justify-center hover:bg-white/30 transition-colors whitespace-nowrap">
              Đã có tài khoản
            </Link>
          </div>
        </div>
      )}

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

      {/* Similar products suggestions */}
      {(loadingSuggestions || suggestions.length > 0) && (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-gray-800 text-sm flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-orange-100 flex items-center justify-center text-orange-500 text-[10px] font-bold">✦</span>
              Sản phẩm tương tự
              <span className="text-gray-400 font-normal text-xs">· ưu tiên bán chạy</span>
            </h2>
            {!loadingSuggestions && suggestions.length > 0 && (
              <span className="text-[10px] text-gray-400">{suggestions.length} gợi ý</span>
            )}
          </div>

          {loadingSuggestions ? (
            <div className="grid grid-cols-2 gap-2">
              {[1,2,3,4].map(i => (
                <div key={i} className="bg-white rounded-xl border border-gray-100 p-3 space-y-2">
                  <Skeleton className="w-full aspect-square rounded-lg" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-8 w-full rounded-lg" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {suggestions.map((s) => {
                const savingKey = String(s.dealId ?? s.itemId ?? s.originalUrl);
                const isSaving = quickSaving === savingKey;
                return (
                  <div key={s.dealId ?? `${s.shopId}-${s.itemId}-${s.originalUrl}`} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
                    {/* Product image */}
                    <div className="relative">
                      {s.productImage ? (
                        <img src={s.productImage} alt={s.productTitle ?? ""} className="w-full aspect-square object-cover" />
                      ) : (
                        <div className="w-full aspect-square bg-gray-100 flex items-center justify-center">
                          <ShoppingCart className="w-8 h-8 text-gray-300" />
                        </div>
                      )}
                      {/* Sold badge */}
                      {s.totalSold > 0 && (
                        <span className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full">
                          Đã bán {s.totalSold >= 1000 ? `${(s.totalSold/1000).toFixed(1)}k` : s.totalSold}
                        </span>
                      )}
                      {/* Cashback badge */}
                      <span className="absolute top-1.5 right-1.5 bg-orange-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                        -{s.cashbackPercent}%
                      </span>
                    </div>

                    <div className="p-2.5 flex flex-col flex-1">
                      <p className="text-xs font-medium text-gray-800 line-clamp-2 leading-tight mb-1.5 flex-1">
                        {s.productTitle ?? "Sản phẩm Shopee"}
                      </p>
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          {s.productPrice && (
                            <p className="text-orange-600 font-bold text-xs">{formatCurrency(s.productPrice)}</p>
                          )}
                          {s.cashbackAmount && (
                            <p className="text-green-600 text-[10px] font-medium">Hoàn ~{formatCurrency(s.cashbackAmount)}</p>
                          )}
                        </div>
                        {s.rating && (
                          <p className="text-[9px] text-yellow-500 flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-current" />{s.rating}
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => handleQuickSave(s)}
                        disabled={isSaving}
                        className="w-full h-8 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        {isSaving ? (
                          <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <><Link2 className="w-3 h-3" /> Tạo link nhanh</>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* My links section */}
      <div className="space-y-3 mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-gray-800" data-testid="heading-my-links">
            Link của {isAuthenticated ? "tôi" : "bạn"}
            {myLinks.length > 0 && <span className="text-gray-400 font-normal text-sm"> ({myLinks.length})</span>}
          </h2>
          {(isAuthenticated || phone) && (
            <button onClick={() => loadMyLinks()} className="text-xs text-orange-500 hover:underline">
              Làm mới
            </button>
          )}
        </div>

        {/* Prompt to enter phone to see links — guest only */}
        {!isAuthenticated && !phone && !loadingLinks && (
          <div className="bg-orange-50 rounded-xl border border-orange-100 px-4 py-3 text-sm text-orange-700 flex items-start gap-2">
            <Info className="h-4 w-4 mt-0.5 shrink-0" />
            <span>Nhập SĐT ở trên để xem lịch sử link đã tạo</span>
          </div>
        )}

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
        ) : myLinks.length === 0 && (isAuthenticated || phone) ? (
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

      {/* Guest upsell — subtle, not pushy */}
      {!isAuthenticated && (
        <div className="mt-8 bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl border border-orange-100 p-5 text-center">
          <p className="text-sm font-semibold text-gray-700 mb-1">Muốn rút tiền về MoMo / ngân hàng?</p>
          <p className="text-xs text-gray-500 mb-3">Đăng ký miễn phí để quản lý ví & rút tiền bất cứ lúc nào</p>
          <a href="/register" className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition-colors">
            Đăng ký miễn phí
          </a>
        </div>
      )}

      {/* Footer note */}
      <p className="text-center text-xs text-gray-400 mt-6 leading-relaxed">
        *Số tiền hoàn thực tế phụ thuộc vào giá trị đơn hàng.<br />
        Một số shop có thể giới hạn hoàn tiền.
      </p>
    </div>
  );
}
