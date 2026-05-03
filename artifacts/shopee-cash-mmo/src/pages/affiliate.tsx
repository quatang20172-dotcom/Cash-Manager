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
  X,
  Receipt,
  Target,
  Users,
  Download,
} from "lucide-react";
import { toPng } from "html-to-image";
import { QRCodeSVG } from "qrcode.react";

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
  return localStorage.getItem("token");
}

function copyToClipboard(text: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch { return false; }
}

async function smartCopy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyToClipboard(text);
  }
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

interface SuccessLinkData {
  trackingUrl: string;
  originalUrl: string;
  productTitle: string | null;
  productImage: string | null;
  productPrice: number | null;
  cashbackAmount: number | null;
  cashbackPercent: number;
  platform: string;
}

function ReceiptCardDialog({ open, onOpenChange, data }: { open: boolean; onOpenChange: (v: boolean) => void; data: SuccessLinkData | null }) {
  const { toast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onOpenChange(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open || !data) return null;
  const savings = data.cashbackAmount ?? Math.round((data.productPrice ?? 0) * data.cashbackPercent / 100);

  const generatePng = async () => {
    if (!cardRef.current) return null;
    try {
      // skipFonts avoids cross-origin font fetch warnings; filter drops images that taint the canvas
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        skipFonts: true,
        filter: (node) => !(node instanceof HTMLImageElement && !node.complete),
      });
      const blob = await (await fetch(dataUrl)).blob();
      return { blob, dataUrl };
    } catch (err) {
      toast({ title: "Không thể tạo ảnh", description: err instanceof Error ? err.message : "Lỗi", variant: "destructive" });
      return null;
    }
  };

  const download = async () => {
    setBusy(true);
    const out = await generatePng();
    if (out) {
      const a = document.createElement("a");
      a.href = out.dataUrl;
      a.download = `shopeecash-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast({ title: "Đã tải thẻ về máy" });
    }
    setBusy(false);
  };

  const share = async () => {
    setBusy(true);
    const out = await generatePng();
    setBusy(false);
    if (!out) return;
    const file = new File([out.blob], `shopeecash-saving.png`, { type: "image/png" });
    const text = `Mình vừa tiết kiệm ${savings.toLocaleString("vi-VN")}đ nhờ ShopeeCash MMO! ${data.trackingUrl}`;
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      try { await navigator.share({ files: [file], text, title: "Thẻ tiết kiệm" }); return; }
      catch (err) { if ((err as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Đã copy text", description: "Trình duyệt không hỗ trợ chia sẻ ảnh — hãy tải về và đính kèm thủ công." });
    } catch {
      toast({ title: "Không hỗ trợ chia sẻ", variant: "destructive" });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => onOpenChange(false)}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
        data-testid="receipt-card-modal"
      >
        <button
          onClick={() => onOpenChange(false)}
          aria-label="Đóng"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-5 pt-5 pb-2">
          <h3 className="text-base font-bold text-gray-900">Thẻ tiết kiệm để chia sẻ</h3>
          <p className="text-xs text-gray-500 mt-0.5">Tải về hoặc chia sẻ trực tiếp lên TikTok, Facebook, Zalo</p>
        </div>
        <div className="p-4 pt-2">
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
                  {savings.toLocaleString("vi-VN")}<span className="text-2xl">đ</span>
                </p>
                <p className="text-xs text-orange-700/80 mt-2">nhờ link hoàn tiền {data.cashbackPercent}%</p>
              </div>

              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-3 mt-2 shadow-sm">
                <p className="text-[11px] font-semibold text-gray-700 line-clamp-2 leading-tight text-center">{data.productTitle ?? "Sản phẩm hoàn tiền"}</p>
              </div>

              <div className="mt-auto flex items-end justify-between">
                <div>
                  <p className="text-[9px] text-orange-700/70 font-bold uppercase">Quét mã để mua &amp; nhận hoàn</p>
                  <p className="text-[10px] text-orange-700/60 mt-0.5">ShopeeCash MMO</p>
                </div>
                <div className="bg-white p-1.5 rounded-lg shadow-sm">
                  <QRCodeSVG value={data.trackingUrl} size={56} level="M" />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-4">
            <Button onClick={download} disabled={busy} variant="outline" className="border-orange-200 text-orange-600">
              <Download className="w-4 h-4 mr-1.5" /> {busy ? "..." : "Tải về"}
            </Button>
            <Button onClick={share} disabled={busy} className="bg-orange-500 hover:bg-orange-600">
              <Share2 className="w-4 h-4 mr-1.5" /> {busy ? "..." : "Chia sẻ"}
            </Button>
          </div>
          <p className="text-[10px] text-center text-gray-400 mt-3">Mẹo: đăng lên TikTok/Facebook để khoe & mời bạn bè cùng dùng link hoàn tiền</p>
        </div>
      </div>
    </div>
  );
}

function SuccessAffiliateModal({ data, onClose, onOpenReceipt }: { data: SuccessLinkData | null; onClose: () => void; onOpenReceipt: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!data) { setCopied(false); return; }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
    };
  }, [data, onClose]);

  if (!data) return null;

  const onCopy = async () => {
    const ok = await smartCopy(data.trackingUrl);
    if (ok) {
      setCopied(true);
      toast({ title: "Đã sao chép link!" });
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } else {
      toast({ title: "Không thể sao chép", variant: "destructive" });
    }
  };

  const onShare = async () => {
    const text = `Mình vừa tạo link hoàn tiền ${data.cashbackPercent}% cho "${data.productTitle ?? "sản phẩm này"}" — bấm vào nhận lại tiền sau khi mua: ${data.trackingUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: data.productTitle ?? "Link hoàn tiền", text, url: data.trackingUrl });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    const ok = await smartCopy(text);
    toast({ title: ok ? "Đã sao chép nội dung chia sẻ" : "Không thể chia sẻ", variant: ok ? "default" : "destructive" });
  };

  const onBuy = () => {
    window.open(data.trackingUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
        data-testid="success-affiliate-modal"
      >
        <button
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/30 hover:bg-white/50 backdrop-blur flex items-center justify-center text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Gradient header */}
        <div className="relative bg-gradient-to-br from-orange-500 via-orange-500 to-amber-500 px-6 pt-6 pb-12 text-center text-white">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-white/25 backdrop-blur mb-3 ring-4 ring-white/20">
            <Check className="w-7 h-7 text-white" strokeWidth={3} />
          </div>
          <h2 className="text-xl font-black mb-1">Link hoàn tiền đã sẵn sàng!</h2>
          <p className="text-sm text-white/90">
            Hoàn <span className="font-bold">{data.cashbackPercent}%</span>
            {data.cashbackAmount ? <> · ~<span className="font-bold">{formatCurrency(data.cashbackAmount)}</span> mỗi đơn</> : null}
          </p>
        </div>

        {/* Card pulled up */}
        <div className="px-5 -mt-8 pb-5 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-lg p-4 space-y-3">
            <div className="flex gap-3">
              {data.productImage ? (
                <img src={data.productImage} alt="" className="w-14 h-14 rounded-xl object-cover bg-gray-50 shrink-0" onError={e => (e.currentTarget.style.display = "none")} />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-orange-50 to-amber-50 flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-6 h-6 text-orange-400" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <PlatformBadge platform={data.platform} />
                <p className="text-sm font-semibold text-gray-800 line-clamp-2 mt-1 leading-snug">
                  {data.productTitle ?? data.originalUrl}
                </p>
              </div>
            </div>

            <div className="bg-orange-50 rounded-xl p-2.5 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-orange-500 shrink-0" />
              <p className="text-xs font-mono text-orange-700 truncate flex-1" data-testid="text-tracking-url">{data.trackingUrl}</p>
            </div>
          </div>

          {/* 3 big action buttons */}
          <div className="grid grid-cols-3 gap-2">
            <Button
              onClick={onBuy}
              className="h-auto flex-col gap-1 py-3 bg-orange-500 hover:bg-orange-600 text-white shadow-md"
              data-testid="button-buy-now"
            >
              <ShoppingCart className="w-5 h-5" />
              <span className="text-xs font-bold">Mua ngay</span>
            </Button>
            <Button
              onClick={onCopy}
              variant="outline"
              className="h-auto flex-col gap-1 py-3 border-orange-200 text-orange-600 hover:bg-orange-50"
              data-testid="button-copy-link"
            >
              {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              <span className="text-xs font-bold">{copied ? "Đã sao chép" : "Sao chép"}</span>
            </Button>
            <Button
              onClick={onShare}
              variant="outline"
              className="h-auto flex-col gap-1 py-3 border-orange-200 text-orange-600 hover:bg-orange-50"
              data-testid="button-share-link"
            >
              <Share2 className="w-5 h-5" />
              <span className="text-xs font-bold">Chia sẻ</span>
            </Button>
          </div>

          {/* Secondary actions row */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={onOpenReceipt}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-gray-100 bg-gray-50 hover:bg-orange-50 hover:border-orange-200 transition-colors text-gray-700"
              data-testid="button-open-receipt"
            >
              <Receipt className="w-4 h-4 text-orange-500" />
              <span className="text-[10px] font-bold leading-tight text-center">Thẻ tiết kiệm</span>
            </button>
            <Link
              href={`/price-watch?url=${encodeURIComponent(data.originalUrl)}&title=${encodeURIComponent(data.productTitle ?? "")}&img=${encodeURIComponent(data.productImage ?? "")}&price=${data.productPrice ?? ""}`}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-gray-100 bg-gray-50 hover:bg-orange-50 hover:border-orange-200 transition-colors text-gray-700"
              data-testid="link-price-watch"
            >
              <Target className="w-4 h-4 text-orange-500" />
              <span className="text-[10px] font-bold leading-tight text-center">Săn giá tốt</span>
            </Link>
            <Link
              href={`/group-buy?url=${encodeURIComponent(data.originalUrl)}&title=${encodeURIComponent(data.productTitle ?? "")}&img=${encodeURIComponent(data.productImage ?? "")}`}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl border border-gray-100 bg-gray-50 hover:bg-orange-50 hover:border-orange-200 transition-colors text-gray-700"
              data-testid="link-group-buy"
            >
              <Users className="w-4 h-4 text-orange-500" />
              <span className="text-[10px] font-bold leading-tight text-center">Mua chung</span>
            </Link>
          </div>

          <p className="text-[11px] text-center text-gray-400 leading-relaxed">
            Mua qua link này để được hoàn tiền sau khi đơn hoàn tất.<br />
            Chia sẻ thẻ tiết kiệm hoặc mời bạn bè mua chung để nhận thêm bonus.
          </p>
        </div>
      </div>
    </div>
  );
}

function ShopeeIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="5" fill="#EE4D2D"/>
      <path d="M12 4C9.8 4 8 5.8 8 8H6.5C6.2 8 6 8.2 6 8.5L5.5 18C5.5 18.3 5.7 18.5 6 18.5H18C18.3 18.5 18.5 18.3 18.5 18L18 8.5C18 8.2 17.8 8 17.5 8H16C16 5.8 14.2 4 12 4ZM12 5.5C13.4 5.5 14.5 6.6 14.5 8H9.5C9.5 6.6 10.6 5.5 12 5.5ZM12 11C11 11 10.5 11.7 10.5 12.5C10.5 13.3 11 14 12 14C13 14 13.5 13.3 13.5 12.5C13.5 11.7 13 11 12 11Z" fill="white"/>
    </svg>
  );
}
function LazadaIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="5" fill="#0F146D"/>
      <text x="12" y="16" textAnchor="middle" fill="white" fontSize="7" fontWeight="bold">Lzd</text>
    </svg>
  );
}
function TikTokIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="5" fill="#010101"/>
      <path d="M16.5 9.2C15.8 9.2 15.2 8.9 14.8 8.4V13C14.8 14.9 13.2 16.5 11.3 16.5C9.4 16.5 7.8 14.9 7.8 13C7.8 11.1 9.4 9.5 11.3 9.5C11.5 9.5 11.6 9.5 11.8 9.6V11.3C11.6 11.3 11.5 11.2 11.3 11.2C10.4 11.2 9.7 11.9 9.7 12.8C9.7 13.7 10.4 14.4 11.3 14.4C12.2 14.4 12.9 13.7 12.9 12.8V7H14.8C14.8 8.2 15.5 9.2 16.5 9.2Z" fill="white"/>
    </svg>
  );
}

function PlatformBadge({ platform }: { platform: string }) {
  const map: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
    shopee: { label: "Shopee 12%", className: "bg-orange-100 text-orange-700 border-orange-200", icon: <ShopeeIcon size={12} /> },
    lazada: { label: "Lazada 10%", className: "bg-blue-100 text-blue-700 border-blue-200", icon: <LazadaIcon size={12} /> },
    tiktok: { label: "TikTok 9%", className: "bg-gray-100 text-gray-700 border-gray-200", icon: <TikTokIcon size={12} /> },
    unknown: { label: "Không rõ", className: "bg-gray-100 text-gray-500 border-gray-200", icon: null },
  };
  const { label, className, icon } = map[platform] ?? map.unknown;
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold flex items-center gap-1 ${className}`}>
      {icon}{label}
    </Badge>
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

function SavedLinkCard({ link, isNew, onOpenReceipt }: { link: AffiliateLink; isNew?: boolean; onOpenReceipt: () => void }) {
  const [copied, setCopied] = useState(false);
  const trackingUrl = getTrackingUrl(link.trackingCode);

  const handleCopy = async () => {
    const ok = await smartCopy(trackingUrl);
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };

  const handleShare = async () => {
    const text = link.productTitle
      ? `Mua "${link.productTitle}" qua link này để được hoàn tiền ${link.cashbackPercent}%!\n${trackingUrl}`
      : `Link hoàn tiền ${link.cashbackPercent}% ShopeeCash:\n${trackingUrl}`;
    if (navigator.share) {
      try { await navigator.share({ title: "ShopeeCash — Link hoàn tiền", text, url: trackingUrl }); return; }
      catch {}
    }
    await smartCopy(trackingUrl);
  };

  return (
    <div
      className={`bg-white rounded-xl p-4 shadow-sm transition-all ${
        isNew
          ? "border-2 border-orange-400 ring-4 ring-orange-200/60 shadow-lg shadow-orange-200/50"
          : "border border-gray-100"
      }`}
      data-testid={isNew ? "saved-link-card-new" : "saved-link-card"}
    >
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
            {isNew && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-500 text-white animate-pulse">
                ✨ MỚI
              </span>
            )}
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
            onClick={onOpenReceipt}
            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold transition-colors"
            data-testid="button-saved-link-receipt"
            aria-label="Tạo thẻ tiết kiệm"
          >
            <Receipt className="h-3.5 w-3.5" /> Thẻ
          </button>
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
  const [successLink, setSuccessLink] = useState<SuccessLinkData | null>(null);
  const [receiptData, setReceiptData] = useState<SuccessLinkData | null>(null);
  const [newLinkId, setNewLinkId] = useState<number | null>(null);
  const newLinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [myLinks, setMyLinks] = useState<AffiliateLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [showAllLinks, setShowAllLinks] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestedProduct[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [quickSaving, setQuickSaving] = useState<string | null>(null); // unique key being saved
  const [showMobileDrawer, setShowMobileDrawer] = useState(false);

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

  // Suggestions are only loaded after user calls fetchPreview (not on mount)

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

      const trackUrl = `${window.location.origin}${(import.meta.env.BASE_URL ?? "").replace(/\/$/, "")}/api/affiliate/go/${data.trackingCode}`;
      await smartCopy(trackUrl);

      setMyLinks(prev => [data, ...prev]);
      setNewLinkId(data.id);
      if (newLinkTimerRef.current) clearTimeout(newLinkTimerRef.current);
      newLinkTimerRef.current = setTimeout(() => setNewLinkId(null), 30000);
      setSuccessLink({
        trackingUrl: trackUrl,
        originalUrl: product.originalUrl,
        productTitle: product.productTitle,
        productImage: product.productImage,
        productPrice: product.productPrice,
        cashbackAmount: product.cashbackAmount ?? null,
        cashbackPercent: product.cashbackPercent,
        platform: product.platform,
      });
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

      const trackUrl = getTrackingUrl(data.trackingCode);
      await smartCopy(trackUrl);

      setMyLinks(prev => [data, ...prev]);
      setNewLinkId(data.id);
      if (newLinkTimerRef.current) clearTimeout(newLinkTimerRef.current);
      newLinkTimerRef.current = setTimeout(() => setNewLinkId(null), 30000);
      setSuccessLink({
        trackingUrl: trackUrl,
        originalUrl: preview.originalUrl,
        productTitle: preview.productTitle,
        productImage: preview.productImage,
        productPrice: preview.productPrice,
        cashbackAmount: preview.cashbackAmount,
        cashbackPercent: preview.cashbackPercent,
        platform: preview.platform,
      });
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
  const hasSuggestions = loadingSuggestions || suggestions.length > 0;

  const renderSuggestions = () => loadingSuggestions ? (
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
            <div className="relative">
              {s.productImage ? (
                <img src={s.productImage} alt={s.productTitle ?? ""} className="w-full aspect-square object-cover" />
              ) : (
                <div className="w-full aspect-square bg-gray-100 flex items-center justify-center">
                  <ShoppingCart className="w-8 h-8 text-gray-300" />
                </div>
              )}
              {s.totalSold > 0 && (
                <span className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full">
                  Đã bán {s.totalSold >= 1000 ? `${(s.totalSold/1000).toFixed(1)}k` : s.totalSold}
                </span>
              )}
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
                  {s.productPrice && <p className="text-orange-600 font-bold text-xs">{formatCurrency(s.productPrice)}</p>}
                  {s.cashbackAmount && <p className="text-green-600 text-[10px] font-medium">Hoàn ~{formatCurrency(s.cashbackAmount)}</p>}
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
                {isSaving
                  ? <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : <><Link2 className="w-3 h-3" /> Tạo link nhanh</>}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <SuccessAffiliateModal
        data={successLink}
        onClose={() => setSuccessLink(null)}
        onOpenReceipt={() => { if (successLink) setReceiptData(successLink); }}
      />
      <ReceiptCardDialog
        open={!!receiptData}
        onOpenChange={(v) => { if (!v) setReceiptData(null); }}
        data={receiptData}
      />
      {/* ── MAIN LAYOUT: single col mobile, 2-col desktop when suggestions visible ── */}
      <div className={`mx-auto pb-16 px-4 transition-all duration-300 ${hasSuggestions ? "max-w-5xl" : "max-w-lg"}`}>
        <div className="flex gap-6 items-start">
          {/* ── LEFT COLUMN: main content ── */}
          <div className="flex-1 min-w-0">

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

        {/* Supported platforms with icons */}
        <div className="px-4 pb-3 flex items-center gap-3 text-xs text-gray-500">
          <span className="text-gray-400">Hỗ trợ:</span>
          <span className="flex items-center gap-1 font-semibold text-orange-600">
            <ShopeeIcon size={14} /> Shopee 12%
          </span>
          <span className="flex items-center gap-1 font-semibold text-blue-600">
            <LazadaIcon size={14} /> Lazada 10%
          </span>
          <span className="flex items-center gap-1 font-semibold text-gray-700">
            <TikTokIcon size={14} /> TikTok 9%
          </span>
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
                <SavedLinkCard
                  key={link.id}
                  link={link}
                  isNew={link.id === newLinkId}
                  onOpenReceipt={() => setReceiptData({
                    trackingUrl: getTrackingUrl(link.trackingCode),
                    originalUrl: link.originalUrl,
                    productTitle: link.productTitle,
                    productImage: link.productImage,
                    productPrice: link.productPrice,
                    cashbackAmount: link.cashbackAmount,
                    cashbackPercent: link.cashbackPercent,
                    platform: link.platform ?? "shopee",
                  })}
                />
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

      {/* Register CTA — moved below results so newly-created link is the focus */}
      {!isAuthenticated && (
        <div className="mt-6 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-4 shadow-sm">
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
              Đăng ký miễn phí — quản lý ví & rút tiền
            </Link>
            <Link href="/login" className="h-10 px-4 rounded-xl bg-white/20 text-white font-semibold text-xs flex items-center justify-center hover:bg-white/30 transition-colors whitespace-nowrap">
              Đã có tài khoản
            </Link>
          </div>
        </div>
      )}

      {/* Footer note */}
      <p className="text-center text-xs text-gray-400 mt-6 leading-relaxed">
        *Số tiền hoàn thực tế phụ thuộc vào giá trị đơn hàng.<br />
        Một số shop có thể giới hạn hoàn tiền.
      </p>
          </div>
          {/* ── END LEFT COLUMN ── */}

          {/* ── RIGHT COLUMN: suggestions sidebar (desktop only) ── */}
          {hasSuggestions && (
            <aside className="hidden lg:block w-72 xl:w-80 shrink-0 sticky top-20 self-start">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
                  <h2 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-orange-100 flex items-center justify-center text-orange-500 text-[10px] font-bold">✦</span>
                    Sản phẩm tương tự
                  </h2>
                  {!loadingSuggestions && (
                    <span className="text-[10px] text-gray-400">{suggestions.length} gợi ý</span>
                  )}
                </div>
                <div className="p-3 max-h-[calc(100vh-160px)] overflow-y-auto no-scrollbar">
                  {renderSuggestions()}
                </div>
              </div>
            </aside>
          )}
          {/* ── END RIGHT COLUMN ── */}
        </div>
      </div>
      {/* ── END MAIN LAYOUT ── */}

      {/* ── MOBILE BOTTOM DRAWER for suggestions ── */}
      {hasSuggestions && (
        <div className="lg:hidden">
          {/* Floating pill button */}
          <div className={`fixed bottom-20 inset-x-0 flex justify-center z-40 transition-opacity duration-200 ${showMobileDrawer ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
            <button
              onClick={() => setShowMobileDrawer(true)}
              className="flex items-center gap-2 bg-gray-900/90 backdrop-blur-sm text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl active:scale-95 transition-transform"
            >
              <span className="text-orange-400 text-sm">✦</span>
              {loadingSuggestions ? "Đang tìm sản phẩm..." : `${suggestions.length} sản phẩm tương tự`}
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Backdrop */}
          {showMobileDrawer && (
            <div
              className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm"
              onClick={() => setShowMobileDrawer(false)}
            />
          )}

          {/* Bottom drawer */}
          <div className={`fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl shadow-2xl transition-transform duration-300 ease-out ${showMobileDrawer ? "translate-y-0" : "translate-y-full"}`}>
            {/* Drag handle */}
            <div
              className="flex justify-center pt-3 pb-1 cursor-pointer"
              onClick={() => setShowMobileDrawer(false)}
            >
              <div className="w-10 h-1 bg-gray-200 rounded-full" />
            </div>
            {/* Drawer header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
              <h2 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-orange-100 flex items-center justify-center text-orange-500 text-[10px] font-bold">✦</span>
                Sản phẩm tương tự
                <span className="text-gray-400 font-normal text-xs">· ưu tiên bán chạy</span>
              </h2>
              <button
                onClick={() => setShowMobileDrawer(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Scrollable content */}
            <div className="p-3 overflow-y-auto max-h-[65vh] no-scrollbar pb-8">
              {renderSuggestions()}
            </div>
          </div>
        </div>
      )}
      {/* ── END MOBILE DRAWER ── */}
    </>
  );
}
