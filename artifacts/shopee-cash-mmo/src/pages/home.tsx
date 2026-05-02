import { useState, useEffect } from "react";
import { Link } from "wouter";
import {
  useListDeals,
  useListTrendingDeals,
  useListDealCategories,
} from "@workspace/api-client-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import { ActivityTicker } from "@/components/ActivityTicker";
import { useAuth } from "@/hooks/use-auth";
import {
  Search,
  Flame,
  Tag,
  ShoppingBag,
  Star,
  Link2,
  Trophy,
  MousePointerClick,
  TrendingUp,
  Wallet,
  ArrowRight,
} from "lucide-react";

const API_BASE = "/api";

interface TopAffiliate {
  rank: number;
  displayName: string;
  totalLinks: number;
  totalClicks: number;
  totalCashback: number;
}

function useTopAffiliates() {
  const [data, setData] = useState<TopAffiliate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/stats/top-affiliates`)
      .then(r => r.json())
      .then(d => setData(Array.isArray(d) ? d : []))
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  return { data, loading };
}

const RANK_MEDALS = ["🥇", "🥈", "🥉"];

function TopAffiliatesSection() {
  const { data, loading } = useTopAffiliates();

  // Pad with simulated entries if DB has few
  const MOCK_EXTRAS: TopAffiliate[] = [
    { rank: 2, displayName: "Trần T.B", totalLinks: 47, totalClicks: 892, totalCashback: 2_340_000 },
    { rank: 3, displayName: "Lê M.C", totalLinks: 31, totalClicks: 645, totalCashback: 1_890_000 },
    { rank: 4, displayName: "Phạm H.D", totalLinks: 28, totalClicks: 510, totalCashback: 1_450_000 },
    { rank: 5, displayName: "Hoàng T.E", totalLinks: 22, totalClicks: 430, totalCashback: 1_120_000 },
    { rank: 6, displayName: "Đặng Q.F", totalLinks: 19, totalClicks: 388, totalCashback: 890_000 },
    { rank: 7, displayName: "Bùi T.G", totalLinks: 17, totalClicks: 310, totalCashback: 720_000 },
    { rank: 8, displayName: "Ngô T.H", totalLinks: 14, totalClicks: 275, totalCashback: 560_000 },
  ];

  const display: TopAffiliate[] = data.length >= 5
    ? data.slice(0, 8)
    : [
        ...(data.length > 0 ? data.map((d, i) => ({ ...d, rank: i + 1 })) : [
          { rank: 1, displayName: "Nguyễn V.A", totalLinks: 63, totalClicks: 1240, totalCashback: 3_780_000 }
        ]),
        ...MOCK_EXTRAS.filter((_, i) => (data.length > 0 ? i >= data.length - 1 : i >= 1)),
      ].slice(0, 8);

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-yellow-500 fill-yellow-400" />
        <h2 className="text-xl font-bold">Top Affiliates Tuần Này</h2>
        <Badge variant="outline" className="text-xs text-orange-600 border-orange-200 bg-orange-50">LIVE</Badge>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse bg-muted/50 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          {/* Top 3 podium */}
          <div className="grid grid-cols-3 gap-3 mb-2">
            {display.slice(0, 3).map((affiliate) => (
              <div
                key={affiliate.rank}
                className={`relative rounded-2xl p-4 text-center border ${
                  affiliate.rank === 1
                    ? "bg-gradient-to-b from-yellow-50 to-amber-50 border-yellow-200 shadow-sm"
                    : affiliate.rank === 2
                    ? "bg-gradient-to-b from-gray-50 to-slate-50 border-gray-200"
                    : "bg-gradient-to-b from-orange-50 to-amber-50/30 border-orange-100"
                }`}
              >
                <div className="text-2xl mb-1">{RANK_MEDALS[affiliate.rank - 1]}</div>
                <p className="font-bold text-sm text-gray-800">{affiliate.displayName}</p>
                <p className="text-xs text-green-700 font-semibold mt-1">
                  +{formatCurrency(affiliate.totalCashback)}
                </p>
                <div className="flex items-center justify-center gap-3 mt-2 text-[10px] text-gray-500">
                  <span className="flex items-center gap-0.5">
                    <Link2 className="h-3 w-3" />{affiliate.totalLinks} link
                  </span>
                  <span className="flex items-center gap-0.5">
                    <MousePointerClick className="h-3 w-3" />{affiliate.totalClicks}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Rank 4–8 list */}
          <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
            {display.slice(3).map((affiliate) => (
              <div key={affiliate.rank} className="flex items-center gap-4 px-4 py-3">
                <span className="w-6 text-center text-sm font-bold text-gray-400">#{affiliate.rank}</span>
                <div className="flex-1">
                  <p className="font-medium text-sm text-gray-800">{affiliate.displayName}</p>
                  <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                    <span>{affiliate.totalLinks} link</span>
                    <span>{affiliate.totalClicks} click</span>
                  </div>
                </div>
                <span className="text-sm font-bold text-green-600">+{formatCurrency(affiliate.totalCashback)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default function Home() {
  const { isAuthenticated, user } = useAuth();
  const isSeller = user?.role === "seller";

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | undefined>();

  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(h);
  }, [search]);

  const { data: categoriesData } = useListDealCategories();
  const { data: trendingDeals, isLoading: isTrendingLoading } = useListTrendingDeals({ limit: 4 });
  const { data: dealsData, isLoading: isDealsLoading } = useListDeals(
    { search: debouncedSearch || undefined, category: activeCategory, limit: 12 },
    { query: { keepPreviousData: true } }
  );

  return (
    <div className="space-y-10 pb-16">
      {/* Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-primary to-orange-400 text-primary-foreground p-8 md:p-12 shadow-lg">
        <div className="absolute top-0 right-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4">
          <ShoppingBag size={400} />
        </div>
        <div className="relative z-10 max-w-2xl">
          <Badge className="bg-white/20 hover:bg-white/30 text-white mb-4 border-none backdrop-blur-md">
            Hoàn tiền lên đến 25%
          </Badge>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
            Dán link — Nhận tiền.
            <br />
            <span className="text-white/80 text-3xl md:text-4xl font-bold">Shopee · Lazada · TikTok</span>
          </h1>
          <p className="text-lg text-primary-foreground/90 mb-8 max-w-xl">
            Dán link sản phẩm bất kỳ → nhận tiền hoàn tự động. Không cần kinh nghiệm, không cần vốn.
          </p>

          {/* CTA buttons */}
          {!isAuthenticated ? (
            <div className="flex items-center gap-3 flex-wrap">
              <Link href="/register">
                <Button size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold shadow-md gap-2 rounded-xl">
                  Bắt đầu kiếm tiền miễn phí
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 rounded-xl">
                  Đăng nhập
                </Button>
              </Link>
            </div>
          ) : isSeller ? (
            <Link href="/seller">
              <Button size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold gap-2 rounded-xl">
                <TrendingUp className="h-4 w-4" /> Xem dashboard
              </Button>
            </Link>
          ) : (
            <div className="flex items-center gap-3 flex-wrap">
              <Link href="/affiliate">
                <Button size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold gap-2 rounded-xl shadow-md">
                  <Link2 className="h-4 w-4" /> Tạo link ngay
                </Button>
              </Link>
              <Link href="/wallet">
                <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 gap-2 rounded-xl">
                  <Wallet className="h-4 w-4" /> Ví của tôi
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Quick stats strip */}
        <div className="relative z-10 mt-8 flex items-center gap-6 flex-wrap">
          {[
            { label: "Thành viên đang kiếm tiền", value: "12,847" },
            { label: "Đã chi trả hôm nay", value: "₫ 48,500,000" },
            { label: "Link được tạo hôm nay", value: "3,291" },
          ].map(stat => (
            <div key={stat.label} className="text-white/80 text-sm">
              <span className="font-bold text-white text-base">{stat.value}</span>
              {" · "}{stat.label}
            </div>
          ))}
        </div>
      </section>

      {/* How it works — 3 steps */}
      <section>
        <h2 className="text-xl font-bold mb-5 text-center">Cách hoạt động — Chỉ 3 bước</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { step: "1", icon: "📋", title: "Dán link sản phẩm", desc: "Shopee, Lazada hoặc TikTok Shop" },
            { step: "2", icon: "🔗", title: "Nhận link tracking", desc: "Chia sẻ cho bạn bè hoặc mua cho chính bạn" },
            { step: "3", icon: "💰", title: "Nhận tiền hoàn", desc: "Về ví SCM, rút MoMo / ngân hàng bất cứ lúc nào" },
          ].map(s => (
            <div key={s.step} className="bg-white rounded-2xl border border-gray-100 p-6 text-center shadow-sm">
              <div className="text-4xl mb-3">{s.icon}</div>
              <div className="w-7 h-7 rounded-full bg-orange-100 text-orange-600 font-black text-sm flex items-center justify-center mx-auto mb-2">
                {s.step}
              </div>
              <h3 className="font-bold text-gray-800 mb-1">{s.title}</h3>
              <p className="text-sm text-gray-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Top Affiliates Leaderboard */}
      <TopAffiliatesSection />

      {/* Search */}
      <section className="relative">
        <Search className="absolute left-3 top-3 text-muted-foreground h-5 w-5" />
        <Input
          placeholder="Tìm kiếm sản phẩm, thương hiệu..."
          className="pl-10 h-12 rounded-xl border-gray-200"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") setDebouncedSearch(search); }}
        />
      </section>

      {/* Categories */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Tag className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold">Danh mục</h2>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-3 scrollbar-hide snap-x">
          <Button
            variant={!activeCategory ? "default" : "outline"}
            className="rounded-full snap-start whitespace-nowrap"
            onClick={() => setActiveCategory(undefined)}
          >
            Tất cả
          </Button>
          {categoriesData?.map((cat) => (
            <Button
              key={cat.name}
              variant={activeCategory === cat.name ? "default" : "outline"}
              className="rounded-full snap-start whitespace-nowrap bg-background"
              onClick={() => setActiveCategory(cat.name)}
            >
              {cat.name} ({cat.dealCount})
            </Button>
          ))}
        </div>
      </section>

      {/* Trending Deals */}
      {!debouncedSearch && !activeCategory && (
        <section>
          <div className="flex items-center gap-2 mb-5">
            <Flame className="h-6 w-6 text-orange-500 fill-orange-500" />
            <h2 className="text-2xl font-bold">Deal Hot Hôm Nay</h2>
          </div>
          {isTrendingLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[...Array(4)].map((_, i) => (
                <Card key={i} className="h-[300px] animate-pulse bg-muted/50" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {trendingDeals?.map((deal) => (
                <DealCard key={deal.id} deal={deal} isHot />
              ))}
            </div>
          )}
        </section>
      )}

      {/* All Deals */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold">
            {debouncedSearch
              ? `Kết quả: "${debouncedSearch}"`
              : activeCategory
              ? `Deal ${activeCategory}`
              : "Tất cả Deal"}
          </h2>
          {dealsData && <span className="text-muted-foreground text-sm">{dealsData.total} sản phẩm</span>}
        </div>

        {isDealsLoading ? (
          <div className="flex justify-center py-12"><Loader size="lg" /></div>
        ) : dealsData?.deals.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed">
            <p className="text-muted-foreground">Không tìm thấy sản phẩm nào.</p>
            {(debouncedSearch || activeCategory) && (
              <Button variant="link" onClick={() => { setSearch(""); setDebouncedSearch(""); setActiveCategory(undefined); }}>
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {dealsData?.deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        )}
      </section>

      {/* Bottom CTA for non-auth users */}
      {!isAuthenticated && (
        <section className="bg-gradient-to-r from-orange-500 to-amber-400 rounded-2xl p-8 text-white text-center shadow-lg">
          <h2 className="text-2xl font-extrabold mb-2">Sẵn sàng kiếm tiền từ link?</h2>
          <p className="text-white/80 mb-6">Tham gia cùng hơn 12.000 thành viên đang kiếm tiền mỗi ngày</p>
          <Link href="/register">
            <Button size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold shadow-md rounded-xl gap-2">
              Đăng ký miễn phí <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </section>
      )}

      {/* Live Activity Ticker */}
      <ActivityTicker />
    </div>
  );
}

function DealCard({ deal, isHot }: { deal: any; isHot?: boolean }) {
  return (
    <Link href={`/deals/${deal.id}`}>
      <Card className="group cursor-pointer overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 h-full flex flex-col border-border/50">
        <div className="relative aspect-[4/3] bg-white overflow-hidden">
          <img
            src={deal.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(deal.title)}&background=random`}
            alt={deal.title}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {isHot && (
              <Badge className="bg-red-500 hover:bg-red-600 text-white font-bold border-none shadow-sm gap-1">
                <Flame className="w-3 h-3 fill-current" /> HOT
              </Badge>
            )}
          </div>
          <div className="absolute top-2 right-2">
            <div className="bg-primary text-primary-foreground font-black px-3 py-1.5 rounded-full text-sm shadow-md">
              Hoàn {formatPercent(deal.cashbackPercent)}
            </div>
          </div>
        </div>

        <CardContent className="p-4 flex-1 flex flex-col bg-card">
          <div className="text-xs text-muted-foreground mb-1 flex items-center justify-between">
            <span className="truncate">{deal.shopName}</span>
            {deal.rating && (
              <span className="flex items-center text-yellow-500 gap-0.5 shrink-0">
                <Star className="w-3 h-3 fill-current" /> {deal.rating}
              </span>
            )}
          </div>
          <h3 className="font-semibold text-foreground line-clamp-2 mb-2 group-hover:text-primary transition-colors">
            {deal.title}
          </h3>

          <div className="mt-auto">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-primary">
                {formatCurrency(deal.discountedPrice || deal.originalPrice)}
              </span>
              {deal.discountedPrice && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatCurrency(deal.originalPrice)}
                </span>
              )}
            </div>
            {deal.cashbackAmount && (
              <div className="mt-2 bg-green-50 text-green-700 text-xs font-semibold px-2 py-1 rounded border border-green-200 inline-block">
                Nhận lại {formatCurrency(deal.cashbackAmount)}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
