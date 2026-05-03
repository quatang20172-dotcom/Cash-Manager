import { useState, useMemo } from "react";
import {
  DollarSign, TrendingUp, BarChart2, Zap, Tag, Info,
  ChevronDown, ChevronUp, Check, AlertTriangle, Lightbulb,
  ArrowRight, RotateCcw, Copy, CheckCircle2, Package, Truck,
  Megaphone, Wrench, Percent, PieChart, Scale, ShoppingBag
} from "lucide-react";

// ── PLATFORM FEES ─────────────────────────────────────────────────────────────
const PLATFORMS: Record<string, { label: string; commission: number; payment: number; color: string; bg: string }> = {
  shopee:  { label: "Shopee",     commission: 3.0, payment: 2.0, color: "text-orange-600", bg: "bg-orange-500" },
  lazada:  { label: "Lazada",     commission: 4.0, payment: 2.0, color: "text-blue-700",   bg: "bg-blue-600" },
  tiktok:  { label: "TikTok Shop",commission: 2.0, payment: 2.0, color: "text-gray-800",   bg: "bg-gray-900" },
  other:   { label: "Khác",       commission: 0,   payment: 0,   color: "text-gray-600",   bg: "bg-gray-400" },
};

// ── HELPERS ───────────────────────────────────────────────────────────────────
const fmt = (n: number) => Math.round(n).toLocaleString("vi-VN") + "đ";
const fmtN = (n: number) => Math.round(n).toLocaleString("vi-VN");
const n = (s: string) => parseFloat(s) || 0;

function useClipboard() {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return { copied, copy };
}

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const { copied, copy } = useClipboard();
  return (
    <button onClick={() => copy(text)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-semibold transition-colors">
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? "Đã copy!" : label}
    </button>
  );
}

function InputRow({ label, value, onChange, placeholder, prefix = "", suffix = "", hint }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; prefix?: string; suffix?: string; hint?: string;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
        {label}
        {hint && <span className="text-gray-400 font-normal">({hint})</span>}
      </label>
      <div className="relative">
        {prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">{prefix}</span>}
        <input
          type="number" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className={`w-full border border-gray-200 rounded-xl py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 ${prefix ? "pl-7 pr-3" : suffix ? "pl-3 pr-7" : "px-3"}`}
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">{suffix}</span>}
      </div>
    </div>
  );
}

function ResultCard({ label, value, sub, color = "orange", large = false }: {
  label: string; value: string; sub?: string; color?: string; large?: boolean;
}) {
  const colors: Record<string, string> = {
    orange: "bg-orange-50 border-orange-100 text-orange-700",
    green:  "bg-green-50  border-green-100  text-green-700",
    blue:   "bg-blue-50   border-blue-100   text-blue-700",
    red:    "bg-red-50    border-red-100    text-red-700",
    gray:   "bg-gray-50   border-gray-200   text-gray-700",
    purple: "bg-purple-50 border-purple-100 text-purple-700",
  };
  return (
    <div className={`rounded-xl border p-4 text-center ${colors[color]}`}>
      <p className="text-[10px] font-black uppercase tracking-wide mb-1 opacity-70">{label}</p>
      <p className={`font-black ${large ? "text-2xl" : "text-xl"}`}>{value}</p>
      {sub && <p className="text-[10px] opacity-60 mt-0.5">{sub}</p>}
    </div>
  );
}

// ── TAB 1: TÍNH GIÁ BÁN CHI TIẾT ────────────────────────────────────────────
function DetailedPricingTool() {
  const [platform, setPlatform] = useState("shopee");
  const [importPrice, setImportPrice]  = useState("");
  const [packaging,   setPackaging]    = useState("");
  const [shipping,    setShipping]     = useState("");
  const [adCost,      setAdCost]       = useState("");
  const [otherCost,   setOtherCost]    = useState("");
  const [desiredMargin, setDesiredMargin] = useState("20");
  const [showBreakdown, setShowBreakdown] = useState(false);

  const plat = PLATFORMS[platform];
  const feeRate = (plat.commission + plat.payment) / 100;

  const importN   = n(importPrice);
  const packN     = n(packaging);
  const shipN     = n(shipping);
  const adN       = n(adCost);
  const otherN    = n(otherCost);
  const marginN   = n(desiredMargin);

  const totalVariableCost = importN + packN + shipN + otherN;
  const totalCostWithAd   = totalVariableCost + adN;

  // Minimum price: covers all costs + platform fee, zero margin
  const minPrice = totalCostWithAd > 0
    ? totalCostWithAd / (1 - feeRate)
    : 0;

  // Suggested price: achieves desired margin
  const suggestedPrice = totalCostWithAd > 0 && marginN < 100
    ? totalCostWithAd / (1 - feeRate - marginN / 100)
    : 0;

  // Psychological price (round to .000 - 1)
  const psychoPrice = suggestedPrice > 0
    ? Math.ceil(suggestedPrice / 1000) * 1000 - 1000
    : 0;

  // Original/crossed price (for display): suggestedPrice + 20-30%
  const crossedPrice = suggestedPrice > 0
    ? Math.ceil(suggestedPrice * 1.25 / 10000) * 10000
    : 0;

  // Actual numbers at suggested price
  const platFeeAmt  = suggestedPrice * feeRate;
  const netProfit   = suggestedPrice - totalCostWithAd - platFeeAmt;
  const actualMargin = suggestedPrice > 0 ? (netProfit / suggestedPrice) * 100 : 0;

  const ready = importN > 0;

  const reset = () => {
    setImportPrice(""); setPackaging(""); setShipping("");
    setAdCost(""); setOtherCost(""); setDesiredMargin("20");
  };

  return (
    <div className="space-y-6">
      {/* Platform */}
      <div>
        <label className="text-xs font-semibold text-gray-600 mb-2 block">Sàn thương mại điện tử</label>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(PLATFORMS).map(([k, v]) => (
            <button key={k} onClick={() => setPlatform(k)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${platform === k ? `${v.bg} text-white shadow-sm` : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
              {v.label}
              {k !== "other" && <span className="ml-1 text-[10px] opacity-70">({v.commission + v.payment}%)</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Cost inputs */}
      <div>
        <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">Chi phí đầu vào</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <InputRow label="💰 Giá nhập / Giá vốn" value={importPrice} onChange={setImportPrice} placeholder="50,000" suffix="đ" hint="bắt buộc" />
          </div>
          <InputRow label="📦 Đóng gói & vật tư" value={packaging} onChange={setPackaging} placeholder="3,000" suffix="đ" />
          <InputRow label="🚚 Phí vận chuyển / ship" value={shipping} onChange={setShipping} placeholder="25,000" suffix="đ" />
          <InputRow label="📣 Quảng cáo / đơn hàng" value={adCost} onChange={setAdCost} placeholder="5,000" suffix="đ" hint="chia cho đơn dự tính" />
          <InputRow label="🔧 Chi phí khác" value={otherCost} onChange={setOtherCost} placeholder="0" suffix="đ" hint="lương, mặt bằng,..." />
          <InputRow label="🎯 Biên lợi nhuận mong muốn" value={desiredMargin} onChange={setDesiredMargin} placeholder="20" suffix="%" />
        </div>
      </div>

      {/* Action bar */}
      <div className="flex items-center gap-2">
        <button onClick={reset} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors">
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      {/* Results */}
      {ready ? (
        <div className="space-y-4">
          {/* Main price results */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <ResultCard label="Giá bán tối thiểu" value={fmt(minPrice)} sub="không lãi, không lỗ" color="gray" />
            <ResultCard label="Giá bán đề xuất" value={fmt(suggestedPrice)} sub={`biên ${desiredMargin}%`} color="orange" large />
            <ResultCard label="Giá tâm lý" value={fmt(psychoPrice)} sub="số chẵn hấp dẫn" color="blue" />
            <ResultCard label="Giá gốc gạch ngang" value={fmt(crossedPrice)} sub="hiển thị giảm giá" color="purple" />
          </div>

          {/* Profit breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <ResultCard label="Lợi nhuận / đơn" value={fmt(netProfit)} sub={`biên thực tế: ${actualMargin.toFixed(1)}%`} color={netProfit >= 0 ? "green" : "red"} />
            <ResultCard label="Tổng chi phí" value={fmt(totalCostWithAd)} sub="không tính phí sàn" color="gray" />
            <ResultCard label="Phí sàn" value={fmt(platFeeAmt)} sub={`${plat.commission + plat.payment}% × giá bán`} color="gray" />
            <ResultCard label="ROI" value={totalCostWithAd > 0 ? `${((netProfit / totalCostWithAd) * 100).toFixed(1)}%` : "—"} sub="lợi nhuận / vốn bỏ ra" color={netProfit >= 0 ? "green" : "red"} />
          </div>

          {/* Expandable cost breakdown */}
          <div className="border border-gray-100 rounded-xl overflow-hidden">
            <button onClick={() => setShowBreakdown(!showBreakdown)}
              className="w-full flex items-center justify-between px-5 py-3 bg-gray-50 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors">
              <span className="flex items-center gap-2"><PieChart className="w-4 h-4 text-orange-500" /> Phân tích cơ cấu giá chi tiết</span>
              {showBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showBreakdown && (
              <div className="px-5 py-4 space-y-2.5">
                {[
                  { label: "Giá vốn / nhập hàng", value: importN, icon: "💰", pct: importN / suggestedPrice * 100 },
                  { label: "Đóng gói & vật tư", value: packN, icon: "📦", pct: packN / suggestedPrice * 100 },
                  { label: "Phí vận chuyển", value: shipN, icon: "🚚", pct: shipN / suggestedPrice * 100 },
                  { label: "Quảng cáo / đơn", value: adN, icon: "📣", pct: adN / suggestedPrice * 100 },
                  { label: "Chi phí khác", value: otherN, icon: "🔧", pct: otherN / suggestedPrice * 100 },
                  { label: `Phí sàn (${plat.label})`, value: platFeeAmt, icon: "🏪", pct: platFeeAmt / suggestedPrice * 100 },
                  { label: "Lợi nhuận", value: netProfit, icon: "✅", pct: netProfit / suggestedPrice * 100, highlight: true },
                ].filter(r => r.value !== 0).map(row => (
                  <div key={row.label} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${row.highlight ? "bg-green-50" : "bg-gray-50"}`}>
                    <span className="text-base shrink-0">{row.icon}</span>
                    <span className="text-sm flex-1 text-gray-700">{row.label}</span>
                    <span className="text-xs text-gray-400 w-10 text-right shrink-0">{row.pct.toFixed(1)}%</span>
                    <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden shrink-0">
                      <div className={`h-full rounded-full ${row.highlight ? "bg-green-500" : "bg-orange-400"}`} style={{ width: `${Math.max(0, Math.min(100, row.pct))}%` }} />
                    </div>
                    <span className={`text-sm font-bold w-24 text-right shrink-0 ${row.highlight ? (row.value >= 0 ? "text-green-600" : "text-red-500") : "text-gray-800"}`}>
                      {fmt(Math.abs(row.value))}
                    </span>
                  </div>
                ))}
                <div className="border-t border-gray-100 pt-2 flex items-center justify-between px-3">
                  <span className="text-sm font-black text-gray-800">Giá bán đề xuất</span>
                  <span className="text-lg font-black text-orange-600">{fmt(suggestedPrice)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Copy results */}
          <div className="bg-orange-50 border border-orange-100 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-bold text-orange-800">Tóm tắt định giá</p>
              <CopyBtn text={`Giá vốn: ${fmt(totalCostWithAd)}\nGiá bán đề xuất: ${fmt(suggestedPrice)}\nGiá tâm lý: ${fmt(psychoPrice)}\nGiá gốc (gạch ngang): ${fmt(crossedPrice)}\nLợi nhuận/đơn: ${fmt(netProfit)} (${actualMargin.toFixed(1)}%)\nPhí sàn ${plat.label}: ${fmt(platFeeAmt)}`} label="Copy tóm tắt" />
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-orange-700">
              <span>Giá vốn + CP: <strong>{fmt(totalCostWithAd)}</strong></span>
              <span>Giá bán đề xuất: <strong>{fmt(suggestedPrice)}</strong></span>
              <span>Giá tâm lý: <strong>{fmt(psychoPrice)}</strong></span>
              <span>Giá gốc gạch ngang: <strong>{fmt(crossedPrice)}</strong></span>
              <span>Lợi nhuận: <strong>{fmt(netProfit)} ({actualMargin.toFixed(1)}%)</strong></span>
              <span>Phí sàn: <strong>{fmt(platFeeAmt)}</strong></span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-8 text-center">
          <DollarSign className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-400">Nhập giá vốn để xem kết quả tính giá</p>
        </div>
      )}
    </div>
  );
}

// ── TAB 2: PHÂN TÍCH HÒA VỐN ─────────────────────────────────────────────────
function BreakEvenTool() {
  const [platform, setPlatform] = useState("shopee");
  const [sellPrice, setSellPrice]   = useState("");
  const [varCost,   setVarCost]     = useState("");
  const [fixedCost, setFixedCost]   = useState("");
  const [adBudget,  setAdBudget]    = useState("");
  const [targetProfit, setTargetProfit] = useState("");

  const plat = PLATFORMS[platform];
  const feeRate = (plat.commission + plat.payment) / 100;

  const spN = n(sellPrice);
  const vcN = n(varCost);
  const fcN = n(fixedCost);
  const abN = n(adBudget);
  const tpN = n(targetProfit);

  const contributionMargin = spN * (1 - feeRate) - vcN;
  const breakEvenUnits = contributionMargin > 0 ? Math.ceil((fcN + abN) / contributionMargin) : 0;
  const breakEvenRevenue = breakEvenUnits * spN;

  const targetUnits = contributionMargin > 0 && tpN > 0
    ? Math.ceil((fcN + abN + tpN) / contributionMargin)
    : 0;

  const ready = spN > 0 && vcN > 0;

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
        <strong>Điểm hòa vốn</strong> là số đơn hàng tối thiểu cần bán để không lỗ — dưới số này, bạn đang lỗ.
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-600 mb-2 block">Sàn thương mại</label>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(PLATFORMS).map(([k, v]) => (
            <button key={k} onClick={() => setPlatform(k)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${platform === k ? `${v.bg} text-white` : "border border-gray-200 text-gray-600"}`}>
              {v.label}{k !== "other" && ` (${v.commission + v.payment}%)`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <InputRow label="💵 Giá bán / đơn hàng" value={sellPrice} onChange={setSellPrice} placeholder="150,000" suffix="đ" />
        <InputRow label="💰 Chi phí biến đổi / đơn" value={varCost} onChange={setVarCost} placeholder="80,000" suffix="đ" hint="giá vốn + đóng gói + ship" />
        <InputRow label="🏢 Chi phí cố định / tháng" value={fixedCost} onChange={setFixedCost} placeholder="5,000,000" suffix="đ" hint="mặt bằng, lương, khấu hao" />
        <InputRow label="📣 Ngân sách quảng cáo / tháng" value={adBudget} onChange={setAdBudget} placeholder="2,000,000" suffix="đ" />
        <InputRow label="🎯 Lợi nhuận mục tiêu / tháng" value={targetProfit} onChange={setTargetProfit} placeholder="10,000,000" suffix="đ" hint="tùy chọn" />
      </div>

      {ready && contributionMargin > 0 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <ResultCard label="Lãi gộp / đơn" value={fmt(contributionMargin)} sub="sau khi trừ phí sàn + chi phí biến đổi" color="blue" />
            <ResultCard label="Đơn hòa vốn / tháng" value={`${fmtN(breakEvenUnits)} đơn`} sub={`doanh thu: ${fmt(breakEvenRevenue)}`} color="orange" large />
            <ResultCard label="Đơn / ngày để hòa vốn" value={`${Math.ceil(breakEvenUnits / 30)} đơn/ngày`} sub="tính theo 30 ngày" color="gray" />
            {targetUnits > 0 && <ResultCard label="Đơn để đạt mục tiêu" value={`${fmtN(targetUnits)} đơn`} sub={`lợi nhuận: ${fmt(tpN)}`} color="green" />}
          </div>

          {/* Visual break-even chart */}
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <p className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2"><BarChart2 className="w-4 h-4 text-blue-500" /> Bảng mô phỏng lợi nhuận theo số đơn</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-400 font-semibold">
                    <th className="text-left pb-2">Số đơn/tháng</th>
                    <th className="text-right pb-2">Doanh thu</th>
                    <th className="text-right pb-2">Tổng chi phí</th>
                    <th className="text-right pb-2">Lợi nhuận</th>
                    <th className="text-right pb-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map(mult => {
                    const units = Math.round(breakEvenUnits * mult);
                    const rev = units * spN;
                    const totalCost = fcN + abN + units * vcN + units * spN * feeRate;
                    const profit = rev - totalCost;
                    const isBreakEven = Math.abs(mult - 1) < 0.01;
                    return (
                      <tr key={mult} className={`${profit >= 0 ? "text-gray-800" : "text-red-500"} ${isBreakEven ? "bg-orange-50 font-bold" : ""}`}>
                        <td className="py-2">{fmtN(units)} đơn {isBreakEven && <span className="ml-1 bg-orange-400 text-white text-[9px] px-1.5 py-0.5 rounded-full">hòa vốn</span>}</td>
                        <td className="text-right py-2">{fmt(rev)}</td>
                        <td className="text-right py-2">{fmt(totalCost)}</td>
                        <td className={`text-right py-2 font-bold ${profit >= 0 ? "text-green-600" : "text-red-500"}`}>{profit >= 0 ? "+" : ""}{fmt(profit)}</td>
                        <td className="text-right py-2">{profit >= 0 ? "✅ Có lãi" : "🔴 Lỗ"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : ready && contributionMargin <= 0 ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-red-700 text-sm">Không thể hòa vốn!</p>
            <p className="text-sm text-red-600 mt-1">Giá bán sau khi trừ phí sàn ({fmt(spN * (1 - feeRate))}) vẫn thấp hơn chi phí biến đổi ({fmt(vcN)}). Hãy tăng giá bán hoặc giảm chi phí.</p>
          </div>
        </div>
      ) : (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-8 text-center">
          <Scale className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-400">Nhập giá bán và chi phí để phân tích hòa vốn</p>
        </div>
      )}
    </div>
  );
}

// ── TAB 3: SO SÁNH 3 KỊCH BẢN ────────────────────────────────────────────────
function ScenarioComparison() {
  const [platform, setPlatform] = useState("shopee");
  const [baseCost, setBaseCost] = useState("");

  const [scenarios, setScenarios] = useState([
    { label: "Cạnh tranh giá", margin: "10", ad: "0",  color: "blue" },
    { label: "Cân bằng",       margin: "20", ad: "5000", color: "orange" },
    { label: "Cao cấp",        margin: "35", ad: "10000", color: "purple" },
  ]);

  const plat = PLATFORMS[platform];
  const feeRate = (plat.commission + plat.payment) / 100;
  const baseN = n(baseCost);

  const updateScenario = (i: number, key: string, val: string) => {
    setScenarios(prev => prev.map((s, idx) => idx === i ? { ...s, [key]: val } : s));
  };

  const calc = (s: typeof scenarios[0]) => {
    const adN = n(s.ad);
    const marginN = n(s.margin);
    const totalCost = baseN + adN;
    const price = totalCost > 0 && marginN < 100 ? totalCost / (1 - feeRate - marginN / 100) : 0;
    const profit = price - totalCost - price * feeRate;
    const roi = totalCost > 0 ? (profit / totalCost) * 100 : 0;
    return { price, profit, roi, platFee: price * feeRate };
  };

  const ready = baseN > 0;
  const colorMap: Record<string, string> = { blue: "border-blue-400 bg-blue-50", orange: "border-orange-400 bg-orange-50", purple: "border-purple-400 bg-purple-50" };
  const headerColor: Record<string, string> = { blue: "bg-blue-500", orange: "bg-orange-500", purple: "bg-purple-500" };
  const textColor: Record<string, string> = { blue: "text-blue-700", orange: "text-orange-700", purple: "text-purple-700" };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-gray-600 mb-2 block">Sàn thương mại</label>
          <div className="flex gap-2 flex-wrap">
            {Object.entries(PLATFORMS).slice(0, 3).map(([k, v]) => (
              <button key={k} onClick={() => setPlatform(k)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${platform === k ? `${v.bg} text-white` : "border border-gray-200 text-gray-600"}`}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <InputRow label="💰 Tổng chi phí cơ bản / đơn" value={baseCost} onChange={setBaseCost} placeholder="60,000" suffix="đ" hint="giá vốn + đóng gói + ship" />
      </div>

      {/* 3 scenario columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {scenarios.map((s, i) => {
          const res = calc(s);
          return (
            <div key={i} className={`border-2 rounded-2xl overflow-hidden ${colorMap[s.color]}`}>
              <div className={`${headerColor[s.color]} px-4 py-3`}>
                <input
                  value={s.label} onChange={e => updateScenario(i, "label", e.target.value)}
                  className="w-full bg-transparent text-white font-black text-sm placeholder-white/60 outline-none border-b border-white/30 pb-1"
                />
              </div>
              <div className="p-4 space-y-3">
                <InputRow label="Biên lợi nhuận (%)" value={s.margin} onChange={v => updateScenario(i, "margin", v)} placeholder="20" suffix="%" />
                <InputRow label="Chi phí quảng cáo / đơn" value={s.ad} onChange={v => updateScenario(i, "ad", v)} placeholder="5000" suffix="đ" />
                {ready && res.price > 0 && (
                  <div className="space-y-2 pt-2 border-t border-gray-200">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Giá bán:</span>
                      <span className={`font-black text-base ${textColor[s.color]}`}>{fmt(res.price)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-400">Lợi nhuận/đơn:</span>
                      <span className={`font-bold ${res.profit >= 0 ? "text-green-600" : "text-red-500"}`}>{fmt(res.profit)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-400">Phí sàn:</span>
                      <span className="text-gray-600">{fmt(res.platFee)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-gray-400">ROI:</span>
                      <span className={`font-bold ${res.roi >= 0 ? "text-green-600" : "text-red-500"}`}>{res.roi.toFixed(1)}%</span>
                    </div>
                    {/* Margin bar */}
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden mt-1">
                      <div className={`h-full rounded-full ${headerColor[s.color]}`} style={{ width: `${Math.min(100, Math.max(0, res.roi))}%` }} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {ready && (
        <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
          <p className="text-xs font-black text-gray-500 uppercase mb-3">Khuyến nghị</p>
          {(() => {
            const rois = scenarios.map(s => calc(s).roi);
            const bestIdx = rois.indexOf(Math.max(...rois));
            return (
              <p className="text-sm text-gray-700">
                Kịch bản <strong className={textColor[scenarios[bestIdx].color]}>"{scenarios[bestIdx].label}"</strong> cho ROI cao nhất (<strong>{rois[bestIdx].toFixed(1)}%</strong>).
                Tuy nhiên cần cân nhắc khả năng cạnh tranh giá trên sàn — giá quá cao có thể giảm tỉ lệ chuyển đổi.
              </p>
            );
          })()}
        </div>
      )}
    </div>
  );
}

// ── TAB 4: FLASH SALE & VOUCHER ───────────────────────────────────────────────
function FlashSaleTool() {
  const [platform, setPlatform] = useState("shopee");
  const [originalPrice, setOriginalPrice] = useState("");
  const [costPerUnit, setCostPerUnit] = useState("");
  const [discountPct, setDiscountPct] = useState("20");
  const [voucherAmt, setVoucherAmt] = useState("0");
  const [minOrderForVoucher, setMinOrderForVoucher] = useState("0");
  const [estimatedUnits, setEstimatedUnits] = useState("100");
  const [normalUnits, setNormalUnits] = useState("30");

  const plat = PLATFORMS[platform];
  const feeRate = (plat.commission + plat.payment) / 100;

  const origN  = n(originalPrice);
  const costN  = n(costPerUnit);
  const discN  = n(discountPct);
  const voucN  = n(voucherAmt);
  const estN   = n(estimatedUnits);
  const normN  = n(normalUnits);

  const flashPrice = origN * (1 - discN / 100);
  const effectivePrice = flashPrice - voucN;

  const origProfit  = origN  * (1 - feeRate) - costN;
  const flashProfit = flashPrice * (1 - feeRate) - costN - voucN;
  const origRevenue  = origN  * normN;
  const flashRevenue = flashPrice * estN;
  const origTotalProfit  = origProfit * normN;
  const flashTotalProfit = flashProfit * estN;

  const liftFactor = normN > 0 ? estN / normN : 1;
  const worthIt = flashTotalProfit > origTotalProfit;

  const ready = origN > 0 && costN > 0;

  const PRESET_DISCOUNTS = [10, 15, 20, 25, 30, 40, 50];

  return (
    <div className="space-y-6">
      <div>
        <label className="text-xs font-semibold text-gray-600 mb-2 block">Sàn thương mại</label>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(PLATFORMS).slice(0, 3).map(([k, v]) => (
            <button key={k} onClick={() => setPlatform(k)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${platform === k ? `${v.bg} text-white` : "border border-gray-200 text-gray-600"}`}>
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <InputRow label="💵 Giá bán thông thường" value={originalPrice} onChange={setOriginalPrice} placeholder="150,000" suffix="đ" />
        <InputRow label="💰 Giá vốn + chi phí / đơn" value={costPerUnit} onChange={setCostPerUnit} placeholder="80,000" suffix="đ" />
        <div>
          <label className="text-xs font-semibold text-gray-600 mb-1.5 block">🔥 Giảm giá flash sale (%)</label>
          <div className="flex gap-2 flex-wrap mb-2">
            {PRESET_DISCOUNTS.map(d => (
              <button key={d} onClick={() => setDiscountPct(String(d))}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${discountPct === String(d) ? "bg-red-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                -{d}%
              </button>
            ))}
          </div>
          <input type="number" value={discountPct} onChange={e => setDiscountPct(e.target.value)} placeholder="20"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
        <InputRow label="🎟️ Voucher / coupon giảm thêm" value={voucherAmt} onChange={setVoucherAmt} placeholder="0" suffix="đ" hint="tùy chọn" />
        <InputRow label="📦 Dự kiến đơn thường / ngày" value={normalUnits} onChange={setNormalUnits} placeholder="30" suffix="đơn" />
        <InputRow label="🚀 Dự kiến đơn flash sale / ngày" value={estimatedUnits} onChange={setEstimatedUnits} placeholder="100" suffix="đơn" />
      </div>

      {ready && (
        <div className="space-y-4">
          {/* Price comparison */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-center">
              <p className="text-[10px] text-gray-400 font-black uppercase mb-1">Giá gốc</p>
              <p className="text-xl font-black text-gray-700">{fmt(origN)}</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center relative">
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-red-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full">FLASH -{discN}%</span>
              <p className="text-[10px] text-red-600 font-black uppercase mb-1">Giá flash sale</p>
              <p className="text-2xl font-black text-red-600">{fmt(flashPrice)}</p>
              {voucN > 0 && <p className="text-[10px] text-red-400 mt-0.5">Sau voucher: {fmt(effectivePrice)}</p>}
            </div>
            <div className={`border rounded-xl p-4 text-center ${origProfit >= 0 ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
              <p className="text-[10px] font-black uppercase mb-1" style={{ color: flashProfit >= 0 ? "#16a34a" : "#dc2626" }}>Lãi flash / đơn</p>
              <p className={`text-xl font-black ${flashProfit >= 0 ? "text-green-700" : "text-red-600"}`}>{flashProfit >= 0 ? "" : "−"}{fmt(Math.abs(flashProfit))}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">vs thường: {fmt(origProfit)}</p>
            </div>
          </div>

          {/* Volume comparison */}
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <p className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-orange-500" /> So sánh tổng lợi nhuận (theo số đơn dự kiến)</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <p className="text-[10px] text-gray-400 font-black uppercase mb-1">Bán thường ({fmtN(normN)} đơn)</p>
                <p className="text-xl font-black text-gray-700">{fmt(origTotalProfit)}</p>
                <p className="text-xs text-gray-400">DT: {fmt(origRevenue)}</p>
              </div>
              <div className={`text-center rounded-xl p-3 ${worthIt ? "bg-green-50" : "bg-red-50"}`}>
                <p className="text-[10px] font-black uppercase mb-1" style={{ color: worthIt ? "#16a34a" : "#dc2626" }}>Flash ({fmtN(estN)} đơn — {liftFactor.toFixed(1)}×)</p>
                <p className={`text-xl font-black ${worthIt ? "text-green-700" : "text-red-600"}`}>{fmt(flashTotalProfit)}</p>
                <p className="text-xs text-gray-400">DT: {fmt(flashRevenue)}</p>
              </div>
            </div>
            <div className={`mt-4 rounded-xl p-3 flex items-start gap-2 ${worthIt ? "bg-green-50 border border-green-100" : "bg-red-50 border border-red-100"}`}>
              {worthIt
                ? <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                : <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              }
              <p className={`text-sm font-semibold ${worthIt ? "text-green-700" : "text-red-700"}`}>
                {worthIt
                  ? `Flash sale đáng thực hiện! Lợi nhuận tăng ${fmt(flashTotalProfit - origTotalProfit)} so với bán thường.`
                  : `Flash sale KHÔNG đáng — lợi nhuận giảm ${fmt(Math.abs(flashTotalProfit - origTotalProfit))}. Hãy tăng số đơn dự kiến hoặc giảm discount.`
                }
              </p>
            </div>
          </div>

          {flashProfit < 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700"><strong>Cảnh báo:</strong> Giá flash sale hiện đang lỗ {fmt(Math.abs(flashProfit))}/đơn. Giảm discount hoặc giảm voucher để tránh lỗ.</p>
            </div>
          )}
        </div>
      )}

      {!ready && (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl p-8 text-center">
          <Zap className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-400">Nhập giá bán và giá vốn để phân tích flash sale</p>
        </div>
      )}
    </div>
  );
}

// ── TAB 5: ĐỊNH GIÁ TÂM LÝ ───────────────────────────────────────────────────
function PsychologicalPricingTool() {
  const [inputPrice, setInputPrice] = useState("");
  const [inputCost,  setInputCost]  = useState("");

  const priceN = n(inputPrice);
  const costN  = n(inputCost);

  const psychoVariants = useMemo(() => {
    if (!priceN) return [];
    return [
      { label: "Giá -1 (charm pricing)", value: Math.ceil(priceN / 1000) * 1000 - 1000, note: "99k thay vì 100k — tâm lý rẻ hơn một bậc giá" },
      { label: "Giá tròn chục nghìn", value: Math.round(priceN / 10000) * 10000, note: "Dễ nhớ, dễ so sánh" },
      { label: "Giá tròn nghìn (thấp)", value: Math.floor(priceN / 1000) * 1000, note: "Hiển thị thấp hơn một chút" },
      { label: "Giá tròn chẵn (cao)", value: Math.ceil(priceN / 10000) * 10000, note: "Định vị cao cấp hơn" },
    ];
  }, [priceN]);

  const anchorPrice = priceN > 0 ? Math.ceil(priceN * 1.3 / 10000) * 10000 : 0;
  const bundlePrice2 = priceN > 0 ? Math.round(priceN * 1.8 / 1000) * 1000 : 0;
  const bundlePrice3 = priceN > 0 ? Math.round(priceN * 2.5 / 1000) * 1000 : 0;

  const TIPS_PSYCHO = [
    { icon: "9️⃣", title: "Giá kết thúc bằng 9", body: "Giá 99.000đ bán tốt hơn 100.000đ dù chênh lệch chỉ 1.000đ. Não người đọc số đầu tiên trước.", tag: "Charm Pricing" },
    { icon: "⚓", title: "Neo giá (Price Anchoring)", body: "Hiển thị giá gốc cao bên cạnh giá sale. Ví dụ: ~~200.000đ~~ → 129.000đ làm giá sale trông rẻ hơn nhiều.", tag: "Anchoring" },
    { icon: "📦", title: "Gói combo — giá tâm lý 3 sản phẩm", body: "Mua 1: 50k, mua 3: 129k. Giảm 14% nhưng người mua cảm giác tiết kiệm nhiều hơn.", tag: "Bundle Pricing" },
    { icon: "🆓", title: "Freemium / Thêm quà tặng", body: "Thay vì giảm giá, tặng thêm sản phẩm phụ. Chi phí thực thấp hơn nhưng cảm nhận giá trị cao hơn.", tag: "Value Pricing" },
    { icon: "🥇", title: "Nguyên tắc 3 mức giá", body: "Luôn có 3 lựa chọn: Rẻ – Trung – Đắt. Phần lớn khách chọn mức Trung, đó là sản phẩm bạn muốn bán.", tag: "Decoy Effect" },
    { icon: "🎯", title: "Định giá theo phân khúc khách hàng", body: "Nhóm khách nhạy cảm giá: dưới 100k. Khách thông thường: 100k-300k. Khách cao cấp: trên 500k. Đặt giá đúng phân khúc.", tag: "Segmented Pricing" },
    { icon: "⏰", title: "Giá theo thời điểm", body: "Flash sale 0h-2h, cuối tuần, ngày lễ (10/10, 11/11, 12/12) — tạo urgency giúp tăng tỉ lệ chuyển đổi.", tag: "Time-based Pricing" },
    { icon: "🔢", title: "Tránh số chẵn quá tròn", body: "Giá 137.000đ đôi khi hiệu quả hơn 140.000đ vì trông 'được tính toán kỹ hơn' — tăng độ tin cậy.", tag: "Precision Pricing" },
  ];

  return (
    <div className="space-y-6">
      {/* Price converter */}
      <div>
        <p className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2"><Tag className="w-4 h-4 text-purple-500" /> Chuyển đổi giá sang các biến thể tâm lý</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <InputRow label="💵 Giá bán tính được" value={inputPrice} onChange={setInputPrice} placeholder="125,000" suffix="đ" />
          <InputRow label="💰 Giá vốn / chi phí" value={inputCost} onChange={setInputCost} placeholder="70,000" suffix="đ" hint="để kiểm tra biên lợi nhuận" />
        </div>
        {priceN > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {psychoVariants.map(v => {
              const margin = costN > 0 ? ((v.value - costN) / v.value * 100) : null;
              return (
                <div key={v.label} className="bg-white border border-gray-100 rounded-xl p-4 flex items-center gap-3 hover:border-purple-200 transition-colors">
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-gray-500">{v.label}</p>
                    <p className="text-xl font-black text-purple-700">{fmt(v.value)}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{v.note}</p>
                    {margin !== null && <p className={`text-[10px] font-semibold mt-0.5 ${margin < 0 ? "text-red-500" : "text-green-600"}`}>Biên: {margin.toFixed(1)}%</p>}
                  </div>
                  <CopyBtn text={String(v.value)} label="Copy" />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Anchor & Bundle */}
      {priceN > 0 && (
        <div>
          <p className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2"><Package className="w-4 h-4 text-blue-500" /> Gợi ý giá neo & combo</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 text-center">
              <p className="text-[10px] text-purple-600 font-black uppercase mb-1">Giá gốc neo (anchor)</p>
              <p className="text-xl font-black text-purple-700">{fmt(anchorPrice)}</p>
              <p className="text-[10px] text-gray-400 mt-1">Hiển thị gạch ngang cạnh giá sale</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-center">
              <p className="text-[10px] text-blue-600 font-black uppercase mb-1">Mua 2 (–10%)</p>
              <p className="text-xl font-black text-blue-700">{fmt(bundlePrice2)}</p>
              <p className="text-[10px] text-gray-400 mt-1">Tiết kiệm ~{fmt(priceN * 2 - bundlePrice2)}</p>
            </div>
            <div className="bg-green-50 border border-green-100 rounded-xl p-4 text-center">
              <p className="text-[10px] text-green-600 font-black uppercase mb-1">Mua 3 (–17%)</p>
              <p className="text-xl font-black text-green-700">{fmt(bundlePrice3)}</p>
              <p className="text-[10px] text-gray-400 mt-1">Tiết kiệm ~{fmt(priceN * 3 - bundlePrice3)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Psychology tips */}
      <div>
        <p className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2"><Lightbulb className="w-4 h-4 text-yellow-500" /> 8 kỹ thuật định giá tâm lý</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TIPS_PSYCHO.map((tip, i) => (
            <div key={i} className="bg-white border border-gray-100 rounded-xl p-4 hover:border-yellow-200 hover:shadow-sm transition-all">
              <div className="flex items-start gap-3">
                <span className="text-2xl shrink-0">{tip.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-sm font-bold text-gray-800">{tip.title}</span>
                    <span className="text-[9px] bg-yellow-50 border border-yellow-200 text-yellow-700 px-1.5 py-0.5 rounded-full font-semibold shrink-0">{tip.tag}</span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">{tip.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── PAGE ──────────────────────────────────────────────────────────────────────
const TABS = [
  { id: "detailed",   label: "Tính giá chi tiết",    icon: DollarSign,  color: "orange", desc: "Giá vốn + tất cả chi phí → giá bán tối ưu" },
  { id: "breakeven",  label: "Phân tích hòa vốn",    icon: Scale,       color: "blue",   desc: "Cần bán bao nhiêu đơn để có lãi?" },
  { id: "scenario",   label: "So sánh kịch bản",     icon: BarChart2,   color: "purple", desc: "Cạnh tranh vs Cân bằng vs Cao cấp" },
  { id: "flashsale",  label: "Flash Sale & Voucher",  icon: Zap,         color: "red",    desc: "Mô phỏng khuyến mãi, tính điểm lỗ" },
  { id: "psychology", label: "Định giá tâm lý",       icon: Lightbulb,   color: "yellow", desc: "Charm pricing, neo giá, combo, bundle" },
] as const;

type TabId = typeof TABS[number]["id"];

const TAB_COLORS: Record<string, string> = {
  orange: "bg-orange-500 text-white shadow-orange-200",
  blue:   "bg-blue-600 text-white shadow-blue-200",
  purple: "bg-purple-600 text-white shadow-purple-200",
  red:    "bg-red-500 text-white shadow-red-200",
  yellow: "bg-yellow-500 text-white shadow-yellow-200",
};

export default function SellerPricingPage() {
  const [activeTab, setActiveTab] = useState<TabId>("detailed");
  const current = TABS.find(t => t.id === activeTab)!;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg">
            <DollarSign className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black">Công cụ Định giá Sản phẩm</h1>
            <p className="text-sm text-white/60">Tính giá chính xác · Phân tích hòa vốn · Tối ưu chiến lược</p>
          </div>
        </div>
        <div className="flex gap-3 flex-wrap mt-4">
          {[
            { icon: Package, label: "Tính đủ mọi chi phí" },
            { icon: TrendingUp, label: "Phân tích lợi nhuận" },
            { icon: Zap, label: "Mô phỏng Flash Sale" },
            { icon: Lightbulb, label: "Định giá tâm lý" },
          ].map(item => (
            <div key={item.label} className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5">
              <item.icon className="w-3.5 h-3.5 text-orange-300" />
              <span className="text-xs text-white/80 font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Tab navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl p-3 text-left transition-all ${activeTab === tab.id ? `${TAB_COLORS[tab.color]} shadow-md` : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50 hover:shadow-sm"}`}>
            <tab.icon className={`w-4 h-4 mb-1.5 ${activeTab === tab.id ? "text-white" : "text-gray-400"}`} />
            <p className={`text-xs font-bold leading-tight ${activeTab === tab.id ? "text-white" : "text-gray-700"}`}>{tab.label}</p>
            <p className={`text-[10px] mt-0.5 leading-tight hidden sm:block ${activeTab === tab.id ? "text-white/70" : "text-gray-400"}`}>{tab.desc}</p>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="flex items-center gap-2 text-base font-black text-gray-800 mb-6">
          <current.icon className="w-5 h-5 text-orange-500" />
          {current.label}
          <span className="text-xs font-normal text-gray-400 ml-1">{current.desc}</span>
        </h2>

        {activeTab === "detailed"   && <DetailedPricingTool />}
        {activeTab === "breakeven" && <BreakEvenTool />}
        {activeTab === "scenario"  && <ScenarioComparison />}
        {activeTab === "flashsale" && <FlashSaleTool />}
        {activeTab === "psychology" && <PsychologicalPricingTool />}
      </div>

      {/* Info footer */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 leading-relaxed">
          <strong>Lưu ý:</strong> Phí sàn tham khảo — Shopee 5% (commission 3% + payment 2%), Lazada 6%, TikTok Shop 4%. Phí thực tế có thể thay đổi tùy ngành hàng và gói dịch vụ. Luôn kiểm tra phí sàn hiện hành trên Seller Center trước khi định giá.
        </p>
      </div>
    </div>
  );
}
