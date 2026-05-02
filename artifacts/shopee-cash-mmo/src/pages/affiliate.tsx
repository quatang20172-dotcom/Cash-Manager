import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { formatCurrency, formatPercent } from "@/lib/format";
import {
  Link2,
  Copy,
  Check,
  Star,
  ShoppingCart,
  TrendingUp,
  ExternalLink,
  AlertCircle,
  ChevronRight,
  Clock,
  MousePointerClick,
} from "lucide-react";

const API_BASE = "/api";

interface ProductPreview {
  shopId: string;
  itemId: string;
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

function CopyButton({ text, label = "Sao chép" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({ title: "Đã sao chép vào clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Không thể sao chép", variant: "destructive" });
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={handleCopy}
      data-testid="button-copy-link"
      className="shrink-0 gap-1.5"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Đã sao chép" : label}
    </Button>
  );
}

function ProductPreviewCard({
  preview,
  onSave,
  saving,
}: {
  preview: ProductPreview;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <Card className="border-primary/20 shadow-md overflow-hidden" data-testid="card-product-preview">
      <div className="h-1.5 bg-gradient-to-r from-primary to-orange-400" />
      <CardContent className="p-6 space-y-5">
        <div className="flex gap-4">
          {preview.productImage ? (
            <img
              src={preview.productImage}
              alt={preview.productTitle ?? "Sản phẩm"}
              className="w-28 h-28 object-cover rounded-xl border shrink-0"
              data-testid="img-product-preview"
            />
          ) : (
            <div className="w-28 h-28 bg-muted rounded-xl flex items-center justify-center shrink-0">
              <ShoppingCart className="h-10 w-10 text-muted-foreground/40" />
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-2">
            {preview.productTitle ? (
              <h3 className="font-semibold text-base leading-snug line-clamp-3" data-testid="text-product-title">
                {preview.productTitle}
              </h3>
            ) : (
              <div className="space-y-1.5">
                <p className="text-sm text-muted-foreground">Đã tìm thấy sản phẩm Shopee</p>
                <p className="text-xs text-muted-foreground/60">
                  Shop #{preview.shopId} · Sản phẩm #{preview.itemId}
                </p>
              </div>
            )}

            {preview.shopName && (
              <p className="text-sm text-muted-foreground" data-testid="text-shop-name">
                {preview.shopName}
              </p>
            )}

            <div className="flex items-center gap-3 flex-wrap">
              {preview.rating && (
                <span className="flex items-center gap-1 text-sm text-amber-600 font-medium">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {preview.rating}
                </span>
              )}
              {preview.totalSold != null && (
                <span className="text-xs text-muted-foreground">
                  Đã bán {preview.totalSold.toLocaleString("vi-VN")}
                </span>
              )}
            </div>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-muted/50 rounded-xl p-3 text-center">
            <p className="text-xs text-muted-foreground mb-1">Giá bán</p>
            <p className="font-bold text-base" data-testid="text-product-price">
              {preview.productPrice ? formatCurrency(preview.productPrice) : "—"}
            </p>
          </div>
          <div className="bg-primary/8 rounded-xl p-3 text-center border border-primary/20">
            <p className="text-xs text-primary/80 mb-1">Hoàn tiền</p>
            <p className="font-bold text-base text-primary" data-testid="text-cashback-percent">
              {formatPercent(preview.cashbackPercent)}
            </p>
          </div>
          <div className="bg-green-50 dark:bg-green-950/30 rounded-xl p-3 text-center border border-green-200 dark:border-green-800">
            <p className="text-xs text-green-700 dark:text-green-400 mb-1">Nhận được</p>
            <p className="font-bold text-base text-green-700 dark:text-green-400" data-testid="text-cashback-amount">
              {preview.cashbackAmount ? formatCurrency(preview.cashbackAmount) : "—"}
            </p>
          </div>
        </div>

        {!preview.available && (
          <div className="flex items-start gap-2 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2.5 text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <p>Không lấy được thông tin chi tiết từ Shopee. Bạn vẫn có thể tạo link hoàn tiền.</p>
          </div>
        )}

        <Button
          className="w-full"
          onClick={onSave}
          disabled={saving}
          data-testid="button-create-affiliate"
        >
          {saving ? "Đang tạo..." : "Tạo link hoàn tiền"}
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </CardContent>
    </Card>
  );
}

function AffiliateLinkCard({ link, trackingUrl }: { link: AffiliateLink; trackingUrl: string }) {
  return (
    <Card className="overflow-hidden" data-testid={`card-affiliate-${link.id}`}>
      <CardContent className="p-4">
        <div className="flex gap-3">
          {link.productImage ? (
            <img
              src={link.productImage}
              alt={link.productTitle ?? ""}
              className="w-14 h-14 object-cover rounded-lg border shrink-0"
            />
          ) : (
            <div className="w-14 h-14 bg-muted rounded-lg flex items-center justify-center shrink-0">
              <ShoppingCart className="h-6 w-6 text-muted-foreground/40" />
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-1">
            <p className="font-medium text-sm leading-tight line-clamp-2" data-testid={`text-affiliate-title-${link.id}`}>
              {link.productTitle ?? `Sản phẩm Shopee`}
            </p>
            {link.shopName && (
              <p className="text-xs text-muted-foreground">{link.shopName}</p>
            )}
            <div className="flex items-center gap-3 flex-wrap">
              {link.productPrice && (
                <span className="text-xs font-medium">
                  {formatCurrency(link.productPrice)}
                </span>
              )}
              <Badge variant="secondary" className="text-primary bg-primary/10 text-xs gap-1">
                <TrendingUp className="h-3 w-3" />
                Hoàn {formatPercent(link.cashbackPercent)}
              </Badge>
              {link.cashbackAmount && (
                <span className="text-xs font-semibold text-green-700 dark:text-green-400">
                  +{formatCurrency(link.cashbackAmount)}
                </span>
              )}
            </div>
          </div>
        </div>

        <Separator className="my-3" />

        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-muted/70 rounded-lg px-3 py-1.5 overflow-hidden">
              <p className="text-xs font-mono text-muted-foreground truncate" data-testid={`text-affiliate-url-${link.id}`}>
                {trackingUrl}
              </p>
            </div>
            <CopyButton text={trackingUrl} />
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <MousePointerClick className="h-3.5 w-3.5" />
              {link.clickCount} lượt click
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {new Date(link.createdAt).toLocaleDateString("vi-VN")}
            </span>
            <a
              href={link.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-primary transition-colors"
            >
              Xem Shopee
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Affiliate() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [inputUrl, setInputUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [savedLink, setSavedLink] = useState<AffiliateLink | null>(null);
  const [myLinks, setMyLinks] = useState<AffiliateLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [linksLoaded, setLinksLoaded] = useState(false);

  if (!isAuthenticated) {
    setLocation("/login");
    return null;
  }

  const fetchPreview = useCallback(async () => {
    const trimmed = inputUrl.trim();
    if (!trimmed) return;

    if (!trimmed.includes("shopee")) {
      toast({ title: "URL không hợp lệ", description: "Vui lòng nhập link từ shopee.vn", variant: "destructive" });
      return;
    }

    setLoading(true);
    setSavedLink(null);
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
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          url: preview.originalUrl,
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
      setSavedLink(data);
      setPreview(null);
      setInputUrl("");
      setMyLinks(prev => [data, ...prev]);
      toast({ title: "Tạo link thành công!", description: "Link hoàn tiền đã được tạo và sẵn sàng chia sẻ." });
    } catch {
      toast({ title: "Không thể tạo link", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }, [preview, toast]);

  const loadMyLinks = useCallback(async () => {
    if (linksLoaded) return;
    setLoadingLinks(true);
    try {
      const res = await fetch(`${API_BASE}/affiliate/links`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setMyLinks(Array.isArray(data) ? data : []);
      setLinksLoaded(true);
    } catch {
      toast({ title: "Không thể tải lịch sử link", variant: "destructive" });
    } finally {
      setLoadingLinks(false);
    }
  }, [linksLoaded, toast]);

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2" data-testid="heading-affiliate">
          <Link2 className="h-6 w-6 text-primary" />
          Tạo link affiliate Shopee
        </h1>
        <p className="text-muted-foreground text-sm">
          Dán link sản phẩm Shopee để xem thông tin và tạo link hoàn tiền của bạn.
        </p>
      </div>

      {/* Input */}
      <Card>
        <CardContent className="p-5 space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Dán link Shopee vào đây... (vd: https://shopee.vn/...)"
              value={inputUrl}
              onChange={e => setInputUrl(e.target.value)}
              onKeyDown={e => e.key === "Enter" && fetchPreview()}
              data-testid="input-shopee-url"
              className="flex-1"
            />
            <Button
              onClick={fetchPreview}
              disabled={loading || !inputUrl.trim()}
              data-testid="button-preview-url"
              className="shrink-0"
            >
              {loading ? "Đang tải..." : "Xem trước"}
            </Button>
          </div>

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <p>
              Hỗ trợ tất cả link sản phẩm từ <strong>shopee.vn</strong>. Mức hoàn tiền ước tính {formatPercent(12)} trên giá sản phẩm.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Loading skeleton */}
      {loading && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex gap-4">
              <Skeleton className="w-28 h-28 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-px w-full" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
            <Skeleton className="h-10 w-full rounded-lg" />
          </CardContent>
        </Card>
      )}

      {/* Product preview */}
      {preview && !loading && (
        <ProductPreviewCard preview={preview} onSave={handleSave} saving={saving} />
      )}

      {/* Just-created link */}
      {savedLink && (
        <Card className="border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold text-green-800 dark:text-green-300 flex items-center gap-2">
              <Check className="h-4 w-4" />
              Link đã tạo thành công — sẵn sàng chia sẻ
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <AffiliateLinkCard
              link={savedLink}
              trackingUrl={getTrackingUrl(savedLink.trackingCode)}
            />
          </CardContent>
        </Card>
      )}

      {/* My links section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold" data-testid="heading-my-links">
            Link của tôi
          </h2>
          {!linksLoaded && (
            <Button variant="ghost" size="sm" onClick={loadMyLinks} disabled={loadingLinks} data-testid="button-load-links">
              {loadingLinks ? "Đang tải..." : "Xem lịch sử"}
            </Button>
          )}
        </div>

        {loadingLinks && (
          <div className="space-y-3">
            {[1, 2].map(i => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="flex gap-3">
                    <Skeleton className="w-14 h-14 rounded-lg shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-2/3" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {linksLoaded && myLinks.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground text-sm">
              Bạn chưa tạo link affiliate nào. Dán link Shopee để bắt đầu.
            </CardContent>
          </Card>
        )}

        {myLinks.length > 0 && (
          <div className="space-y-3">
            {myLinks.map(link => (
              <AffiliateLinkCard
                key={link.id}
                link={link}
                trackingUrl={getTrackingUrl(link.trackingCode)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
