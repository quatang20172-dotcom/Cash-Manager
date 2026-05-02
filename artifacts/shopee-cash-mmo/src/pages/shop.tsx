import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { Loader } from "@/components/ui/loader";
import { Badge } from "@/components/ui/badge";
import { MousePointerClick, ShoppingBag, ExternalLink, Copy, Store, ChevronLeft } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const PLATFORMS: Record<string, { label: string; color: string; bg: string }> = {
  shopee:  { label: "Shopee",    color: "text-orange-600", bg: "bg-orange-50" },
  lazada:  { label: "Lazada",    color: "text-blue-800",   bg: "bg-blue-50" },
  tiktok:  { label: "TikTok",    color: "text-gray-900",   bg: "bg-gray-50" },
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-orange-500 transition-colors px-2 py-1 rounded-lg hover:bg-orange-50">
      <Copy className="w-3.5 h-3.5" />
      {copied ? "Đã copy!" : "Copy link"}
    </button>
  );
}

type ShopData = {
  seller: { name: string; avatarUrl: string | null; referralCode: string; memberSince: string; totalProducts: number; totalClicks: number };
  links: any[];
};

export default function ShopPage() {
  const params = useParams<{ username: string }>();
  const referralCode = params.username;
  const [data, setData] = useState<ShopData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/seller-links/shop/${referralCode}`)
      .then(async r => {
        if (r.status === 404) { setNotFound(true); return; }
        setData(await r.json());
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [referralCode]);

  if (loading) return <div className="flex justify-center py-32"><Loader size="lg" /></div>;
  if (notFound || !data) return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
        <Store className="w-10 h-10 text-gray-300" />
      </div>
      <h2 className="text-xl font-bold text-gray-700 mb-2">Shop không tồn tại</h2>
      <p className="text-gray-400 mb-6">Link shop không hợp lệ hoặc đã bị vô hiệu hóa.</p>
      <Link href="/" className="text-orange-500 hover:underline text-sm font-semibold">← Về trang chủ</Link>
    </div>
  );

  const { seller, links } = data;
  const platforms = [...new Set(links.map(l => l.platform))];
  const filteredLinks = filter === "all" ? links : links.filter(l => l.platform === filter);

  const getShortUrl = (code: string) => `${window.location.origin}${BASE}/api/seller-links/r/${code}`;

  return (
    <div className="max-w-4xl mx-auto pb-16">
      {/* Back */}
      <div className="py-4">
        <Link href="/" className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Trang chủ
        </Link>
      </div>

      {/* Shop header */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white mb-6">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 text-2xl font-black">
            {seller.avatarUrl ? (
              <img src={seller.avatarUrl} alt={seller.name} className="w-full h-full rounded-2xl object-cover" />
            ) : (
              seller.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-black">{seller.name}</h1>
            <p className="text-orange-100 text-sm mt-0.5">🏪 Shop hoàn tiền trên ShopeeCash MMO</p>
            <div className="flex items-center gap-4 mt-3 text-sm">
              <span className="flex items-center gap-1.5 bg-white/20 rounded-xl px-3 py-1">
                <ShoppingBag className="w-4 h-4" />
                {seller.totalProducts} sản phẩm
              </span>
              <span className="flex items-center gap-1.5 bg-white/20 rounded-xl px-3 py-1">
                <MousePointerClick className="w-4 h-4" />
                {seller.totalClicks.toLocaleString()} lượt xem
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 bg-white/10 rounded-xl p-3">
          <p className="text-xs text-orange-100 mb-1">💡 Mua sắm qua shop này để nhận hoàn tiền tự động về ví ShopeeCash MMO</p>
        </div>
      </div>

      {/* Platform filter */}
      {platforms.length > 1 && (
        <div className="flex gap-2 mb-5 overflow-x-auto no-scrollbar">
          <button onClick={() => setFilter("all")}
            className={`shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${filter === "all" ? "bg-orange-500 text-white" : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"}`}>
            Tất cả ({links.length})
          </button>
          {platforms.map(p => (
            <button key={p} onClick={() => setFilter(p)}
              className={`shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${filter === p ? "bg-orange-500 text-white" : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"}`}>
              {PLATFORMS[p]?.label} ({links.filter(l => l.platform === p).length})
            </button>
          ))}
        </div>
      )}

      {/* Product grid */}
      {filteredLinks.length === 0 ? (
        <div className="text-center py-16 text-gray-400">Chưa có sản phẩm nào</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLinks.map(link => {
            const plat = PLATFORMS[link.platform] || PLATFORMS.shopee;
            const shortUrl = getShortUrl(link.shortCode);
            return (
              <div key={link.id} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-md hover:border-orange-200 transition-all group">
                {link.productImageUrl ? (
                  <div className="aspect-square overflow-hidden bg-gray-50">
                    <img src={link.productImageUrl} alt={link.productTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  </div>
                ) : (
                  <div className="aspect-square bg-gradient-to-br from-orange-50 to-orange-100 flex items-center justify-center">
                    <ShoppingBag className="w-12 h-12 text-orange-300" />
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${plat.bg} ${plat.color}`}>{plat.label}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-50 text-green-600">Hoàn {link.cashbackPercent}%</span>
                  </div>
                  <p className="font-semibold text-sm text-gray-800 line-clamp-2 mb-4 leading-snug">{link.productTitle}</p>

                  <div className="flex items-center gap-2">
                    <a href={shortUrl}
                      className="flex-1 flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold py-2.5 rounded-xl transition-colors">
                      <ExternalLink className="w-4 h-4" />
                      Mua & nhận hoàn tiền
                    </a>
                    <CopyButton text={shortUrl} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer note */}
      <div className="mt-10 text-center">
        <p className="text-sm text-gray-400">Powered by <span className="font-bold text-orange-500">ShopeeCash MMO</span> · Hoàn tiền tự động từ Shopee, Lazada, TikTok</p>
        <Link href="/register" className="inline-block mt-2 text-xs text-orange-500 hover:underline font-semibold">
          Đăng ký miễn phí để tạo shop hoàn tiền của bạn →
        </Link>
      </div>
    </div>
  );
}
