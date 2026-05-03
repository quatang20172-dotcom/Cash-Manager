import { useState, useMemo } from "react";
import {
  TrendingUp, Users, Megaphone, Package, Calendar, MessageCircle,
  Plus, Trash2, Star, ShoppingCart, Award, AlertTriangle, CheckCircle2,
  Copy, Check, Sparkles, Target, Flame, Gift, Heart, ChevronDown, ChevronUp,
  Zap, Info, BarChart2
} from "lucide-react";

// ── HELPERS ───────────────────────────────────────────────────────────────────
const fmt = (n: number) => Math.round(n).toLocaleString("vi-VN") + "đ";
const fmtN = (n: number) => Math.round(n).toLocaleString("vi-VN");
const num = (s: string) => parseFloat(s) || 0;

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [c, setC] = useState(false);
  const copy = () => { navigator.clipboard.writeText(text); setC(true); setTimeout(() => setC(false), 2000); };
  return (
    <button onClick={copy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-semibold transition-colors shrink-0">
      {c ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {c ? "Đã copy!" : label}
    </button>
  );
}

function Field({ label, value, onChange, placeholder, suffix, type = "number" }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; suffix?: string; type?: string;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 block">{label}</label>
      <div className="relative">
        <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className={`w-full border border-gray-200 rounded-xl py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 ${suffix ? "pl-3 pr-9" : "px-3"}`} />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-medium">{suffix}</span>}
      </div>
    </div>
  );
}

// ── TAB 1: PHÂN TÍCH ĐỐI THỦ ─────────────────────────────────────────────────
type Competitor = { name: string; price: string; rating: string; sold: string; strength: string };

function CompetitorAnalysis() {
  const [myShop, setMyShop] = useState<Competitor>({ name: "Shop của tôi", price: "150000", rating: "4.8", sold: "500", strength: "Giao nhanh, ảnh đẹp" });
  const [competitors, setCompetitors] = useState<Competitor[]>([
    { name: "Đối thủ 1", price: "145000", rating: "4.7", sold: "1200", strength: "Giá rẻ hơn" },
    { name: "Đối thủ 2", price: "165000", rating: "4.9", sold: "800", strength: "Brand mạnh hơn" },
  ]);

  const update = (i: number, field: keyof Competitor, val: string) =>
    setCompetitors(prev => prev.map((c, idx) => idx === i ? { ...c, [field]: val } : c));

  const add = () => competitors.length < 5 && setCompetitors(prev => [...prev, { name: `Đối thủ ${prev.length + 1}`, price: "", rating: "", sold: "", strength: "" }]);
  const remove = (i: number) => setCompetitors(prev => prev.filter((_, idx) => idx !== i));

  const score = (c: Competitor) => {
    const p = num(c.price), r = num(c.rating), s = num(c.sold);
    if (!p || !r || !s) return 0;
    return (r * 20) + Math.log10(s + 1) * 15 + (200000 - Math.min(p, 200000)) / 2000;
  };

  const all = [{ ...myShop, isMe: true }, ...competitors.map(c => ({ ...c, isMe: false }))];
  const allScores = all.map(c => score(c));
  const maxScore = Math.max(...allScores);
  const myScore = score(myShop);
  const myRank = allScores.slice().sort((a, b) => b - a).indexOf(myScore) + 1;

  const avgPrice = competitors.filter(c => num(c.price) > 0).reduce((s, c) => s + num(c.price), 0) / Math.max(1, competitors.filter(c => num(c.price) > 0).length);
  const myPrice = num(myShop.price);
  const priceDiff = myPrice - avgPrice;

  return (
    <div className="space-y-5">
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
        <strong>Mẹo:</strong> Lên trang sàn, tìm 3-5 shop bán cùng sản phẩm, ghi lại giá, rating, đã bán & điểm mạnh của họ. Tool sẽ chấm điểm vị thế của bạn.
      </div>

      {/* My shop card */}
      <div className="bg-orange-50 border-2 border-orange-200 rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Award className="w-4 h-4 text-orange-500" />
          <span className="text-xs font-black text-orange-700 uppercase tracking-wider">Shop của bạn</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input value={myShop.name} onChange={e => setMyShop(s => ({ ...s, name: e.target.value }))} placeholder="Tên shop" className="border border-orange-200 rounded-lg px-2.5 py-2 text-sm bg-white" />
          <input type="number" value={myShop.price} onChange={e => setMyShop(s => ({ ...s, price: e.target.value }))} placeholder="Giá (đ)" className="border border-orange-200 rounded-lg px-2.5 py-2 text-sm bg-white" />
          <input type="number" step="0.1" max="5" value={myShop.rating} onChange={e => setMyShop(s => ({ ...s, rating: e.target.value }))} placeholder="Rating /5" className="border border-orange-200 rounded-lg px-2.5 py-2 text-sm bg-white" />
          <input type="number" value={myShop.sold} onChange={e => setMyShop(s => ({ ...s, sold: e.target.value }))} placeholder="Đã bán" className="border border-orange-200 rounded-lg px-2.5 py-2 text-sm bg-white" />
          <input value={myShop.strength} onChange={e => setMyShop(s => ({ ...s, strength: e.target.value }))} placeholder="Điểm mạnh" className="border border-orange-200 rounded-lg px-2.5 py-2 text-sm bg-white" />
        </div>
      </div>

      {/* Competitors */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-black text-gray-500 uppercase tracking-wider">Đối thủ ({competitors.length}/5)</p>
          {competitors.length < 5 && (
            <button onClick={add} className="flex items-center gap-1 text-xs text-orange-600 hover:underline font-semibold">
              <Plus className="w-3.5 h-3.5" /> Thêm đối thủ
            </button>
          )}
        </div>
        {competitors.map((c, i) => (
          <div key={i} className="bg-white border border-gray-100 rounded-xl p-3 flex items-center gap-2">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 flex-1">
              <input value={c.name} onChange={e => update(i, "name", e.target.value)} placeholder="Tên shop" className="border border-gray-200 rounded-lg px-2.5 py-2 text-sm" />
              <input type="number" value={c.price} onChange={e => update(i, "price", e.target.value)} placeholder="Giá (đ)" className="border border-gray-200 rounded-lg px-2.5 py-2 text-sm" />
              <input type="number" step="0.1" max="5" value={c.rating} onChange={e => update(i, "rating", e.target.value)} placeholder="Rating" className="border border-gray-200 rounded-lg px-2.5 py-2 text-sm" />
              <input type="number" value={c.sold} onChange={e => update(i, "sold", e.target.value)} placeholder="Đã bán" className="border border-gray-200 rounded-lg px-2.5 py-2 text-sm" />
              <input value={c.strength} onChange={e => update(i, "strength", e.target.value)} placeholder="Điểm mạnh" className="border border-gray-200 rounded-lg px-2.5 py-2 text-sm" />
            </div>
            <button onClick={() => remove(i)} className="text-gray-300 hover:text-red-500 transition-colors p-1">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Results */}
      {myPrice > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100">
              <p className="text-[10px] font-black text-orange-600 uppercase mb-1">Xếp hạng cạnh tranh</p>
              <p className="text-2xl font-black text-orange-700">#{myRank} / {all.length}</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
              <p className="text-[10px] font-black text-blue-600 uppercase mb-1">Điểm tổng</p>
              <p className="text-2xl font-black text-blue-700">{myScore.toFixed(0)}</p>
              <p className="text-[10px] text-blue-400">cao nhất: {maxScore.toFixed(0)}</p>
            </div>
            <div className={`rounded-xl p-4 text-center border ${priceDiff < 0 ? "bg-green-50 border-green-100" : priceDiff > 0 ? "bg-red-50 border-red-100" : "bg-gray-50 border-gray-100"}`}>
              <p className="text-[10px] font-black uppercase mb-1" style={{ color: priceDiff < 0 ? "#16a34a" : priceDiff > 0 ? "#dc2626" : "#6b7280" }}>So với giá TB đối thủ</p>
              <p className={`text-xl font-black ${priceDiff < 0 ? "text-green-700" : priceDiff > 0 ? "text-red-700" : "text-gray-700"}`}>
                {priceDiff > 0 ? "+" : ""}{fmt(priceDiff)}
              </p>
              <p className="text-[10px] text-gray-400">TB: {fmt(avgPrice)}</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
              <p className="text-[10px] font-black text-purple-600 uppercase mb-1">Điểm khác biệt</p>
              <p className="text-sm font-bold text-purple-700 leading-tight">{myShop.strength || "Chưa nhập"}</p>
            </div>
          </div>

          {/* Comparison table */}
          <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
              <p className="text-sm font-bold text-gray-700 flex items-center gap-2"><BarChart2 className="w-4 h-4 text-orange-500" /> Bảng xếp hạng cạnh tranh</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-gray-400 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold">Hạng</th>
                    <th className="text-left px-2 py-2 font-semibold">Shop</th>
                    <th className="text-right px-2 py-2 font-semibold">Giá</th>
                    <th className="text-right px-2 py-2 font-semibold">Rating</th>
                    <th className="text-right px-2 py-2 font-semibold">Đã bán</th>
                    <th className="text-right px-2 py-2 font-semibold">Điểm</th>
                    <th className="text-left px-2 py-2 font-semibold">Điểm mạnh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {all.map((c, i) => ({ ...c, score: allScores[i] })).sort((a, b) => b.score - a.score).map((c, i) => (
                    <tr key={i} className={c.isMe ? "bg-orange-50 font-bold" : "text-gray-700"}>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black ${i === 0 ? "bg-yellow-100 text-yellow-700" : i === 1 ? "bg-gray-200 text-gray-700" : i === 2 ? "bg-orange-100 text-orange-600" : "bg-gray-50 text-gray-400"}`}>
                          {i + 1}
                        </span>
                      </td>
                      <td className="px-2 py-2.5">{c.name}{c.isMe && <span className="ml-1 bg-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded-full">BẠN</span>}</td>
                      <td className="text-right px-2 py-2.5">{c.price ? fmt(num(c.price)) : "—"}</td>
                      <td className="text-right px-2 py-2.5"><span className="inline-flex items-center gap-0.5">{c.rating || "—"}{c.rating && <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />}</span></td>
                      <td className="text-right px-2 py-2.5">{c.sold ? fmtN(num(c.sold)) : "—"}</td>
                      <td className="text-right px-2 py-2.5 font-black">{c.score.toFixed(0)}</td>
                      <td className="px-2 py-2.5 text-gray-500">{c.strength || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Insights */}
          <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-4">
            <p className="text-xs font-black text-yellow-700 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Khuyến nghị chiến lược</p>
            <ul className="space-y-1.5 text-sm text-yellow-900">
              {myRank === 1 && <li>🏆 Bạn đang dẫn đầu! Duy trì chất lượng và đầu tư mạnh vào quảng cáo để mở rộng thị phần.</li>}
              {myRank > 1 && priceDiff > 0 && <li>💰 Giá bạn cao hơn đối thủ <strong>{fmt(priceDiff)}</strong> — cần lý do thuyết phục (chất lượng, dịch vụ, gói bonus).</li>}
              {myRank > 1 && priceDiff < -avgPrice * 0.1 && <li>⚠️ Giá thấp hơn nhiều so với TB ({fmt(Math.abs(priceDiff))}) — kiểm tra xem có đủ biên lợi nhuận không, có bị nhận diện hàng kém không.</li>}
              {num(myShop.rating) < 4.5 && num(myShop.rating) > 0 && <li>⭐ Rating {myShop.rating} dưới 4.5 — ưu tiên cải thiện trải nghiệm (đóng gói, ship, hậu mãi).</li>}
              {num(myShop.sold) < avgPrice && num(myShop.sold) > 0 && <li>📈 Lượng bán còn thấp — cân nhắc chạy flash sale, voucher để tạo social proof.</li>}
              {!myShop.strength && <li>🎯 Bạn chưa xác định USP (điểm khác biệt). Mỗi shop thắng cuộc đều có 1 thứ làm tốt nhất.</li>}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

// ── TAB 2: ROI QUẢNG CÁO ──────────────────────────────────────────────────────
function AdRoiTool() {
  const [adSpend, setAdSpend] = useState("1000000");
  const [clicks, setClicks] = useState("500");
  const [orders, setOrders] = useState("25");
  const [aov, setAov] = useState("180000");
  const [grossMargin, setGrossMargin] = useState("30");

  const adN = num(adSpend), clN = num(clicks), orN = num(orders), aovN = num(aov), gmN = num(grossMargin);

  const cpc  = clN > 0 ? adN / clN : 0;
  const cvr  = clN > 0 ? (orN / clN) * 100 : 0;
  const cpa  = orN > 0 ? adN / orN : 0;
  const revenue = orN * aovN;
  const grossProfit = revenue * (gmN / 100);
  const netProfit = grossProfit - adN;
  const roas = adN > 0 ? revenue / adN : 0;
  const breakEvenCPA = aovN * (gmN / 100);
  const breakEvenCPC = cvr > 0 ? breakEvenCPA * (cvr / 100) : 0;
  const profitable = netProfit > 0;

  return (
    <div className="space-y-5">
      <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 text-sm text-purple-800">
        <strong>ROAS</strong> = Doanh thu / Chi phí quảng cáo. Mục tiêu chung: <strong>ROAS ≥ 1/biên lợi nhuận</strong>. VD: biên 30% → cần ROAS ≥ 3.3x để có lãi.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="💸 Chi phí quảng cáo (đ)" value={adSpend} onChange={setAdSpend} placeholder="1,000,000" suffix="đ" />
        <Field label="👆 Tổng lượt click" value={clicks} onChange={setClicks} placeholder="500" suffix="click" />
        <Field label="📦 Số đơn hàng từ ad" value={orders} onChange={setOrders} placeholder="25" suffix="đơn" />
        <Field label="🛒 Giá trị TB / đơn (AOV)" value={aov} onChange={setAov} placeholder="180,000" suffix="đ" />
        <Field label="📊 Biên lợi nhuận gộp (%)" value={grossMargin} onChange={setGrossMargin} placeholder="30" suffix="%" />
      </div>

      {adN > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
              <p className="text-[10px] font-black text-blue-600 uppercase mb-1">CPC (Giá / click)</p>
              <p className="text-xl font-black text-blue-700">{fmt(cpc)}</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
              <p className="text-[10px] font-black text-purple-600 uppercase mb-1">CVR (Tỉ lệ chuyển đổi)</p>
              <p className="text-xl font-black text-purple-700">{cvr.toFixed(2)}%</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100">
              <p className="text-[10px] font-black text-orange-600 uppercase mb-1">CPA (Chi phí / đơn)</p>
              <p className="text-xl font-black text-orange-700">{fmt(cpa)}</p>
            </div>
            <div className={`rounded-xl p-4 text-center border ${roas >= 1 / (gmN / 100) ? "bg-green-50 border-green-100" : "bg-red-50 border-red-100"}`}>
              <p className="text-[10px] font-black uppercase mb-1" style={{ color: profitable ? "#16a34a" : "#dc2626" }}>ROAS</p>
              <p className={`text-2xl font-black ${profitable ? "text-green-700" : "text-red-700"}`}>{roas.toFixed(2)}x</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className={`rounded-xl p-5 border ${profitable ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
              <p className="text-xs font-black uppercase tracking-wider mb-2" style={{ color: profitable ? "#16a34a" : "#dc2626" }}>
                {profitable ? "✅ Quảng cáo có lãi" : "🔴 Quảng cáo đang lỗ"}
              </p>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-gray-600">Doanh thu:</span><span className="font-bold">{fmt(revenue)}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Lợi nhuận gộp ({gmN}%):</span><span className="font-bold">{fmt(grossProfit)}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Trừ chi phí ad:</span><span className="font-bold text-red-500">−{fmt(adN)}</span></div>
                <div className="flex justify-between border-t border-gray-200 pt-1.5"><span className="font-black">Lãi ròng:</span><span className={`font-black text-base ${profitable ? "text-green-700" : "text-red-700"}`}>{fmt(netProfit)}</span></div>
              </div>
            </div>

            <div className="bg-blue-50 rounded-xl p-5 border border-blue-100">
              <p className="text-xs font-black text-blue-700 uppercase tracking-wider mb-2">🎯 Ngưỡng hòa vốn</p>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-gray-600">CPA tối đa (hòa vốn):</span><span className="font-bold">{fmt(breakEvenCPA)}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">CPC tối đa (hòa vốn):</span><span className="font-bold">{fmt(breakEvenCPC)}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">CVR tối thiểu cần:</span><span className="font-bold">{cpc > 0 ? ((cpc / breakEvenCPA) * 100).toFixed(2) : "—"}%</span></div>
                <div className="flex justify-between border-t border-blue-200 pt-1.5"><span className="font-black">ROAS hòa vốn:</span><span className="font-black text-base text-blue-700">{(1 / (gmN / 100)).toFixed(2)}x</span></div>
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-4">
            <p className="text-xs font-black text-yellow-700 uppercase mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Tối ưu</p>
            <ul className="space-y-1 text-sm text-yellow-900">
              {!profitable && cvr < 2 && <li>📉 CVR rất thấp ({cvr.toFixed(2)}%) — cải thiện ảnh sản phẩm, mô tả, voucher để tăng tỉ lệ chốt đơn.</li>}
              {!profitable && cpc > breakEvenCPC * 1.5 && <li>💸 CPC quá cao ({fmt(cpc)}) — tối ưu từ khóa, target đối tượng hẹp hơn, cải thiện quality score.</li>}
              {profitable && roas > 5 && <li>🚀 ROAS rất tốt ({roas.toFixed(1)}x) — có thể tăng ngân sách để mở rộng quy mô.</li>}
              {cvr > 5 && <li>⭐ CVR cao ({cvr.toFixed(1)}%) — sản phẩm/landing page hoạt động tốt, có thể tăng giá để tăng AOV.</li>}
              {cvr >= 2 && cvr <= 5 && <li>📊 CVR trung bình. Thử A/B test 2-3 biến thể tiêu đề & ảnh chính để tối ưu.</li>}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

// ── TAB 3: TỒN KHO THÔNG MINH ────────────────────────────────────────────────
function InventoryTool() {
  const [avgDailySales, setAvgDailySales] = useState("20");
  const [leadTime, setLeadTime] = useState("7");
  const [safetyDays, setSafetyDays] = useState("5");
  const [currentStock, setCurrentStock] = useState("200");
  const [unitCost, setUnitCost] = useState("60000");
  const [moq, setMoq] = useState("100");

  const ads = num(avgDailySales), lt = num(leadTime), sd = num(safetyDays);
  const cs = num(currentStock), uc = num(unitCost), m = num(moq);

  const safetyStock = ads * sd;
  const reorderPoint = ads * lt + safetyStock;
  const daysUntilReorder = Math.max(0, Math.floor((cs - reorderPoint) / Math.max(1, ads)));
  const daysOfInventory = ads > 0 ? Math.floor(cs / ads) : 0;
  const orderQty = Math.max(m, ads * 30);
  const orderValue = orderQty * uc;
  const inventoryValue = cs * uc;

  const status =
    cs <= reorderPoint ? { label: "Cần đặt hàng NGAY", color: "red", icon: "🚨" } :
    cs <= reorderPoint * 1.3 ? { label: "Sắp cần đặt", color: "yellow", icon: "⚠️" } :
    { label: "Còn nhiều hàng", color: "green", icon: "✅" };

  return (
    <div className="space-y-5">
      <div className="bg-green-50 border border-green-100 rounded-xl p-4 text-sm text-green-800">
        <strong>Điểm tái đặt hàng (ROP)</strong> = nhu cầu trong thời gian chờ + tồn kho an toàn. Khi tồn kho hiện tại ≤ ROP, hãy đặt hàng để tránh hết hàng.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="📦 Bán TB / ngày (đơn)" value={avgDailySales} onChange={setAvgDailySales} placeholder="20" suffix="đơn" />
        <Field label="🚚 Thời gian nhập hàng (ngày)" value={leadTime} onChange={setLeadTime} placeholder="7" suffix="ngày" />
        <Field label="🛡️ Số ngày dự trữ an toàn" value={safetyDays} onChange={setSafetyDays} placeholder="5" suffix="ngày" />
        <Field label="📊 Tồn kho hiện tại" value={currentStock} onChange={setCurrentStock} placeholder="200" suffix="đơn" />
        <Field label="💰 Giá nhập / sản phẩm" value={unitCost} onChange={setUnitCost} placeholder="60,000" suffix="đ" />
        <Field label="🏭 MOQ (Số đặt tối thiểu)" value={moq} onChange={setMoq} placeholder="100" suffix="đơn" />
      </div>

      {ads > 0 && (
        <div className="space-y-4">
          {/* Status banner */}
          <div className={`rounded-xl p-5 border-2 ${
            status.color === "red"    ? "bg-red-50 border-red-300" :
            status.color === "yellow" ? "bg-yellow-50 border-yellow-300" :
                                         "bg-green-50 border-green-300"
          }`}>
            <div className="flex items-center gap-3">
              <span className="text-3xl">{status.icon}</span>
              <div>
                <p className={`text-base font-black ${status.color === "red" ? "text-red-700" : status.color === "yellow" ? "text-yellow-700" : "text-green-700"}`}>{status.label}</p>
                <p className="text-xs text-gray-600 mt-0.5">
                  {cs <= reorderPoint
                    ? `Bạn chỉ còn ${daysOfInventory} ngày bán nữa — đặt thêm ${fmtN(orderQty)} đơn ngay!`
                    : `Còn ${daysUntilReorder} ngày nữa cần đặt hàng (đến điểm ROP)`}
                </p>
              </div>
            </div>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100">
              <p className="text-[10px] font-black text-orange-600 uppercase mb-1">Điểm tái đặt (ROP)</p>
              <p className="text-2xl font-black text-orange-700">{fmtN(reorderPoint)} đơn</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
              <p className="text-[10px] font-black text-blue-600 uppercase mb-1">Tồn an toàn</p>
              <p className="text-xl font-black text-blue-700">{fmtN(safetyStock)} đơn</p>
              <p className="text-[10px] text-blue-400">{sd} ngày bán</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-4 text-center border border-purple-100">
              <p className="text-[10px] font-black text-purple-600 uppercase mb-1">Tồn hiện tại bán được</p>
              <p className="text-xl font-black text-purple-700">{daysOfInventory} ngày</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100">
              <p className="text-[10px] font-black text-gray-500 uppercase mb-1">Vốn tồn kho</p>
              <p className="text-xl font-black text-gray-700">{fmt(inventoryValue)}</p>
            </div>
          </div>

          {/* Reorder suggestion */}
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <p className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2"><Package className="w-4 h-4 text-orange-500" /> Đề xuất đơn nhập hàng tiếp theo</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-orange-50 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-orange-600 uppercase">Số lượng đặt</p>
                <p className="text-2xl font-black text-orange-700">{fmtN(orderQty)} đơn</p>
                <p className="text-[10px] text-orange-400 mt-0.5">≈ 30 ngày bán</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-blue-600 uppercase">Tổng vốn cần</p>
                <p className="text-2xl font-black text-blue-700">{fmt(orderValue)}</p>
              </div>
              <div className="bg-green-50 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-green-600 uppercase">Đặt trước ngày</p>
                <p className="text-2xl font-black text-green-700">{daysUntilReorder} ngày</p>
                <p className="text-[10px] text-green-400 mt-0.5">để không hết hàng</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── TAB 4: LỊCH SỰ KIỆN SALE VN ──────────────────────────────────────────────
const SALE_EVENTS = [
  { date: "01/01", month: 1,  name: "Tết Dương lịch", color: "blue", tier: "small", tip: "Voucher chào năm mới, post trending TikTok." },
  { date: "14/02", month: 2,  name: "Valentine", color: "pink", tier: "medium", tip: "Combo quà tặng cặp đôi, gift packaging miễn phí." },
  { date: "Cuối T1-T2", month: 2, name: "Tết Nguyên Đán", color: "red", tier: "mega", tip: "Bao đỏ lì xì, sale combo Tết, ship trước 23 tháng Chạp." },
  { date: "08/03", month: 3,  name: "Quốc tế Phụ nữ", color: "pink", tier: "medium", tip: "Tri ân khách nữ, ưu đãi mỹ phẩm/thời trang." },
  { date: "01/04", month: 4,  name: "Cá tháng Tư + 4.4 sale", color: "yellow", tier: "medium", tip: "Sale 4.4 trên Shopee/Lazada — tham gia chương trình sàn." },
  { date: "30/04 – 01/05", month: 5, name: "Lễ 30/4 – 1/5", color: "red", tier: "medium", tip: "Sale dài cuối tuần, miễn phí ship cho đơn ≥ 200k." },
  { date: "5.5", month: 5,  name: "5.5 Mid-Year Sale", color: "orange", tier: "mega", tip: "Đăng ký flash sale sàn, deal sốc giữa năm." },
  { date: "6.6", month: 6,  name: "6.6 Sale", color: "orange", tier: "medium", tip: "Boost ad budget, trang trí shop theo theme sale." },
  { date: "7.7", month: 7,  name: "7.7 Lucky Sale", color: "yellow", tier: "small", tip: "Mini sale, voucher 7% / 77k cho đơn từ 777k." },
  { date: "8.8", month: 8,  name: "8.8 Mega Sale", color: "orange", tier: "mega", tip: "Đỉnh giữa quý 3 — chuẩn bị tồn kho gấp 3-5 lần." },
  { date: "02/09", month: 9, name: "Quốc khánh 2/9", color: "red", tier: "small", tip: "Sale theo theme Tổ quốc, ship nhanh do nghỉ lễ dài." },
  { date: "9.9", month: 9,  name: "9.9 Super Brand Day", color: "orange", tier: "mega", tip: "Live stream peak time 19h-22h, voucher mua kèm tăng giá trị giỏ." },
  { date: "10.10", month: 10, name: "10.10 Brand Day", color: "orange", tier: "mega", tip: "Sale lớn — chuẩn bị landing page, voucher freeship cho mọi đơn." },
  { date: "20/10", month: 10, name: "Phụ nữ VN", color: "pink", tier: "small", tip: "Tri ân khách nữ, gift wrap miễn phí." },
  { date: "11.11", month: 11, name: "11.11 Single's Day", color: "red", tier: "mega", tip: "🔥 Lớn NHẤT năm — đăng ký từ tháng 9, content countdown 2 tuần." },
  { date: "20/11", month: 11, name: "Nhà giáo VN", color: "blue", tier: "small", tip: "Sale phân khúc giáo viên/sinh viên, combo quà thầy cô." },
  { date: "Cuối T11", month: 11, name: "Black Friday", color: "gray", tier: "mega", tip: "Sale Mỹ kiểu — giảm 50-70% trên 1-2 SKU dẫn dắt." },
  { date: "12.12", month: 12, name: "12.12 Year-End Sale", color: "orange", tier: "mega", tip: "Cuối năm — flash sale 24/24, push tồn kho cũ trước Tết." },
  { date: "24-25/12", month: 12, name: "Giáng Sinh", color: "red", tier: "small", tip: "Theme Noel, tặng kèm thiệp/quà nhỏ tăng cảm xúc." },
];

const TIER_META: Record<string, { label: string; color: string; bg: string }> = {
  mega:   { label: "MEGA SALE",   color: "text-red-700",     bg: "bg-red-100 border-red-200" },
  medium: { label: "Sale lớn",    color: "text-orange-700",  bg: "bg-orange-100 border-orange-200" },
  small:  { label: "Sale nhỏ",    color: "text-blue-700",    bg: "bg-blue-100 border-blue-200" },
};

const MONTHS = ["", "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"];

function CalendarTool() {
  const [filter, setFilter] = useState<"all" | "mega" | "medium" | "small">("all");
  const [openMonth, setOpenMonth] = useState<number | null>(new Date().getMonth() + 1);

  const filtered = SALE_EVENTS.filter(e => filter === "all" || e.tier === filter);
  const byMonth = useMemo(() => {
    const m: Record<number, typeof SALE_EVENTS> = {};
    filtered.forEach(e => { (m[e.month] ||= []).push(e); });
    return m;
  }, [filter]);

  return (
    <div className="space-y-5">
      <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-sm text-red-800">
        <strong>Lịch sự kiện sale Việt Nam 2026</strong> — chuẩn bị nội dung và tồn kho trước 2-4 tuần cho các đợt MEGA SALE.
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { id: "all" as const, label: "Tất cả", color: "bg-gray-700 text-white" },
          { id: "mega" as const, label: "🔥 Mega Sale", color: "bg-red-500 text-white" },
          { id: "medium" as const, label: "Sale lớn", color: "bg-orange-500 text-white" },
          { id: "small" as const, label: "Sale nhỏ", color: "bg-blue-500 text-white" },
        ].map(f => (
          <button key={f.id} onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${filter === f.id ? f.color : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {Array.from({ length: 12 }, (_, i) => i + 1).map(month => {
          const events = byMonth[month] ?? [];
          if (events.length === 0) return null;
          const open = openMonth === month;
          return (
            <div key={month} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
              <button onClick={() => setOpenMonth(open ? null : month)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors">
                <span className="flex items-center gap-3">
                  <span className="text-sm font-black text-gray-800">{MONTHS[month]}</span>
                  <span className="text-xs text-gray-400">({events.length} sự kiện)</span>
                  {events.some(e => e.tier === "mega") && <span className="text-[9px] bg-red-500 text-white px-2 py-0.5 rounded-full font-black">MEGA</span>}
                </span>
                {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>
              {open && (
                <div className="divide-y divide-gray-50">
                  {events.map((e, i) => {
                    const meta = TIER_META[e.tier];
                    return (
                      <div key={i} className="px-4 py-3 flex items-start gap-3 hover:bg-gray-50">
                        <div className="text-center shrink-0 w-16">
                          <p className="text-[10px] text-gray-400 font-semibold">{e.date}</p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-sm font-bold text-gray-800">{e.name}</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-black border ${meta.bg} ${meta.color}`}>{meta.label}</span>
                          </div>
                          <p className="text-xs text-gray-500 leading-relaxed">{e.tip}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── TAB 5: MẪU CHAT CSKH ─────────────────────────────────────────────────────
const CHAT_CATEGORIES = [
  { id: "presale",   label: "Trước mua hàng", icon: ShoppingCart, color: "blue" },
  { id: "postsale",  label: "Sau khi đặt hàng", icon: CheckCircle2, color: "green" },
  { id: "shipping",  label: "Vận chuyển & Giao hàng", icon: Package, color: "orange" },
  { id: "complaint", label: "Khiếu nại & Đổi trả", icon: AlertTriangle, color: "red" },
  { id: "upsell",    label: "Upsell & Tái mua", icon: Sparkles, color: "purple" },
  { id: "thanks",    label: "Cảm ơn & Khuyến khích review", icon: Heart, color: "pink" },
] as const;

const CHAT_TEMPLATES: Record<string, { title: string; text: string }[]> = {
  presale: [
    { title: "Chào hỏi khi khách inbox", text: "Em chào anh/chị! 🌸 Em là [TÊN], rất vui được tư vấn cho mình ạ. Mình đang quan tâm sản phẩm nào ạ? Em sẽ hỗ trợ ngay!" },
    { title: "Sản phẩm còn hàng", text: "Dạ sản phẩm [TÊN SẢN PHẨM] còn hàng đầy đủ size/màu mình ơi. Hiện shop đang có ưu đãi giảm [%] + freeship cho đơn từ [GIÁ]k. Mình đặt luôn để được giá tốt nhất nha! 💕" },
    { title: "Hết hàng, gợi ý sản phẩm thay thế", text: "Em xin lỗi, mẫu này tạm hết hàng ạ 😢. Em gợi ý mình mẫu [SẢN PHẨM ALT] tương tự với [ƯU ĐIỂM]. Hoặc mình để lại số em báo khi có hàng lại nha!" },
    { title: "Tư vấn size", text: "Dạ mình cao [X]cm nặng [Y]kg thì em tư vấn size [SIZE] vừa vặn nhất ạ. Bảng size shop có ngay trong ảnh thứ 3 mình tham khảo thêm nha! Có gì cứ inbox em 💕" },
    { title: "So sánh với đối thủ", text: "Dạ em hiểu mình đang cân nhắc giữa nhiều shop. Điểm khác biệt của shop em là [USP — ví dụ: chính hãng 100%, đổi trả 7 ngày, ship 1-2 ngày]. Mình có thể yên tâm chốt đơn ạ! 🌸" },
    { title: "Khách trả giá", text: "Em rất muốn hỗ trợ mình giá tốt nhưng giá trên Shop đã là tốt nhất rồi ạ 😊. Em xin tặng mình [QUÀ TẶNG / VOUCHER] cho lần mua đầu tiên nha. Mình chốt đơn em xử lý liền!" },
  ],
  postsale: [
    { title: "Xác nhận đơn hàng", text: "🎉 Cảm ơn [TÊN KHÁCH] đã đặt hàng tại shop! Đơn [#MÃ ĐƠN] đã được xác nhận và shop sẽ đóng gói trong 24h. Em sẽ báo mình ngay khi đơn lên đường ạ!" },
    { title: "Đơn đang đóng gói", text: "Đơn [#MÃ ĐƠN] của mình shop đang đóng gói cẩn thận đây ạ! 📦 Dự kiến giao đến mình trong [X-Y] ngày. Có gì cần điều chỉnh mình báo em sớm nha!" },
    { title: "Báo đã gửi hàng", text: "🚚 Đơn của mình đã lên đường rồi ạ! Mã vận đơn: [TRACKING]. Mình theo dõi tại app sàn nha. Khi nhận hàng nhớ check kỹ trước khi xác nhận giúp shop ạ! 💕" },
    { title: "Nhắc xác nhận đã nhận", text: "Hi [TÊN KHÁCH], em thấy đơn đã giao thành công rồi ạ. Mình check hàng OK chưa ạ? Nếu ưng ý mình bấm 'Đã nhận hàng' giúp shop nha — đây là động lực để shop phục vụ tốt hơn 🥰" },
  ],
  shipping: [
    { title: "Khách hỏi khi nào giao", text: "Dạ đơn của mình đã lên xe vận chuyển ạ. Theo lịch trình thì hôm nay/ngày mai sẽ có shipper liên hệ giao hàng. Mình giữ máy giúp em nha! 📞" },
    { title: "Giao hàng chậm trễ", text: "Em xin lỗi vì shipper đang chậm trễ ạ 😔. Em sẽ liên hệ ngay với đơn vị vận chuyển và cập nhật cho mình trong 1 giờ. Cảm ơn mình đã kiên nhẫn!" },
    { title: "Khách không nhận được hàng", text: "Em rất tiếc vì sự cố này 😢. Em sẽ kiểm tra với bên vận chuyển ngay và phản hồi mình trong 24h. Nếu shipper không giao được, shop sẽ gửi lại MIỄN PHÍ hoặc hoàn tiền 100% cho mình!" },
    { title: "Hỏi địa chỉ giao", text: "Dạ em xác nhận lại địa chỉ giao hàng của mình là: [ĐỊA CHỈ]. SĐT người nhận: [SĐT]. Mình check giúp em đúng chưa nha — nếu cần đổi địa chỉ báo em trước khi shop đóng gói ạ! 🙏" },
  ],
  complaint: [
    { title: "Khách than sản phẩm lỗi", text: "Em rất tiếc về sự cố này 😔. Mình gửi giúp em ảnh/video sản phẩm bị lỗi và mã đơn nha. Shop cam kết đổi mới hoặc hoàn tiền 100% trong 24h, mình hoàn toàn yên tâm ạ!" },
    { title: "Sản phẩm khác mô tả", text: "Em xin lỗi mình về sự nhầm lẫn này 🙏. Đây hoàn toàn không phải tiêu chuẩn của shop. Mình gửi em ảnh sản phẩm nhận được, em sẽ xử lý đổi trả ngay và tặng kèm voucher 50k để bù đắp ạ!" },
    { title: "Yêu cầu đổi trả", text: "Dạ shop hỗ trợ đổi trả trong 7 ngày kể từ khi nhận hàng (sản phẩm còn nguyên tem mác chưa qua sử dụng). Mình gửi em ảnh sản phẩm + lý do đổi, em sẽ hướng dẫn quy trình từng bước ạ!" },
    { title: "Khách dọa đánh giá xấu", text: "Em hoàn toàn hiểu và xin lỗi mình về trải nghiệm này 🙏. Trước khi mình đánh giá, cho shop cơ hội xử lý nha — em cam kết giải quyết trong 24h theo cách mình hài lòng nhất. Em vừa gửi mình voucher 100k như lời xin lỗi!" },
    { title: "Khách yêu cầu hoàn tiền", text: "Dạ shop hỗ trợ hoàn tiền 100% nếu sản phẩm có lỗi từ shop. Em xin thông tin: mã đơn, lý do hoàn, ảnh/video sản phẩm. Sau khi xác nhận, tiền sẽ về tài khoản mình trong 1-3 ngày ạ!" },
  ],
  upsell: [
    { title: "Gợi ý sản phẩm liên quan", text: "Em thấy mình mua [SẢN PHẨM A] thì rất hợp với [SẢN PHẨM B] ạ — combo nhiều khách order. Mua cùng nay shop tặng giảm thêm [X]% + freeship. Mình thử thêm cho đỡ phí ship riêng nha! 🛍️" },
    { title: "Voucher khách quay lại", text: "🎁 Cảm ơn [TÊN KHÁCH] đã ủng hộ shop! Em gửi mình voucher giảm [X]k cho lần mua tiếp theo (HSD 30 ngày). Mã: [VOUCHER CODE]. Hẹn gặp lại mình sớm nhé!" },
    { title: "Khách VIP — ưu đãi đặc biệt", text: "💎 Mình đã là khách thân thiết của shop rồi đó ạ! Em mời mình tham gia chương trình VIP — giảm [X]% mọi đơn + ưu tiên flash sale. Mình đồng ý em add vào ngay nha!" },
    { title: "Bán chéo đợt sale", text: "🔥 Sale [11.11/12.12/...] đang diễn ra! Sản phẩm mình hay xem [SẢN PHẨM] đang giảm còn [GIÁ]k. Hàng còn ít mình chốt nhanh kẻo hết ạ! Em sẽ báo trước cho mình 30p khi flash sale start nếu mình muốn 😊" },
  ],
  thanks: [
    { title: "Cảm ơn sau khi giao thành công", text: "🌸 Cảm ơn [TÊN KHÁCH] đã tin tưởng shop! Mong sản phẩm sẽ làm mình hài lòng. Có gì cứ inbox em nha — shop luôn hỗ trợ 24/7 ạ! 💕" },
    { title: "Mời đánh giá 5 sao", text: "Cảm ơn mình đã nhận hàng! 🥰 Nếu mình hài lòng, dành 30 giây đánh giá 5 sao + ảnh thật giúp shop nha — đây là động lực to lớn cho shop. Đánh giá xong em tặng mình mã giảm [X]k cho đơn sau ạ!" },
    { title: "Cảm ơn đánh giá tốt", text: "🌟 Wowww cảm ơn [TÊN KHÁCH] vì đánh giá 5 sao và những lời khen của mình! Shop sẽ tiếp tục cố gắng. Lần sau ghé shop nhớ inbox em xin voucher khách thân thiết nha! 💕" },
    { title: "Chúc mừng sinh nhật khách", text: "🎂 Happy birthday [TÊN KHÁCH]! Shop chúc mình tuổi mới nhiều niềm vui và sức khỏe. Em tặng mình voucher sinh nhật giảm [X]% (HSD 7 ngày) — mã: [HBD CODE]. Cảm ơn mình đã đồng hành cùng shop! 🎉" },
  ],
};

function ChatTemplatesTool() {
  const [activeCat, setActiveCat] = useState<typeof CHAT_CATEGORIES[number]["id"]>("presale");
  const templates = CHAT_TEMPLATES[activeCat] ?? [];
  const cat = CHAT_CATEGORIES.find(c => c.id === activeCat)!;
  const total = Object.values(CHAT_TEMPLATES).reduce((s, t) => s + t.length, 0);

  const colorMap: Record<string, { bg: string; text: string; active: string }> = {
    blue:   { bg: "bg-blue-50 border-blue-100",     text: "text-blue-600",   active: "bg-blue-500 text-white" },
    green:  { bg: "bg-green-50 border-green-100",   text: "text-green-600",  active: "bg-green-500 text-white" },
    orange: { bg: "bg-orange-50 border-orange-100", text: "text-orange-600", active: "bg-orange-500 text-white" },
    red:    { bg: "bg-red-50 border-red-100",       text: "text-red-600",    active: "bg-red-500 text-white" },
    purple: { bg: "bg-purple-50 border-purple-100", text: "text-purple-600", active: "bg-purple-500 text-white" },
    pink:   { bg: "bg-pink-50 border-pink-100",     text: "text-pink-600",   active: "bg-pink-500 text-white" },
  };

  return (
    <div className="space-y-5">
      <div className="bg-pink-50 border border-pink-100 rounded-xl p-4 text-sm text-pink-800">
        <strong>{total}+ mẫu chat sẵn dùng</strong> cho 6 tình huống. Click "Copy" và dán vào Shopee/Lazada/TikTok chat. Thay [BIẾN] bằng thông tin thật.
      </div>

      {/* Categories */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {CHAT_CATEGORIES.map(c => {
          const cm = colorMap[c.color];
          const active = activeCat === c.id;
          return (
            <button key={c.id} onClick={() => setActiveCat(c.id)}
              className={`p-3 rounded-xl text-left transition-all ${active ? cm.active + " shadow-md" : "bg-white border border-gray-100 hover:bg-gray-50"}`}>
              <c.icon className={`w-4 h-4 mb-1.5 ${active ? "text-white" : cm.text}`} />
              <p className={`text-[11px] font-bold leading-tight ${active ? "text-white" : "text-gray-700"}`}>{c.label}</p>
              <p className={`text-[10px] mt-0.5 ${active ? "text-white/70" : "text-gray-400"}`}>{(CHAT_TEMPLATES[c.id] ?? []).length} mẫu</p>
            </button>
          );
        })}
      </div>

      {/* Templates */}
      <div>
        <p className="text-xs font-black text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2">
          <cat.icon className={`w-3.5 h-3.5 ${colorMap[cat.color].text}`} />
          {cat.label} — {templates.length} mẫu
        </p>
        <div className="space-y-3">
          {templates.map((t, i) => (
            <div key={i} className="bg-white border border-gray-100 rounded-xl p-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-black ${colorMap[cat.color].bg} ${colorMap[cat.color].text} border`}>#{i + 1}</span>
                  <p className="text-sm font-bold text-gray-800">{t.title}</p>
                </div>
                <CopyBtn text={t.text} />
              </div>
              <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 rounded-lg p-3">{t.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── PAGE ──────────────────────────────────────────────────────────────────────
const TABS = [
  { id: "competitor", label: "Phân tích đối thủ",   icon: Users,        color: "blue",   desc: "So sánh tới 5 shop đối thủ" },
  { id: "adroi",      label: "ROI Quảng cáo",        icon: Megaphone,    color: "purple", desc: "ROAS, CPA, CPC hòa vốn" },
  { id: "inventory",  label: "Tồn kho thông minh",   icon: Package,      color: "green",  desc: "Điểm tái đặt hàng, an toàn kho" },
  { id: "calendar",   label: "Lịch sự kiện sale",    icon: Calendar,     color: "red",    desc: "10/10, 11/11, 12/12, Tết..." },
  { id: "chat",       label: "Mẫu chat CSKH",         icon: MessageCircle, color: "pink",   desc: "30+ template cho 6 tình huống" },
] as const;

type TabId = typeof TABS[number]["id"];

const TAB_COLORS: Record<string, string> = {
  blue:   "bg-blue-600 text-white shadow-blue-200",
  purple: "bg-purple-600 text-white shadow-purple-200",
  green:  "bg-green-600 text-white shadow-green-200",
  red:    "bg-red-500 text-white shadow-red-200",
  pink:   "bg-pink-500 text-white shadow-pink-200",
};

export default function SellerGrowthPage() {
  const [activeTab, setActiveTab] = useState<TabId>("competitor");
  const current = TABS.find(t => t.id === activeTab)!;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-gradient-to-br from-purple-900 via-pink-900 to-orange-900 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center shadow-lg">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black">Công cụ Tăng trưởng cho Seller</h1>
            <p className="text-sm text-white/70">Phân tích đối thủ · ROI quảng cáo · Tồn kho · Lịch sale · Chăm sóc khách hàng</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap mt-4">
          {[
            { icon: Target, label: "5 đối thủ" },
            { icon: BarChart2, label: "ROAS thông minh" },
            { icon: Package, label: "Reorder Point" },
            { icon: Flame, label: "19 sự kiện sale VN" },
            { icon: MessageCircle, label: "30+ chat templates" },
          ].map(item => (
            <div key={item.label} className="flex items-center gap-1.5 bg-white/10 backdrop-blur rounded-lg px-3 py-1.5">
              <item.icon className="w-3.5 h-3.5 text-pink-300" />
              <span className="text-xs text-white/90 font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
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

      {/* Content */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="flex items-center gap-2 text-base font-black text-gray-800 mb-6">
          <current.icon className="w-5 h-5 text-orange-500" />
          {current.label}
          <span className="text-xs font-normal text-gray-400 ml-1">{current.desc}</span>
        </h2>

        {activeTab === "competitor" && <CompetitorAnalysis />}
        {activeTab === "adroi"      && <AdRoiTool />}
        {activeTab === "inventory"  && <InventoryTool />}
        {activeTab === "calendar"   && <CalendarTool />}
        {activeTab === "chat"       && <ChatTemplatesTool />}
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 leading-relaxed">
          Các công cụ này dựa trên dữ liệu nhập tay & best-practice của ngành TMĐT Việt Nam. Để có dữ liệu thực, kết hợp với báo cáo từ Seller Center của các sàn.
        </p>
      </div>
    </div>
  );
}
