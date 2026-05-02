import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";
import {
  Copy, Check, Link2, Phone, Info, Star, Clock, Tag, Zap, ShoppingBag,
} from "lucide-react";

const API_BASE = "/api";
const PHONE_STORAGE_KEY = "scm_phone";

interface Coupon {
  id: number;
  code: string;
  title: string;
  description: string | null;
  shopName: string;
  platform: string;
  discountType: string;
  discountValue: number;
  minOrderValue: number | null;
  maxDiscount: number | null;
  shopeeUrl: string;
  productTitle: string | null;
  productImage: string | null;
  productPrice: number | null;
  originalPrice: number | null;
  totalSold: number;
  cashbackPercent: number;
  usedCount: number;
  maxUses: number | null;
  expiresAt: string | null;
  isActive: boolean;
  isFeatured: boolean;
  category: string | null;
}

interface LinkResult {
  trackingCode: string;
  couponCode: string;
  productTitle: string | null;
  productImage: string | null;
  productPrice: number | null;
  originalPrice: number | null;
  shopName: string;
  platform: string;
  cashbackPercent: number;
}

function getPlatformStyle(platform: string) {
  switch (platform) {
    case "shopee": return { bg: "bg-orange-500", light: "bg-orange-50", text: "text-orange-600", border: "border-orange-200", label: "Shopee" };
    case "lazada": return { bg: "bg-blue-600", light: "bg-blue-50", text: "text-blue-600", border: "border-blue-200", label: "Lazada" };
    case "tiktok": return { bg: "bg-black", light: "bg-gray-50", text: "text-gray-800", border: "border-gray-200", label: "TikTok Shop" };
    default: return { bg: "bg-gray-500", light: "bg-gray-50", text: "text-gray-600", border: "border-gray-200", label: "Khác" };
  }
}

function PlatformIcon({ platform, size = 16 }: { platform: string; size?: number }) {
  if (platform === "shopee") {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="40" height="40" rx="8" fill="#EE4D2D"/>
        <path d="M20 8C16.13 8 13 11.13 13 15H11C10.45 15 10 15.45 10 16L9 31C9 31.55 9.45 32 10 32H30C30.55 32 31 31.55 31 31L30 16C30 15.45 29.55 15 29 15H27C27 11.13 23.87 8 20 8ZM20 10C22.76 10 25 12.24 25 15H15C15 12.24 17.24 10 20 10ZM20 21C18.34 21 17 19.66 17 18C17 16.34 18.34 15 20 15C21.66 15 23 16.34 23 18C23 19.66 21.66 21 20 21Z" fill="white"/>
      </svg>
    );
  }
  if (platform === "lazada") {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="40" height="40" rx="8" fill="#0F146D"/>
        <text x="50%" y="56%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="13" fontWeight="bold">Lzd</text>
      </svg>
    );
  }
  if (platform === "tiktok") {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="40" height="40" rx="8" fill="#010101"/>
        <path d="M28 15.5C26.6 15.5 25.4 14.9 24.6 13.9V22.5C24.6 25.8 21.9 28.5 18.6 28.5C15.3 28.5 12.6 25.8 12.6 22.5C12.6 19.2 15.3 16.5 18.6 16.5C18.9 16.5 19.2 16.5 19.5 16.6V19.7C19.2 19.6 18.9 19.6 18.6 19.6C17 19.6 15.7 20.9 15.7 22.5C15.7 24.1 17 25.4 18.6 25.4C20.2 25.4 21.5 24.1 21.5 22.5V11.5H24.6C24.6 13.7 26.1 15.5 28 15.5Z" fill="white"/>
      </svg>
    );
  }
  return <ShoppingBag size={size} className="text-gray-400" />;
}

function formatExpiry(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  const now = new Date();
  const diff = Math.floor((d.getTime() - now.getTime()) / 86400000);
  if (diff < 0) return "Đã hết hạn";
  if (diff === 0) return "Hết hạn hôm nay";
  if (diff <= 3) return `Còn ${diff} ngày`;
  return `HSD: ${d.toLocaleDateString("vi-VN")}`;
}

function getToken(): string | null {
  return localStorage.getItem("token");
}
function getSavedPhone(): string {
  return localStorage.getItem(PHONE_STORAGE_KEY) ?? "";
}
function savePhone(p: string) {
  if (p) localStorage.setItem(PHONE_STORAGE_KEY, p);
}
function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^84/, "0");
}
function getTrackingUrl(code: string): string {
  const base = window.location.origin;
  const basePath = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  return `${base}${basePath}/api/affiliate/go/${code}`;
}

export default function Coupons() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<string[]>(["all"]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [activePlatform, setActivePlatform] = useState("all");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [linkResult, setLinkResult] = useState<Record<number, LinkResult>>({});
  const [linkLoading, setLinkLoading] = useState<number | null>(null);

  // Phone for guests
  const [phone, setPhone] = useState(getSavedPhone());
  const [phoneError, setPhoneError] = useState("");
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [pendingCouponId, setPendingCouponId] = useState<number | null>(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activePlatform !== "all") params.set("platform", activePlatform);
      if (activeCategory !== "all") params.set("category", activeCategory);
      const res = await fetch(`${API_BASE}/coupons?${params}`);
      const data = await res.json();
      setCoupons(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Không thể tải danh sách coupon", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [activePlatform, activeCategory, toast]);

  useEffect(() => {
    fetch(`${API_BASE}/coupons/categories`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setCategories(d); })
      .catch(() => {});
  }, []);

  useEffect(() => { loadCoupons(); }, [loadCoupons]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
      toast({ title: "✅ Đã sao chép mã!", description: `Mã: ${code}` });
    } catch {
      toast({ title: "Không thể sao chép", variant: "destructive" });
    }
  };

  const validatePhone = (val: string): boolean => {
    const d = normalizePhone(val);
    if (!d || d.length !== 10 || !d.startsWith("0")) {
      setPhoneError("SĐT không hợp lệ (10 chữ số VN)");
      return false;
    }
    setPhoneError("");
    return true;
  };

  const doCreateLink = useCallback(async (couponId: number, phoneVal?: string) => {
    const usePhone = phoneVal ?? phone;
    if (!isAuthenticated && !validatePhone(usePhone)) return;
    if (!isAuthenticated) savePhone(usePhone);

    setLinkLoading(couponId);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (isAuthenticated && getToken()) {
        headers["Authorization"] = `Bearer ${getToken()}`;
      }
      const body: Record<string, string> = {};
      if (!isAuthenticated) body.phone = normalizePhone(usePhone);

      const res = await fetch(`${API_BASE}/coupons/${couponId}/link`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Lỗi", description: data.message, variant: "destructive" });
        return;
      }

      setLinkResult(prev => ({ ...prev, [couponId]: data }));
      const url = getTrackingUrl(data.trackingCode);
      try {
        await navigator.clipboard.writeText(url);
        toast({ title: "✅ Link affiliate đã tạo & sao chép!", description: "Dán và chia sẻ để nhận tiền hoàn" });
      } catch {
        toast({ title: "✅ Link affiliate đã tạo thành công!" });
      }
    } catch {
      toast({ title: "Không thể tạo link", variant: "destructive" });
    } finally {
      setLinkLoading(null);
      setShowPhoneModal(false);
      setPendingCouponId(null);
    }
  }, [isAuthenticated, phone, toast]);

  const handleCreateLink = (couponId: number) => {
    if (!isAuthenticated && !getSavedPhone() && !phone) {
      setPendingCouponId(couponId);
      setShowPhoneModal(true);
      return;
    }
    doCreateLink(couponId);
  };

  const platforms = ["all", "shopee", "lazada", "tiktok"];
  const platformLabels: Record<string, string> = { all: "Tất cả sàn", shopee: "Shopee", lazada: "Lazada", tiktok: "TikTok" };

  const categoryLabels: Record<string, string> = { all: "Tất cả", "Điện tử": "Điện tử", "Thời trang": "Thời trang", "Làm đẹp": "Làm đẹp", "Thể thao": "Thể thao" };

  return (
    <div className="max-w-2xl mx-auto pb-16 px-4">
      {/* Header */}
      <div className="pt-6 pb-4">
        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
          <Tag className="w-6 h-6 text-orange-500" />
          Mã giảm giá
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Copy mã &amp; tạo link affiliate để nhận thêm tiền hoàn
        </p>
      </div>

      {/* Platform tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar">
        {platforms.map(p => (
          <button
            key={p}
            onClick={() => setActivePlatform(p)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all border ${
              activePlatform === p
                ? "bg-orange-500 text-white border-orange-500"
                : "bg-white text-gray-600 border-gray-200 hover:border-orange-300"
            }`}
          >
            {p !== "all" && <PlatformIcon platform={p} size={14} />}
            {platformLabels[p]}
          </button>
        ))}
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-4 no-scrollbar">
        {categories.map(c => (
          <button
            key={c}
            onClick={() => setActiveCategory(c)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
              activeCategory === c
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"
            }`}
          >
            {c === "all" ? "Tất cả" : c}
          </button>
        ))}
      </div>

      {/* Guest note */}
      {!isAuthenticated && (
        <div className="bg-orange-50 border border-orange-100 rounded-xl px-4 py-3 mb-4 flex items-start gap-2 text-sm text-orange-700">
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Nhập SĐT để tạo link affiliate &amp; nhận tiền hoàn tự động</span>
        </div>
      )}

      {/* Coupon grid */}
      {loading ? (
        <div className="grid gap-3">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
              <div className="flex gap-3">
                <Skeleton className="w-16 h-16 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-10 flex-1 rounded-xl" />
                <Skeleton className="h-10 flex-1 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : coupons.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Tag className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Không có mã giảm giá nào</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {coupons.map(coupon => {
            const style = getPlatformStyle(coupon.platform);
            const expiry = formatExpiry(coupon.expiresAt);
            const isCopied = copiedCode === coupon.code;
            const isLinking = linkLoading === coupon.id;
            const result = linkResult[coupon.id];
            const isExpired = coupon.expiresAt && new Date(coupon.expiresAt) < new Date();
            const discountLabel = coupon.discountType === "percent"
              ? `Giảm ${coupon.discountValue}%`
              : `Giảm ${formatCurrency(Number(coupon.discountValue))}`;

            return (
              <div key={coupon.id} className={`bg-white rounded-2xl border overflow-hidden shadow-sm ${isExpired ? "opacity-60" : ""}`}>
                {/* Featured stripe */}
                {coupon.isFeatured && (
                  <div className="bg-gradient-to-r from-orange-500 to-amber-400 px-4 py-1 flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-white" />
                    <span className="text-white text-[10px] font-bold uppercase tracking-wide">Nổi bật</span>
                  </div>
                )}

                <div className="p-4">
                  <div className="flex gap-3 mb-3">
                    {/* Product image */}
                    <div className="relative shrink-0">
                      {coupon.productImage ? (
                        <img src={coupon.productImage} alt={coupon.title} className="w-16 h-16 rounded-xl object-cover border border-gray-100" />
                      ) : (
                        <div className={`w-16 h-16 rounded-xl ${style.light} flex items-center justify-center`}>
                          <PlatformIcon platform={coupon.platform} size={28} />
                        </div>
                      )}
                      {/* Platform icon overlay */}
                      <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${style.bg} flex items-center justify-center shadow-sm`}>
                        <PlatformIcon platform={coupon.platform} size={12} />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-0.5">
                        <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{coupon.title}</p>
                        {expiry && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                            expiry === "Đã hết hạn" ? "bg-red-100 text-red-600" :
                            expiry.startsWith("Còn") ? "bg-amber-100 text-amber-700" :
                            "bg-gray-100 text-gray-500"
                          }`}>
                            <Clock className="w-2 h-2 inline mr-0.5" />{expiry}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400">{coupon.shopName}</p>

                      {/* Pricing row */}
                      <div className="flex items-center gap-2 mt-1">
                        {coupon.productPrice && (
                          <span className="text-orange-600 font-bold text-xs">{formatCurrency(Number(coupon.productPrice))}</span>
                        )}
                        {coupon.originalPrice && coupon.productPrice && (
                          <span className="text-gray-400 text-[10px] line-through">{formatCurrency(Number(coupon.originalPrice))}</span>
                        )}
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${style.light} ${style.text}`}>
                          {discountLabel}
                        </span>
                      </div>

                      {/* Stats */}
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-400">
                        {coupon.totalSold > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 text-yellow-400 fill-current" />
                            {coupon.totalSold >= 1000 ? `${(coupon.totalSold / 1000).toFixed(1)}k bán` : `${coupon.totalSold} bán`}
                          </span>
                        )}
                        <span className="text-green-600 font-semibold">Hoàn {coupon.cashbackPercent}%</span>
                        {coupon.minOrderValue && (
                          <span>Đơn từ {formatCurrency(Number(coupon.minOrderValue))}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Coupon code box */}
                  <div className={`flex items-center gap-2 rounded-xl border-2 border-dashed ${style.border} ${style.light} px-3 py-2 mb-3`}>
                    <Tag className={`w-4 h-4 ${style.text} shrink-0`} />
                    <code className={`flex-1 font-mono font-black text-sm tracking-wider ${style.text}`}>{coupon.code}</code>
                    <button
                      onClick={() => handleCopyCode(coupon.code)}
                      className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors ${
                        isCopied ? "bg-green-500 text-white" : `${style.bg} text-white`
                      }`}
                    >
                      {isCopied ? <><Check className="w-3 h-3" /> Đã copy</> : <><Copy className="w-3 h-3" /> Copy</>}
                    </button>
                  </div>

                  {/* Affiliate link result */}
                  {result && (
                    <div className="bg-gray-50 rounded-xl px-3 py-2 mb-3 flex items-center gap-2">
                      <code className="text-xs text-gray-500 flex-1 truncate">
                        {getTrackingUrl(result.trackingCode)}
                      </code>
                      <button
                        onClick={async () => {
                          await navigator.clipboard.writeText(getTrackingUrl(result.trackingCode));
                          toast({ title: "✅ Đã sao chép link!" });
                        }}
                        className="text-orange-500 hover:text-orange-600 shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Action buttons */}
                  {!isExpired && (
                    <button
                      onClick={() => handleCreateLink(coupon.id)}
                      disabled={isLinking}
                      className="w-full h-10 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isLinking ? (
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : result ? (
                        <><Check className="w-4 h-4" /> Sao chép link affiliate</>
                      ) : (
                        <><Link2 className="w-4 h-4" /> Tạo link affiliate &amp; nhận hoàn tiền</>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Phone modal for guest */}
      {showPhoneModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center p-4" onClick={() => setShowPhoneModal(false)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-gray-900 mb-1">Nhập SĐT nhận tiền hoàn</h3>
            <p className="text-xs text-gray-500 mb-4">SĐT dùng để xác nhận hoàn tiền, không cần đăng ký</p>
            <div className={`flex items-center gap-2 rounded-xl border px-3 h-12 mb-2 ${phoneError ? "border-red-300 bg-red-50" : "border-gray-200"}`}>
              <Phone className="h-4 w-4 text-gray-400" />
              <input
                type="tel"
                value={phone}
                onChange={e => { setPhone(e.target.value); if (phoneError) setPhoneError(""); }}
                placeholder="0912 345 678"
                autoFocus
                className="flex-1 text-sm bg-transparent outline-none"
              />
            </div>
            {phoneError && <p className="text-xs text-red-500 mb-2 px-1">{phoneError}</p>}
            <button
              onClick={() => {
                if (!validatePhone(phone)) return;
                setPhone(normalizePhone(phone));
                if (pendingCouponId !== null) doCreateLink(pendingCouponId, normalizePhone(phone));
              }}
              className="w-full h-11 rounded-xl bg-orange-500 text-white font-bold text-sm"
            >
              Xác nhận &amp; Tạo link
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
