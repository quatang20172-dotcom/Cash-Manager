import { useState, useEffect } from "react";
import { Link } from "wouter";
import {
  useListDeals,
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
import { HomeCashbackSection } from "@/components/HomeCashbackSection";
import { HotDealsSection } from "@/components/HotDealsSection";
import {
  Search,
  Tag,
  ShoppingBag,
  Star,
  Link2,
  TrendingUp,
  Wallet,
  ArrowRight,
} from "lucide-react";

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
              <Link href="/affiliate">
                <Button size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold shadow-md gap-2 rounded-xl">
                  Mở link hoàn tiền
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
      <HomeCashbackSection />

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
        <HotDealsSection />
      )}

      {/* All Deals */}
      <section id="all-deals" className="scroll-mt-24">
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

function DealCard({ deal }: { deal: any }) {
  return (
    <Link href={`/deals/${deal.id}`}>
      <Card className="group cursor-pointer overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 h-full flex flex-col border-border/50">
        <div className="relative aspect-[4/3] bg-white overflow-hidden">
          <img
            src={deal.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(deal.title)}&background=random`}
            alt={deal.title}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          />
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
