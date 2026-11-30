import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  ArrowDownLeft, ArrowRight, Check, ChevronRight, Link2,
  MousePointerClick, ShieldCheck, ShoppingBag, Sparkles, Trophy,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface Affiliate {
  rank: number;
  displayName: string;
  totalLinks: number;
  totalClicks: number;
  totalCashback: number;
}

interface Product {
  id: number;
  title: string;
  category: string | null;
  shopName: string | null;
  platform: string;
  price: string | null;
  cashbackPercent: string;
  isFeatured: boolean;
}

async function getList<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error("Không thể tải dữ liệu. Vui lòng thử lại.");
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Dữ liệu trả về không hợp lệ.");
  return data as T[];
}

export function HomeCashbackSection() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const affiliates = useQuery({
    queryKey: ["home", "top-affiliates"],
    queryFn: ({ signal }) => getList<Affiliate>("/api/stats/top-affiliates", signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const catalog = useQuery({
    queryKey: ["home", "cashback-spotlight"],
    queryFn: ({ signal }) => getList<Product>("/api/products", signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const ranked = (affiliates.data ?? []).slice(0, 5);
  const eligible = (catalog.data ?? []).filter(p =>
    Number(p.price) > 0 && Number.isFinite(Number(p.price)) &&
    Number(p.cashbackPercent) >= 0 && Number(p.cashbackPercent) <= 100,
  );
  const featured = eligible.filter(p => p.isFeatured);
  const products = (featured.length ? featured : eligible).slice(0, 3);
  const product = products.find(p => p.id === selectedId) ?? products[0];
  const estimate = product ? Math.round(Number(product.price) * Number(product.cashbackPercent) / 100) : 0;

  return (
    <section
      aria-label="Cộng đồng và sản phẩm hoàn tiền"
      data-testid="home-cashback-section"
      className="grid min-w-0 items-stretch gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)]"
    >
      <div className="flex min-w-0 flex-col rounded-[22px] border border-[#e9e7e1] bg-white p-4 sm:p-5" data-testid="compact-affiliates">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#98825b]">
              <Trophy className="size-3.5" /> Cộng đồng ShopCash
            </p>
            <h2 className="text-lg font-bold tracking-tight text-[#292b29]">Top 5 Affiliates</h2>
            <p className="mt-1 text-[11px] text-gray-500">Theo lượt bấm · Tiền hoàn dự kiến</p>
          </div>
          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#fff5df] text-[#b88723]">
            <Trophy className="size-5" />
          </div>
        </div>
        {affiliates.isPending ? (
          <div aria-label="Đang tải xếp hạng" className="space-y-2">
            {[0, 1, 2, 3, 4].map(i => <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-100" />)}
          </div>
        ) : affiliates.isError ? (
          <div className="py-5 text-sm text-gray-500">
            <p>Chưa tải được bảng xếp hạng.</p>
            <button onClick={() => void affiliates.refetch()} className="mt-2 min-h-10 font-semibold text-orange-600 underline">Thử lại</button>
          </div>
        ) : (
          <ol className="flex flex-1 flex-col justify-evenly gap-0.5">
            {ranked.map((affiliate) => (
              <li key={affiliate.rank} className={`flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 ${affiliate.rank === 1 ? "bg-[#fff8eb]" : ""}`}>
                <span className={`w-3 shrink-0 text-center text-xs font-semibold ${affiliate.rank === 1 ? "text-[#b88723]" : "text-gray-400"}`}>{affiliate.rank}</span>
                <div aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${affiliate.rank === 1 ? "bg-[#f7dfaa] text-[#805b13]" : "bg-[#f1f2ed] text-[#747d68]"}`}>
                  {affiliate.displayName.replace(/\*/g, "").trim().charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-gray-800">{affiliate.displayName}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-gray-500">
                    <span className="inline-flex items-center gap-0.5"><Link2 className="size-2.5" />{affiliate.totalLinks} link</span>
                    <span className="inline-flex items-center gap-0.5"><MousePointerClick className="size-2.5" />{affiliate.totalClicks} lượt bấm</span>
                  </p>
                </div>
                <span className="shrink-0 text-xs font-bold tabular-nums text-[#387c52]">{formatCurrency(affiliate.totalCashback)}</span>
              </li>
            ))}
            {Array.from({ length: 5 - ranked.length }, (_, index) => (
              <li key={`open-${index}`} className="flex min-h-14 min-w-0 items-center gap-2 rounded-xl border border-dashed border-[#e9e7e1] px-2 py-2.5">
                <span className="w-3 shrink-0 text-center text-xs font-semibold text-gray-400">{ranked.length + index + 1}</span>
                <div aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f1f2ed] text-[#747d68]"><Trophy className="size-3.5" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-gray-600">Vị trí đang chờ bạn</p>
                  <p className="mt-0.5 text-[10px] text-gray-400">Chưa có thành viên xếp hạng</p>
                </div>
              </li>
            ))}
          </ol>
        )}
        <Link href="/affiliate" className="mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-[#efeee9] pt-3 text-xs font-semibold text-[#d75b31] hover:text-[#aa3b1b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600">
          Bắt đầu với link đầu tiên <ChevronRight className="size-4 shrink-0" />
        </Link>
      </div>

      <div className="relative min-w-0 overflow-hidden rounded-[22px] bg-[#173e33] p-5 text-white sm:p-6" data-testid="cashback-spotlight">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full border-[45px] border-white/[0.035]" />
        <div className="relative">
          <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.17em] text-[#badeb2]"><Sparkles className="size-3.5" /> Mua sắm có hoàn tiền</p>
          <h2 className="text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">Mua món này,<br />được hoàn <span className="text-[#d4edac]">bao nhiêu?</span></h2>
          <p className="mt-2 text-xs leading-relaxed text-[#c0d0c7]">Xem tiền hoàn dự kiến trước khi mua, chọn món phù hợp với bạn.</p>
          {catalog.isPending ? (
            <div aria-label="Đang tải sản phẩm" className="my-4 h-44 animate-pulse rounded-2xl bg-white/10" />
          ) : catalog.isError ? (
            <div className="my-4 rounded-2xl bg-white/10 p-4 text-sm">
              <p>Chưa tải được sản phẩm nổi bật.</p>
              <button onClick={() => void catalog.refetch()} className="mt-2 min-h-10 font-semibold underline">Thử lại</button>
            </div>
          ) : product ? (
            <>
              <div role="group" aria-label="Chọn sản phẩm xem tiền hoàn" className="my-4 flex flex-wrap gap-2">
                {products.map(item => (
                  <button key={item.id} onClick={() => setSelectedId(item.id)} aria-pressed={product.id === item.id} title={item.title} className={`inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d4edac] ${product.id === item.id ? "border-[#d4edac] bg-[#d4edac] text-[#173e33]" : "border-white/20 text-[#c5d4cc] hover:bg-white/10"}`}>
                    {product.id === item.id && <Check className="size-3 shrink-0" />}<span className="truncate">{item.category || item.title}</span>
                  </button>
                ))}
              </div>
              <div aria-live="polite" aria-atomic="true" className="rounded-2xl bg-white p-4 text-[#243b31]">
                <div className="flex min-w-0 items-center gap-3 border-b border-[#edf0e9] pb-3">
                  <div aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#f2f3ed] text-[#52705e]"><ShoppingBag className="size-7" strokeWidth={1.5} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="mb-1 break-words text-[9px] font-semibold uppercase tracking-wide text-[#d65b32]">{product.platform}{product.shopName ? ` · ${product.shopName}` : ""}</p>
                    <h3 className="break-words text-sm font-bold">{product.title}</h3>
                  </div>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3 pt-3">
                  <div>
                    <p className="text-[10px] text-gray-500">Giá sản phẩm</p>
                    <p className="mt-1 text-sm font-semibold">{formatCurrency(Number(product.price))}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-medium text-[#52705e]">Hoàn dự kiến {Number(product.cashbackPercent)}%</p>
                    <p className="mt-0.5 flex items-center justify-end gap-1 text-[27px] font-bold tracking-tight text-[#367b4b]"><ArrowDownLeft className="size-5 shrink-0" />{formatCurrency(estimate)}</p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="my-4 rounded-xl bg-white/10 p-4 text-sm leading-relaxed text-[#c0d0c7]">Danh mục đang được cập nhật. Bạn vẫn có thể dán link sản phẩm để xem mức hoàn dự kiến.</p>
          )}
          <Link href={product ? "/products" : "/affiliate"} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f5ba6b] px-3 py-3 text-center text-xs font-bold text-[#313b23] transition-colors hover:bg-[#ffcb88] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d4edac]">
            <span>{product ? "Khám phá sản phẩm hoàn tiền" : "Dán link để xem tiền hoàn"}</span><ArrowRight className="size-4 shrink-0" />
          </Link>
          <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[10px] leading-relaxed text-[#b6c9bd]"><ShieldCheck className="mt-0.5 size-3 shrink-0" />Tiền hoàn thực tế phụ thuộc đơn hàng và điều kiện áp dụng.</p>
        </div>
      </div>
    </section>
  );
}
