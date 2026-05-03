import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Copy, BookOpen, Zap, TrendingUp, Award, Target, ChevronDown, ChevronUp, Star } from "lucide-react";

const FORMULAS = [
  {
    name: "AIDA",
    full: "Attention → Interest → Desire → Action",
    color: "from-blue-500 to-indigo-600",
    badge: "bg-blue-100 text-blue-700",
    emoji: "🎯",
    steps: [
      { key: "A", label: "Attention", desc: "Thu hút sự chú ý ngay câu đầu", example: "🔥 Deal sốc! Giảm 60% chỉ hôm nay!" },
      { key: "I", label: "Interest",  desc: "Tạo sự hứng thú với thông tin giá trị", example: "Sản phẩm này đang bán 120k nhưng qua link mình chỉ 48k sau hoàn tiền." },
      { key: "D", label: "Desire",    desc: "Kích thích mong muốn sở hữu", example: "Hàng chính hãng, đang được 5,000+ người mua trong tuần này." },
      { key: "A", label: "Action",    desc: "Kêu gọi hành động rõ ràng", example: "Click link bio ngay trước khi hết sale! 👇" },
    ],
  },
  {
    name: "PAS",
    full: "Problem → Agitate → Solution",
    color: "from-orange-500 to-rose-600",
    badge: "bg-orange-100 text-orange-700",
    emoji: "💡",
    steps: [
      { key: "P", label: "Problem",  desc: "Nêu vấn đề người dùng đang gặp", example: "Bạn mất hàng triệu tiền mua hàng online mà không nhận được gì cả?" },
      { key: "A", label: "Agitate",  desc: "Làm nỗi đau thêm rõ ràng", example: "Tiền mặt cứ bay đi trong khi bạn bỏ ra hàng chục đơn/tháng…" },
      { key: "S", label: "Solution", desc: "Đưa ra giải pháp (sản phẩm/link của bạn)", example: "Dùng link hoàn tiền của mình, bạn tự động nhận lại 8-15% mỗi đơn!" },
    ],
  },
  {
    name: "FOMO",
    full: "Fear Of Missing Out",
    color: "from-purple-500 to-pink-600",
    badge: "bg-purple-100 text-purple-700",
    emoji: "⏰",
    steps: [
      { key: "S", label: "Scarcity", desc: "Tạo khan hiếm thật hoặc theo thời gian", example: "Chỉ còn 23 sản phẩm trong kho!" },
      { key: "U", label: "Urgency",  desc: "Tạo deadline rõ ràng", example: "Flash sale kết thúc lúc 23:59 hôm nay!" },
      { key: "E", label: "Exclusivity", desc: "Làm cho người dùng cảm thấy đặc biệt", example: "Link hoàn tiền độc quyền — chỉ có trên trang của mình!" },
    ],
  },
  {
    name: "BAB",
    full: "Before → After → Bridge",
    color: "from-green-500 to-teal-600",
    badge: "bg-green-100 text-green-700",
    emoji: "✨",
    steps: [
      { key: "B", label: "Before", desc: "Mô tả tình trạng hiện tại (có vấn đề)", example: "Trước kia da mình bị mụn nhiều, tự ti không dám ra ngoài." },
      { key: "A", label: "After",  desc: "Tương lai lý tưởng sau khi có giải pháp", example: "Sau 3 tuần dùng, da mình sáng hơn hẳn, mụn giảm 80%." },
      { key: "B", label: "Bridge", desc: "Sản phẩm/link là cầu nối giữa 2 trạng thái", example: "Bí quyết chính là [Tên sản phẩm] — link hoàn tiền 12% ở bio!" },
    ],
  },
];

const TIPS_ADVANCED = [
  {
    category: "📱 TikTok / Reels",
    tips: [
      "3 giây đầu quyết định người xem có swipe qua không — mở đầu bằng hook mạnh",
      "Đừng nói 'Link ở bio' vì TikTok đang hạn chế reach các video có câu này — thay bằng 'Bấm vào profile mình'",
      "Video 15-30 giây có tỉ lệ xem lại cao nhất — dẫn đến nhiều reach hơn",
      "Text overlay quan trọng hơn giọng nói vì nhiều người xem không bật sound",
      "Trending sound giúp tăng reach tự nhiên 3-5 lần — chọn sound đang hot",
    ],
  },
  {
    category: "📘 Facebook",
    tips: [
      "Ảnh 4:5 (portrait) chiếm nhiều diện tích feed hơn ảnh vuông — CTR cao hơn",
      "Câu đầu tiên phải khiến người đọc nhấn 'Xem thêm' — không reveal thông tin chính",
      "Đăng vào 19-21h các ngày trong tuần và 11h-13h cuối tuần",
      "Tag 2-3 người bạn trong comment để kích thích comment tự nhiên",
      "Facebook phạt reach nếu link trong post — đặt link vào comment đầu tiên thay vì trong caption",
    ],
  },
  {
    category: "🛒 Shopee Affiliate",
    tips: [
      "Product title tối đa 120 ký tự — đặt từ khóa chính trong 40 ký tự đầu",
      "Ảnh thumbnail sản phẩm quyết định 75% CTR — cần sáng, nền trắng, rõ sản phẩm",
      "Review rating ≥ 4.5 và ≥ 100 reviews sẽ tăng conversion rate lên 3x",
      "Sản phẩm có 'Flash Deal' hoặc 'Shopee Voucher' có commission cao hơn bình thường",
      "Chia sẻ link vào 9:00, 12:00, 20:00 để đón lượt truy cập cao nhất trên Shopee",
    ],
  },
];

const KNOWLEDGE_ARTICLES = [
  {
    icon: "🚀", title: "Bắt đầu kiếm tiền với Affiliate Marketing",
    desc: "Hướng dẫn từng bước từ tạo tài khoản đến nhận tiền thưởng đầu tiên",
    time: "5 phút", badge: "Cơ bản", badgeColor: "bg-green-100 text-green-700",
    content: [
      "Đăng ký tài khoản Seller trên ShopeeCash MMO",
      "Tạo link hoàn tiền cho sản phẩm muốn quảng bá",
      "Chia sẻ link trên mạng xã hội, nhóm chat, story",
      "Người dùng click link & mua hàng → bạn nhận hoa hồng",
      "Hoa hồng về ví sau khi đơn hoàn thành (7-30 ngày)",
      "Rút tiền khi đạt 50,000đ về MoMo/ngân hàng",
    ],
  },
  {
    icon: "💰", title: "Tối đa hóa thu nhập Affiliate",
    desc: "Chiến lược nâng cao để đạt 10-50 triệu/tháng từ affiliate",
    time: "8 phút", badge: "Nâng cao", badgeColor: "bg-blue-100 text-blue-700",
    content: [
      "Tập trung vào ngách sản phẩm có hoa hồng cao (electronics, beauty)",
      "Xây dựng content thường xuyên — ít nhất 1 post/ngày",
      "Tạo nhóm cộng đồng riêng để chia sẻ deal",
      "Kết hợp nhiều kênh: TikTok + Facebook + Zalo cùng lúc",
      "Phân tích số liệu link nào click nhiều nhất để tập trung",
      "Chạy campaign theo mùa sale: 11/11, 12/12, Tết",
    ],
  },
  {
    icon: "📊", title: "Phân tích dữ liệu để tăng doanh thu",
    desc: "Đọc hiểu analytics và tối ưu từng link, từng chiến dịch",
    time: "6 phút", badge: "Trung cấp", badgeColor: "bg-yellow-100 text-yellow-700",
    content: [
      "Theo dõi CTR (Click Through Rate) — tối ưu ≥ 3%",
      "Conversion Rate lý tưởng: 1-3% trên traffic affiliate",
      "AOV (Average Order Value) cao → chọn sản phẩm giá tốt",
      "Tracking theo UTM parameter để biết nguồn traffic nào tốt nhất",
      "Split test 2 caption khác nhau cho cùng 1 link",
      "Xem giờ nào click nhiều để tối ưu giờ đăng bài",
    ],
  },
  {
    icon: "⚖️", title: "Chính sách & Quy định cần biết",
    desc: "Tránh vi phạm chính sách Shopee và SCM để không bị khóa tài khoản",
    time: "4 phút", badge: "Quan trọng", badgeColor: "bg-red-100 text-red-700",
    content: [
      "Không tự click link của bản thân để tăng số liệu",
      "Không chia sẻ link trong các nhóm spam hoặc platform bị cấm",
      "Caption phải trung thực — không phóng đại tính năng sản phẩm",
      "Tuân thủ quy định của từng nền tảng MXH về quảng cáo",
      "Đơn hoàn trả/hủy không được tính hoa hồng",
      "Báo cáo ngay nếu phát hiện bất thường trong số liệu",
    ],
  },
];

export default function SellerKnowledge() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [openFormula, setOpenFormula] = useState<string | null>("AIDA");
  const [openArticle, setOpenArticle] = useState<string | null>(null);
  const [openTip, setOpenTip] = useState<string | null>(null);

  const copyFormula = (formula: typeof FORMULAS[0]) => {
    const text = formula.steps.map(s => `${s.key} - ${s.label}: ${s.desc}\nVD: ${s.example}`).join("\n\n");
    navigator.clipboard.writeText(text);
    toast({ title: `Đã copy công thức ${formula.name}!` });
  };

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-teal-600 flex items-center justify-center shadow-lg">
          <BookOpen className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">Kho Kiến thức Seller</h1>
          <p className="text-sm text-gray-500">Công thức, chiến lược & bí quyết để tăng thu nhập affiliate</p>
        </div>
      </div>

      {/* Content formulas */}
      <div>
        <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-500" />
          Công thức Viết Nội dung
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FORMULAS.map(f => (
            <div key={f.name} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <button
                onClick={() => setOpenFormula(openFormula === f.name ? null : f.name)}
                className="w-full p-5 flex items-center gap-3 text-left hover:bg-gray-50 transition-colors"
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center text-xl shadow-sm shrink-0`}>
                  {f.emoji}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-gray-900">{f.name}</span>
                    <Badge className={`text-[10px] ${f.badge} border-0`}>{f.full.split("→")[0].trim()}</Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{f.full}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={e => { e.stopPropagation(); copyFormula(f); }}
                    className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {openFormula === f.name ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </button>

              {openFormula === f.name && (
                <div className="px-5 pb-5 space-y-3 border-t border-gray-100">
                  {f.steps.map((s, i) => (
                    <div key={i} className="flex gap-3 pt-3">
                      <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${f.color} flex items-center justify-center text-white text-xs font-black shrink-0`}>
                        {s.key}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-800">{s.label}</p>
                        <p className="text-xs text-gray-500">{s.desc}</p>
                        <p className="text-xs text-gray-400 italic mt-1">"{s.example}"</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Knowledge articles */}
      <div>
        <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-blue-500" />
          Bài viết Hướng dẫn
        </h2>
        <div className="space-y-3">
          {KNOWLEDGE_ARTICLES.map(art => (
            <div key={art.title} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <button
                onClick={() => setOpenArticle(openArticle === art.title ? null : art.title)}
                className="w-full p-5 flex items-center gap-4 text-left hover:bg-gray-50 transition-colors"
              >
                <span className="text-2xl shrink-0">{art.icon}</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-800">{art.title}</span>
                    <Badge className={`text-[10px] ${art.badgeColor} border-0`}>{art.badge}</Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{art.desc}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    <span className="text-[10px] text-gray-400">Đọc trong {art.time}</span>
                  </div>
                </div>
                {openArticle === art.title ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
              </button>
              {openArticle === art.title && (
                <div className="px-5 pb-5 border-t border-gray-100 pt-4">
                  <div className="space-y-2">
                    {art.content.map((step, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                        <p className="text-sm text-gray-700">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Advanced tips by platform */}
      <div>
        <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-green-500" />
          Mẹo nâng cao theo nền tảng
        </h2>
        <div className="space-y-3">
          {TIPS_ADVANCED.map(section => (
            <div key={section.category} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <button
                onClick={() => setOpenTip(openTip === section.category ? null : section.category)}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
              >
                <span className="font-bold text-gray-800">{section.category}</span>
                {openTip === section.category ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>
              {openTip === section.category && (
                <div className="px-5 pb-5 border-t border-gray-100 pt-4 space-y-2">
                  {section.tips.map((tip, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <Award className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                      <p className="text-sm text-gray-700">{tip}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
