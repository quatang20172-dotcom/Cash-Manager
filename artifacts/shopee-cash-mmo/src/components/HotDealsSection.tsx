import { useState } from "react";
import { Link } from "wouter";
import { useListTrendingDeals, type Deal } from "@workspace/api-client-react";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Flame, ShoppingBag, Sparkles } from "lucide-react";
import { formatCurrency, formatPercent } from "@/lib/format";

function HotDealCard({ deal, position }: { deal: Deal; position: number }) {
  const [failedImage, setFailedImage] = useState<string | undefined>();
  const price = deal.discountedPrice ?? deal.originalPrice;
  const cashback = deal.cashbackAmount ?? Math.round(price * deal.cashbackPercent / 100);
  const discount = deal.originalPrice > price && deal.originalPrice > 0
    ? Math.round((1 - price / deal.originalPrice) * 100)
    : 0;

  return (
    <Link href={`/deals/${deal.id}`} className="group flex h-full min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#fffdf9] text-[#30261f] transition duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300">
      <div className="relative flex w-[30%] min-w-20 shrink-0 items-center justify-center overflow-hidden bg-[#f1eae0] sm:w-[34%]">
        {deal.imageUrl && failedImage !== deal.imageUrl ? (
          <img src={deal.imageUrl} alt={deal.title} loading="lazy" onError={() => setFailedImage(deal.imageUrl)} className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
        ) : (
          <div className="flex flex-col items-center gap-2 p-2 text-center text-[#9a8772]"><ShoppingBag className="size-8" /><span className="text-[9px]">Ảnh đang cập nhật</span></div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-[#35271e]/90 px-2 py-1 text-[9px] font-bold tracking-wide text-[#ffe4b3]">HOT {String(position).padStart(2, "0")}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wide">
          <span className="text-[#9a7151]">{deal.category}</span>
          {discount > 0 && <span className="rounded bg-[#ffead5] px-1.5 py-0.5 text-[#b74c1e]">Giảm {discount}%</span>}
        </div>
        <h3 className="line-clamp-2 text-sm font-bold leading-snug transition-colors group-hover:text-orange-600 sm:text-base">{deal.title}</h3>
        <p className="mt-1 truncate text-[10px] text-[#968778]">{deal.shopName}</p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-base font-bold sm:text-lg">{formatCurrency(price)}</span>
          {discount > 0 && <span className="text-[10px] text-[#a1968a] line-through">{formatCurrency(deal.originalPrice)}</span>}
        </div>
        <div className="mt-auto pt-3">
          <div className="rounded-xl border border-[#f3d8b9] bg-[#fff2df] px-2.5 py-2">
            <p className="flex flex-wrap items-center justify-between gap-x-1 text-[9px] font-medium text-[#a06b31]"><span>Tiền hoàn dự kiến</span><span>{formatPercent(deal.cashbackPercent)}</span></p>
            <p className="mt-0.5 text-lg font-extrabold tracking-tight text-[#b84f21]">{formatCurrency(cashback)}</p>
          </div>
          <span className="mt-2 flex min-h-8 items-center justify-between gap-2 text-[11px] font-bold text-[#ae512c]">Xem deal này <ArrowUpRight className="size-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
        </div>
      </div>
    </Link>
  );
}

export function HotDealsSection() {
  const [page, setPage] = useState(0);
  const { data: deals, isLoading, isError, refetch } = useListTrendingDeals({ limit: 30 });
  const pageSize = 3;
  const total = deals?.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * pageSize;
  const visibleDeals = deals?.slice(start, start + pageSize) ?? [];

  return (
    <section id="hot-deals" aria-labelledby="hot-deals-title" data-testid="hot-deals-section" className="relative isolate scroll-mt-24 overflow-hidden rounded-[24px] bg-[#30231c] p-4 text-white sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-40 -z-10 size-96 rounded-full bg-[#b65425]/20 blur-3xl" />
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#eab983]"><Sparkles className="size-3" /> ShopCash tuyển chọn</p>
          <h2 id="hot-deals-title" className="flex items-center gap-2 text-[25px] font-bold tracking-tight sm:text-[30px]"><Flame className="size-7 shrink-0 fill-[#ff9d4c] text-[#ff9d4c]" /> Deal hot hôm nay</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#c5ac98]">Deal nổi bật, xếp theo lượt đặt hàng. Xem rõ giá mua và tiền hoàn trước khi chọn.</p>
        </div>
        <div className="flex w-full shrink-0 items-center justify-between gap-3 sm:w-auto">
          <a href="#all-deals" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[#765744] px-4 text-xs font-semibold text-[#f3d9bd] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300">Tất cả deal <ArrowRight className="size-3.5" /></a>
          {!isLoading && !isError && total > 0 && (
            <div className="flex items-center gap-2" aria-label="Chuyển nhóm deal hot">
              <button
                type="button"
                aria-label="Xem 3 deal trước"
                aria-controls="hot-deals-list"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
                className="flex size-11 items-center justify-center rounded-full border border-[#765744] text-[#f3d9bd] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
              ><ChevronLeft className="size-5" /></button>
              <button
                type="button"
                aria-label="Xem 3 deal tiếp theo"
                aria-controls="hot-deals-list"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(currentPage + 1)}
                className="flex size-11 items-center justify-center rounded-full bg-[#f5ba6b] text-[#30231c] transition-colors hover:bg-[#ffcb88] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-30"
              ><ChevronRight className="size-5" /></button>
            </div>
          )}
        </div>
      </div>
      {isLoading ? (
        <div aria-label="Đang tải deal hot" className="grid gap-4 lg:grid-cols-3">{[0, 1, 2].map(i => <div key={i} className="h-64 animate-pulse rounded-2xl bg-white/10" />)}</div>
      ) : isError ? (
        <div className="rounded-2xl border border-white/10 p-6 text-sm text-[#f3d9bd]"><p>Chưa tải được deal nổi bật.</p><button onClick={() => void refetch()} className="mt-3 min-h-10 font-semibold underline">Thử lại</button></div>
      ) : !deals?.length ? (
        <p className="rounded-2xl border border-white/10 p-6 text-sm leading-relaxed text-[#c5ac98]">Chưa có deal nổi bật. Khám phá thêm trong danh sách tất cả deal bên dưới.</p>
      ) : (
        <>
          <div id="hot-deals-list" role="list" aria-label="Danh sách deal hot" className="grid gap-4 lg:grid-cols-3">
            {visibleDeals.map((deal, index) => (
              <div key={deal.id} role="listitem" className="min-w-0">
                <HotDealCard deal={deal} position={start + index + 1} />
              </div>
            ))}
          </div>
          <p role="status" aria-live="polite" aria-atomic="true" className="mt-4 text-xs tabular-nums text-[#eab983]">
            Đang xem {start + 1}–{Math.min(start + pageSize, total)} / {total} deal · Nhóm {currentPage + 1}/{pageCount}
          </p>
        </>
      )}
      <p className="mt-4 text-[10px] leading-relaxed text-[#b59b85]">Tiền hoàn là ước tính, phụ thuộc điều kiện áp dụng và đơn hàng được xác nhận.</p>
    </section>
  );
}
