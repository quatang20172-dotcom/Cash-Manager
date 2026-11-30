import { useState } from "react";
import { ArrowDownLeft, ArrowRight, Check, ChevronRight, CookingPot, Headphones, Link2, MousePointerClick, ShieldCheck, Sparkles, Trophy, WandSparkles } from "lucide-react";
import "./_group.css";

// Snapshot of existing API data; no invented ranks, purchases or urgency.
const affiliates = [
  { rank: 1, displayName: "Nguyễn V. A***", totalLinks: 4, totalClicks: 2, totalCashback: 22800, initials: "NA" },
  { rank: 2, displayName: "L***", totalLinks: 7, totalClicks: 1, totalCashback: 110600, initials: "L" },
  { rank: 3, displayName: "Thành v***", totalLinks: 3, totalClicks: 0, totalCashback: 0, initials: "TV" },
  { rank: 4, displayName: "Test S***", totalLinks: 1, totalClicks: 0, totalCashback: 0, initials: "TS" },
];
const products = [
  { category: "Tai nghe", title: "Soundcore P20i", description: "Tai nghe Bluetooth không dây", shop: "Anker Official Store", platform: "Shopee", price: 549000, percent: 15, icon: Headphones },
  { category: "Làm đẹp", title: "3CE Velvet Lip Tint", description: "Son kem lì, mịn môi", shop: "3CE Official", platform: "Shopee", price: 285000, percent: 12, icon: WandSparkles },
  { category: "Nhà cửa", title: "Lock&Lock 5.5L", description: "Nồi chiên không dầu", shop: "Lock&Lock VN", platform: "Lazada", price: 1490000, percent: 8, icon: CookingPot },
];
const money = (value: number) => new Intl.NumberFormat("vi-VN").format(value) + "đ";

export function CashbackSpotlight() {
  const [active, setActive] = useState(0);
  const product = products[active];
  const ProductIcon = product.icon;
  const estimated = Math.round(product.price * product.percent / 100);

  return (
    <div className="home-cashback-preview bg-[#faf9f6] p-4 sm:p-7 text-[#292b29]">
      <div className="mb-5 flex items-center gap-2 text-[11px] font-medium text-[#71766e]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#e85c31]" />
        SHOPCASH <span className="text-[#b2b5ad]">/</span> Cùng mua sắm thông minh hơn
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-[0.85fr_1.45fr]">
        <section aria-label="Top Affiliates Tuần Này" className="min-w-0 rounded-[22px] border border-[#e9e7e1] bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-2">
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#98825b]">
                <Trophy className="size-3.5" /> Cộng đồng ShopCash
              </div>
              <h2 className="text-[20px] font-bold leading-tight tracking-[-0.6px]">Top Affiliates <span className="block text-[#8a8f85]">Tuần Này</span></h2>
            </div>
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#fff5df] text-[#b88723]">
              <Trophy className="size-5" />
            </div>
          </div>
          <div className="space-y-1">
            {affiliates.slice(0, 5).map((affiliate) => (
              <div key={affiliate.rank} className={`flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-3 ${affiliate.rank === 1 ? "bg-[#fff8eb]" : ""}`}>
                <span className={`w-3 shrink-0 text-center text-xs font-semibold ${affiliate.rank === 1 ? "text-[#b88723]" : "text-[#a0a49c]"}`}>{affiliate.rank}</span>
                <div className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${affiliate.rank === 1 ? "bg-[#f7dfaa] text-[#805b13]" : "bg-[#f1f2ed] text-[#747d68]"}`}>{affiliate.initials}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold">{affiliate.displayName}</p>
                  <p className="mt-1 flex items-center gap-2 text-[9px] text-[#8a8f85]">
                    <span className="inline-flex items-center gap-0.5"><Link2 className="size-2.5" />{affiliate.totalLinks} link</span>
                    <span className="inline-flex items-center gap-0.5"><MousePointerClick className="size-2.5" />{affiliate.totalClicks} lượt bấm</span>
                  </p>
                </div>
                <span className="shrink-0 text-[12px] font-bold tabular-nums text-[#387c52]">{affiliate.totalCashback > 0 ? "+" : ""}{money(affiliate.totalCashback)}</span>
              </div>
            ))}
          </div>
          <a href="/affiliate" target="_blank" rel="noreferrer" className="mt-5 flex min-h-11 items-center justify-between gap-2 border-t border-[#efeee9] pt-4 text-[12px] font-semibold text-[#d75b31] transition-colors hover:text-[#aa3b1b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e85c31]">
            Bắt đầu với link đầu tiên <ChevronRight className="size-4 shrink-0" />
          </a>
        </section>

        <section className="relative min-w-0 overflow-hidden rounded-[22px] bg-[#173e33] p-5 text-white sm:p-7" aria-labelledby="cashback-spotlight-title">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full border-[45px] border-white/[0.035]" />
          <div className="relative">
            <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.17em] text-[#badeb2]"><Sparkles className="size-3.5" /> Mua sắm có hoàn tiền</p>
            <h2 id="cashback-spotlight-title" className="max-w-sm text-[27px] font-semibold leading-[1.2] tracking-[-0.8px] sm:text-[32px]">Mua món này,<br />được hoàn <span className="text-[#d4edac]">bao nhiêu?</span></h2>
            <p className="mt-3 max-w-md text-[12px] leading-relaxed text-[#c0d0c7]">Xem tiền hoàn dự kiến trước khi mua.<br className="sm:hidden" /> Cùng một món đồ, thêm một khoản tiết kiệm.</p>

            <div role="group" aria-label="Chọn sản phẩm xem tiền hoàn" className="my-5 flex flex-wrap gap-2">
              {products.map((item, index) => (
                <button key={item.category} onClick={() => setActive(index)} aria-pressed={active === index} className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d4edac] ${active === index ? "border-[#d4edac] bg-[#d4edac] text-[#173e33]" : "border-white/20 text-[#c5d4cc] hover:bg-white/10"}`}>
                  {active === index && <Check className="size-3" />}{item.category}
                </button>
              ))}
            </div>

            <div aria-live="polite" aria-atomic="true" className="rounded-2xl border border-white/10 bg-white p-4 text-[#243b31]">
              <div className="flex min-w-0 items-center gap-3 border-b border-[#edf0e9] pb-4">
                <div aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#f2f3ed] text-[#52705e]"><ProductIcon className="size-8" strokeWidth={1.5} /></div>
                <div className="min-w-0 flex-1">
                  <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-[#d65b32]">{product.platform} · {product.shop}</p>
                  <h3 className="break-words text-sm font-bold">{product.title}</h3>
                  <p className="mt-0.5 text-[10px] text-[#8a9285]">{product.description}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-3 pt-3">
                <div>
                  <p className="text-[10px] text-[#858e80]">Giá sản phẩm</p>
                  <p className="mt-1 text-sm font-semibold">{money(product.price)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-medium text-[#52705e]">Hoàn dự kiến {product.percent}%</p>
                  <p className="mt-0.5 flex items-center justify-end gap-1 text-[28px] font-bold tracking-[-1px] text-[#367b4b]"><ArrowDownLeft className="size-5" />{money(estimated)}</p>
                </div>
              </div>
            </div>

            <a href="/products" target="_blank" rel="noreferrer" className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f5ba6b] px-3 py-3 text-center text-[12px] font-bold text-[#313b23] shadow-sm transition-colors hover:bg-[#ffcb88] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d4edac]">
              <span>Khám phá sản phẩm hoàn tiền</span><ArrowRight className="size-4 shrink-0" />
            </a>
            <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[9px] leading-relaxed text-[#b6c9bd]"><ShieldCheck className="mt-0.5 size-3 shrink-0" />Tiền hoàn thực tế phụ thuộc đơn hàng và điều kiện áp dụng.</p>
          </div>
        </section>
      </div>
      <p className="mt-4 text-[10px] leading-relaxed text-[#92958b]">Bản xem trước · Sản phẩm và số liệu lấy từ danh mục hiện tại. Khoản hoàn chỉ là ước tính.</p>
    </div>
  );
}
