import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import {
  Calculator, TrendingUp, Lightbulb, HelpCircle, ChevronDown, ChevronUp,
  ExternalLink, BarChart2, Target, Zap, CheckCircle2
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }

const PLATFORMS: Record<string, { rate: number; color: string; label: string }> = {
  shopee:  { rate: 0.12, color: "#EE4D2D", label: "Shopee" },
  lazada:  { rate: 0.10, color: "#0F146D", label: "Lazada" },
  tiktok:  { rate: 0.09, color: "#010101", label: "TikTok Shop" },
};

const TIPS = [
  {
    title: "Chọn sản phẩm bán chạy và tỉ lệ hoàn tiền cao",
    body: "Tập trung vào sản phẩm có tỉ lệ hoàn tiền cao (>10%) và đang được tìm kiếm nhiều. Shopee flash sale, Lazada LazMall thường có tỉ lệ tốt hơn.",
    icon: "🎯",
  },
  {
    title: "Chia sẻ link trong các nhóm cộng đồng",
    body: "Tham gia các group Facebook, Zalo, Telegram về mua sắm, deal giảm giá. Chia sẻ link hoàn tiền của bạn kèm mô tả sản phẩm hấp dẫn.",
    icon: "👥",
  },
  {
    title: "Tạo nội dung review trước khi share link",
    body: "Viết review ngắn về sản phẩm trước khi đăng link. Người dùng tin tưởng hơn khi thấy review thật thay vì chỉ link trần.",
    icon: "✍️",
  },
  {
    title: "Thời điểm đăng link quan trọng",
    body: "Tốt nhất là buổi tối (20h-22h) và cuối tuần. Flash sale 0h hàng tuần, mega sale 10/10, 11/11, 12/12 là những dịp vàng.",
    icon: "⏰",
  },
  {
    title: "Dùng link ngắn và dễ nhớ",
    body: "Khi share trên mạng xã hội, đặt mô tả hấp dẫn cạnh link. Dùng emoji để thu hút ánh nhìn hơn những post thông thường.",
    icon: "🔗",
  },
  {
    title: "Tăng chiều sâu giỏ hàng của người mua",
    body: "Gợi ý người mua mua nhiều sản phẩm cùng một lần để tối đa hóa cashback. Chia sẻ combo sản phẩm liên quan.",
    icon: "🛒",
  },
];

const FAQS = [
  {
    q: "Hoa hồng của tôi được tính như thế nào?",
    a: "Mỗi khi người dùng click link hoàn tiền của bạn và mua hàng thành công, hoa hồng sẽ được tính theo tỉ lệ: Shopee 12%, Lazada 10%, TikTok Shop 9% trên giá trị đơn hàng. Hoa hồng sẽ về ví sau khi đơn hàng được xác nhận hoàn thành (không hoàn trả).",
  },
  {
    q: "Bao lâu thì hoa hồng được xác nhận?",
    a: "Thông thường mất 7-30 ngày để đơn hàng được xác nhận hoàn thành (tùy sàn). Sau khi xác nhận, hoa hồng sẽ chuyển từ trạng thái 'Đang chờ' sang 'Đã xác nhận' trong ví của bạn.",
  },
  {
    q: "Tôi có thể rút tiền khi nào?",
    a: "Bạn có thể rút tiền khi số dư ví đạt tối thiểu 50,000đ. Hỗ trợ rút qua MoMo, ZaloPay, ShopeePay và tài khoản ngân hàng. Thời gian xử lý 1-3 ngày làm việc.",
  },
  {
    q: "Link hoàn tiền có hạn sử dụng không?",
    a: "Link hoàn tiền có hiệu lực trong 30 ngày kể từ ngày tạo. Sau 30 ngày, link vẫn hoạt động nhưng không còn tracking hoa hồng. Bạn nên tạo link mới định kỳ.",
  },
  {
    q: "Tôi có thể share link cho bao nhiêu người?",
    a: "Không giới hạn! Bạn có thể share một link cho nhiều người. Mỗi lần click và mua hàng thành công đều được tính hoa hồng cho bạn.",
  },
  {
    q: "Đơn hàng bị hủy có ảnh hưởng hoa hồng không?",
    a: "Nếu đơn hàng bị hủy trước khi hoàn thành, hoa hồng tương ứng sẽ bị hủy bỏ. Chỉ những đơn hàng đã giao thành công mới được tính hoa hồng.",
  },
];

function CommissionCalculator() {
  const [price, setPrice] = useState("");
  const [platform, setPlatform] = useState("shopee");
  const [qty, setQty] = useState("1");

  const totalPrice = (parseFloat(price) || 0) * (parseInt(qty) || 1);
  const plat = PLATFORMS[platform];
  const cashback = totalPrice * plat.rate;
  const sellerEarns = cashback * 0.3; // platform's cut
  const buyerGets = cashback * 0.7;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Giá sản phẩm (VNĐ)</label>
          <input
            type="number" value={price} onChange={e => setPrice(e.target.value)}
            placeholder="100,000"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
          />
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Sàn thương mại</label>
          <select value={platform} onChange={e => setPlatform(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
            {Object.entries(PLATFORMS).map(([k, v]) => (
              <option key={k} value={k}>{v.label} ({(v.rate * 100).toFixed(0)}%)</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Số lượng sản phẩm</label>
          <input
            type="number" min="1" value={qty} onChange={e => setQty(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
          />
        </div>
      </div>

      {totalPrice > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2">
          <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100">
            <p className="text-[10px] text-orange-600 font-semibold uppercase tracking-wide mb-1">Tổng tiền đơn</p>
            <p className="text-xl font-black text-orange-700">{totalPrice.toLocaleString("vi-VN")}đ</p>
          </div>
          <div className="bg-green-50 rounded-xl p-4 text-center border border-green-100">
            <p className="text-[10px] text-green-600 font-semibold uppercase tracking-wide mb-1">Người mua nhận lại</p>
            <p className="text-xl font-black text-green-700">{buyerGets.toLocaleString("vi-VN")}đ</p>
            <p className="text-[10px] text-green-500 mt-0.5">({(plat.rate * 70).toFixed(1)}% hoàn tiền)</p>
          </div>
          <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
            <p className="text-[10px] text-blue-600 font-semibold uppercase tracking-wide mb-1">Bạn kiếm được</p>
            <p className="text-xl font-black text-blue-700">{sellerEarns.toLocaleString("vi-VN")}đ</p>
            <p className="text-[10px] text-blue-500 mt-0.5">({(plat.rate * 30).toFixed(1)}% hoa hồng)</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PerformanceSummary() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = getToken();
    Promise.all([
      fetch(`${BASE}/api/affiliate/links`, { headers: { Authorization: `Bearer ${t}` } }).then(r => r.ok ? r.json() : []),
      fetch(`${BASE}/api/seller/dashboard`, { headers: { Authorization: `Bearer ${t}` } }).then(r => r.ok ? r.json() : null),
    ]).then(([links, dash]) => {
      const totalClicks = (links as any[]).reduce((s: number, l: any) => s + (l.clickCount ?? 0), 0);
      setData({ links: (links as any[]).length, clicks: totalClicks, dash });
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="h-20 animate-pulse bg-gray-50 rounded-xl" />;

  const stats = [
    { label: "Link đã tạo", value: data?.links ?? 0, icon: "🔗", color: "text-orange-600" },
    { label: "Tổng lượt click", value: data?.clicks ?? 0, icon: "👆", color: "text-blue-600" },
    { label: "Tỉ lệ chuyển đổi", value: data?.links ? `${Math.round((data?.dash?.totalOrders ?? 0) / Math.max(data.clicks, 1) * 100)}%` : "—", icon: "🎯", color: "text-green-600" },
    { label: "Đơn thành công", value: data?.dash?.totalOrders ?? 0, icon: "✅", color: "text-purple-600" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {stats.map(s => (
        <div key={s.label} className="bg-gray-50 rounded-xl p-4 text-center">
          <div className="text-2xl mb-1">{s.icon}</div>
          <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
          <div className="text-[10px] text-gray-400 mt-0.5">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

export default function SellerTools() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"calculator" | "performance" | "tips" | "faq">("calculator");

  const tabs = [
    { id: "calculator", label: "Máy tính hoa hồng", icon: Calculator },
    { id: "performance", label: "Hiệu suất link", icon: BarChart2 },
    { id: "tips", label: "Mẹo tối ưu", icon: Lightbulb },
    { id: "faq", label: "FAQ", icon: HelpCircle },
  ] as const;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black">Công cụ hỗ trợ</h1>
            <p className="text-sm text-white/60">Tối ưu hóa hiệu suất bán hàng của bạn</p>
          </div>
        </div>
      </div>

      {/* Tab nav */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? "bg-orange-500 text-white shadow-md shadow-orange-200"
                : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"
            }`}>
            <tab.icon className="w-4 h-4" />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "calculator" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
            <Calculator className="w-5 h-5 text-orange-500" /> Máy tính hoa hồng & hoàn tiền
          </h2>
          <CommissionCalculator />
          <p className="mt-4 text-xs text-gray-400">
            * Tỉ lệ: Shopee 12%, Lazada 10%, TikTok Shop 9%. Người mua nhận 70% cashback, bạn nhận 30% hoa hồng còn lại. Số liệu mang tính tham khảo.
          </p>
        </div>
      )}

      {activeTab === "performance" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
            <BarChart2 className="w-5 h-5 text-blue-500" /> Hiệu suất link của bạn
          </h2>
          <PerformanceSummary />
          <div className="mt-5 flex gap-3">
            <Link href="/affiliate">
              <button className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 text-white rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors">
                <ExternalLink className="w-4 h-4" /> Tạo link mới
              </button>
            </Link>
            <Link href="/seller">
              <button className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-colors">
                <TrendingUp className="w-4 h-4" /> Xem báo cáo chi tiết
              </button>
            </Link>
          </div>
        </div>
      )}

      {activeTab === "tips" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-yellow-500" /> 6 mẹo tối ưu hóa doanh thu
            </h2>
          </div>
          <div className="divide-y divide-gray-50">
            {TIPS.map((tip, i) => (
              <div key={i} className="px-6 py-4 flex items-start gap-4">
                <span className="text-2xl shrink-0 mt-0.5">{tip.icon}</span>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-black text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded-md">#{i + 1}</span>
                    <h3 className="text-sm font-bold text-gray-800">{tip.title}</h3>
                  </div>
                  <p className="text-sm text-gray-500 leading-relaxed">{tip.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "faq" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-purple-500" /> Câu hỏi thường gặp
            </h2>
          </div>
          <div className="divide-y divide-gray-50">
            {FAQS.map((faq, i) => (
              <div key={i}>
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full px-6 py-4 flex items-start justify-between gap-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="text-sm font-semibold text-gray-800 leading-snug">{faq.q}</span>
                  {openFaq === i ? <ChevronUp className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />}
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-4">
                    <p className="text-sm text-gray-600 leading-relaxed bg-orange-50 rounded-xl p-4">{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/affiliate">
          <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3 hover:shadow-md hover:border-orange-200 transition-all cursor-pointer group">
            <div className="w-9 h-9 rounded-xl bg-orange-50 flex items-center justify-center group-hover:bg-orange-100 transition-colors">
              <ExternalLink className="w-4 h-4 text-orange-500" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800">Tạo link hoàn tiền</p>
              <p className="text-[10px] text-gray-400">Shopee, Lazada, TikTok</p>
            </div>
          </div>
        </Link>
        <Link href="/seller/campaigns">
          <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3 hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group">
            <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
              <Target className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800">Quản lý chiến dịch</p>
              <p className="text-[10px] text-gray-400">Tạo & theo dõi campaign</p>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
