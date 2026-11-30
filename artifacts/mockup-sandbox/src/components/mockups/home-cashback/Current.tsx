import { Link2, MousePointerClick, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import "./_group.css";

// Extracted from home.tsx, retaining its original layout and padding behavior.
// API effects are replaced with the current response snapshot for isolation.
const data = [
  { rank: 1, displayName: "Nguyễn V. A***", totalLinks: 4, totalClicks: 2, totalCashback: 22800 },
  { rank: 2, displayName: "L***", totalLinks: 7, totalClicks: 1, totalCashback: 110600 },
  { rank: 3, displayName: "Thành v***", totalLinks: 3, totalClicks: 0, totalCashback: 0 },
  { rank: 4, displayName: "Test S***", totalLinks: 1, totalClicks: 0, totalCashback: 0 },
];
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
const RANK_MEDALS = ["🥇", "🥈", "🥉"];

export function Current() {
  // Preserve the original simulated padding only in this baseline comparison.
  const MOCK_EXTRAS = [
    { rank: 2, displayName: "Trần T.B", totalLinks: 47, totalClicks: 892, totalCashback: 2340000 },
    { rank: 3, displayName: "Lê M.C", totalLinks: 31, totalClicks: 645, totalCashback: 1890000 },
    { rank: 4, displayName: "Phạm H.D", totalLinks: 28, totalClicks: 510, totalCashback: 1450000 },
    { rank: 5, displayName: "Hoàng T.E", totalLinks: 22, totalClicks: 430, totalCashback: 1120000 },
    { rank: 6, displayName: "Đặng Q.F", totalLinks: 19, totalClicks: 388, totalCashback: 890000 },
    { rank: 7, displayName: "Bùi T.G", totalLinks: 17, totalClicks: 310, totalCashback: 720000 },
    { rank: 8, displayName: "Ngô T.H", totalLinks: 14, totalClicks: 275, totalCashback: 560000 },
  ];
  const display = [...data, ...MOCK_EXTRAS.filter((_, i) => i >= data.length - 1)].slice(0, 8);
  return (
    <div className="home-cashback-preview bg-white p-6">
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-500 fill-yellow-400" />
          <h2 className="text-xl font-bold">Top Affiliates Tuần Này</h2>
          <Badge variant="outline" className="text-xs text-orange-600 border-orange-200 bg-orange-50">LIVE</Badge>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-2">
          {display.slice(0, 3).map((affiliate) => (
            <div key={affiliate.rank} className={`relative rounded-2xl p-4 text-center border ${
              affiliate.rank === 1 ? "bg-gradient-to-b from-yellow-50 to-amber-50 border-yellow-200 shadow-sm"
                : affiliate.rank === 2 ? "bg-gradient-to-b from-gray-50 to-slate-50 border-gray-200"
                  : "bg-gradient-to-b from-orange-50 to-amber-50/30 border-orange-100"
            }`}>
              <div className="text-2xl mb-1">{RANK_MEDALS[affiliate.rank - 1]}</div>
              <p className="font-bold text-sm text-gray-800">{affiliate.displayName}</p>
              <p className="text-xs text-green-700 font-semibold mt-1">+{formatCurrency(affiliate.totalCashback)}</p>
              <div className="flex items-center justify-center gap-3 mt-2 text-[10px] text-gray-500">
                <span className="flex items-center gap-0.5"><Link2 className="h-3 w-3" />{affiliate.totalLinks} link</span>
                <span className="flex items-center gap-0.5"><MousePointerClick className="h-3 w-3" />{affiliate.totalClicks}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
          {display.slice(3).map((affiliate) => (
            <div key={affiliate.rank} className="flex items-center gap-4 px-4 py-3">
              <span className="w-6 text-center text-sm font-bold text-gray-400">#{affiliate.rank}</span>
              <div className="flex-1">
                <p className="font-medium text-sm text-gray-800">{affiliate.displayName}</p>
                <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                  <span>{affiliate.totalLinks} link</span><span>{affiliate.totalClicks} click</span>
                </div>
              </div>
              <span className="text-sm font-bold text-green-600">+{formatCurrency(affiliate.totalCashback)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
