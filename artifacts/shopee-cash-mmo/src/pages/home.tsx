import { useState } from "react";
import { Link } from "wouter";
import { 
  useListDeals, 
  useListTrendingDeals, 
  useListDealCategories,
  getListDealsQueryKey
} from "@workspace/api-client-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import { Search, Flame, Tag, ShoppingBag, Star } from "lucide-react";

export default function Home() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | undefined>();
  
  // Custom simple debounce
  useState(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500);
    return () => clearTimeout(handler);
  });

  const { data: categoriesData } = useListDealCategories();
  const { data: trendingDeals, isLoading: isTrendingLoading } = useListTrendingDeals({ limit: 4 });
  
  const { data: dealsData, isLoading: isDealsLoading } = useListDeals(
    { 
      search: debouncedSearch || undefined, 
      category: activeCategory,
      limit: 12 
    },
    { query: { keepPreviousData: true } }
  );

  return (
    <div className="space-y-10 pb-10">
      {/* Hero Banner Section */}
      <section className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-primary to-orange-400 text-primary-foreground p-8 md:p-12 shadow-lg">
        <div className="absolute top-0 right-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4">
          <ShoppingBag size={400} />
        </div>
        <div className="relative z-10 max-w-2xl">
          <Badge className="bg-white/20 hover:bg-white/30 text-white mb-4 border-none backdrop-blur-md">
            Hoàn tiền lên đến 80%
          </Badge>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
            Mua sắm Shopee, <br />
            Nhận tiền mặt về ví
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/90 mb-8 max-w-xl">
            Tìm kiếm hàng ngàn deal hot với mức hoàn tiền siêu khủng. Rút tiền về ngân hàng ngay khi đơn hàng hoàn thành.
          </p>
          <div className="relative flex items-center max-w-md">
            <Search className="absolute left-3 text-muted-foreground h-5 w-5" />
            <Input 
              placeholder="Tìm kiếm sản phẩm, thương hiệu..." 
              className="pl-10 h-12 bg-white text-foreground rounded-full border-none shadow-md"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setDebouncedSearch(search);
              }}
            />
            <Button 
              className="absolute right-1 rounded-full h-10 px-6 font-semibold"
              onClick={() => setDebouncedSearch(search)}
            >
              Tìm
            </Button>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section>
        <div className="flex items-center gap-2 mb-6">
          <Tag className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold">Danh mục</h2>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide snap-x">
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
          <div className="flex items-center gap-2 mb-6">
            <Flame className="h-6 w-6 text-orange-500 fill-orange-500" />
            <h2 className="text-2xl font-bold">Deal Hot Hôm Nay</h2>
          </div>
          
          {isTrendingLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <Card key={i} className="h-[300px] animate-pulse bg-muted/50" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {trendingDeals?.map((deal) => (
                <DealCard key={deal.id} deal={deal} isHot />
              ))}
            </div>
          )}
        </section>
      )}

      {/* All Deals */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">
            {debouncedSearch 
              ? `Kết quả tìm kiếm cho "${debouncedSearch}"` 
              : activeCategory 
                ? `Deal ${activeCategory}`
                : "Tất cả Deal"}
          </h2>
          {dealsData && <span className="text-muted-foreground">{dealsData.total} sản phẩm</span>}
        </div>

        {isDealsLoading ? (
          <div className="flex justify-center py-12"><Loader size="lg" /></div>
        ) : dealsData?.deals.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed">
            <p className="text-muted-foreground">Không tìm thấy sản phẩm nào.</p>
            {(debouncedSearch || activeCategory) && (
              <Button 
                variant="link" 
                onClick={() => { setSearch(""); setDebouncedSearch(""); setActiveCategory(undefined); }}
              >
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {dealsData?.deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function DealCard({ deal, isHot }: { deal: any, isHot?: boolean }) {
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
            <div className="bg-primary text-primary-foreground font-black px-3 py-1.5 rounded-full text-sm shadow-md animate-pulse-slow">
              Hoàn {formatPercent(deal.cashbackPercent)}
            </div>
          </div>
        </div>
        
        <CardContent className="p-4 flex-1 flex flex-col bg-card">
          <div className="text-xs text-muted-foreground mb-1 flex items-center justify-between">
            <span className="truncate">{deal.shopName}</span>
            {deal.rating && (
              <span className="flex items-center text-yellow-500 gap-0.5">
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
