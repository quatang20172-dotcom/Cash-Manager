import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import {
  Calculator, TrendingUp, Lightbulb, HelpCircle, ChevronDown, ChevronUp,
  ExternalLink, BarChart2, Target, Zap, CheckCircle2, Hash, Tag, ClipboardList,
  MessageSquare, Flame, Copy, Check, DollarSign, ShoppingBag, Star
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function getToken() { return localStorage.getItem("token"); }

const PLATFORMS: Record<string, { rate: number; color: string; label: string }> = {
  shopee:  { rate: 0.12, color: "#EE4D2D", label: "Shopee" },
  lazada:  { rate: 0.10, color: "#0F146D", label: "Lazada" },
  tiktok:  { rate: 0.09, color: "#010101", label: "TikTok Shop" },
};

// ── HASHTAG DATA ─────────────────────────────────────────────────────────────
const HASHTAG_DB: Record<string, Record<string, string[]>> = {
  tiktok: {
    "Thời trang": ["#thoitrang", "#fashion", "#ootd", "#streetwear", "#outfit", "#trending", "#thoitrangnu", "#thoitrangnam", "#style", "#fashiontiktok", "#viral", "#xuhuong"],
    "Điện tử": ["#dientử", "#congnghe", "#tech", "#smartphone", "#gadget", "#review", "#unboxing", "#techvietnam", "#apple", "#samsung", "#iphone", "#laptop"],
    "Mỹ phẩm": ["#mypham", "#beauty", "#skincare", "#makeup", "#beautytips", "#glow", "#skincareroutine", "#beautyreview", "#duongda", "#chamsocda", "#trangdiem"],
    "Gia dụng": "#giadung #homegoods #homeshopping #nhatruong #dofurniture #homedecor #kitchen #dogia #noidung #homelife".split(" "),
    "Thực phẩm": "#thucpham #food #foodtiktok #healthy #anuong #homecooking #recipe #nutrition #cleaneating #monfood #viet".split(" "),
    "Thể thao": "#thethao #sport #fitness #gym #workout #training #running #yoga #gymlife #sportvietnam #health".split(" "),
    "Sách / Văn phòng": "#sach #book #booktok #study #stationery #vietreads #reading #sachviet #education #hocsinh".split(" "),
    "Mẹ & Bé": "#membe #babyproduct #momlife #baby #kids #childcare #diapers #toddler #momtiktok #mamabear".split(" "),
  },
  facebook: {
    "Thời trang": ["#thoitrang", "#muahang", "#muahanghangday", "#sale", "#fashionvietnam", "#ootd", "#outfit", "#order", "#shopnow", "#fashionblogger"],
    "Điện tử": ["#congnghe", "#dientuvietnam", "#tech", "#sale", "#khuyenmai", "#dealxin", "#chinh_hang", "#muahangnhanh", "#review"],
    "Mỹ phẩm": ["#myphamchinh", "#skincare", "#beauty", "#beautyhaul", "#duongda", "#thubamypham", "#reviewmypham", "#muamypham"],
    "Gia dụng": "#giadung #muahang #sale #khuyenmai #dogia #homeshopping #nhadep #dosgiadung".split(" "),
    "Thực phẩm": "#thucpham #healthyfood #ancungkhoe #thucphamsach #organic #vietnam".split(" "),
    "Thể thao": "#thethao #sport #fitness #dothe #gymwear #sportviet #chaysang".split(" "),
    "Sách / Văn phòng": "#sach #vanhoc #sachhayvietnam #bookshop #docmoisach".split(" "),
    "Mẹ & Bé": "#membe #babycare #treemde #motherhood #congti #treem".split(" "),
  },
  instagram: {
    "Thời trang": ["#fashion", "#ootd", "#streetstyle", "#outfitoftheday", "#fashionblogger", "#style", "#instafashion", "#trending", "#lookbook"],
    "Điện tử": ["#tech", "#gadget", "#techreview", "#technology", "#unboxing", "#smartphone", "#techphotography"],
    "Mỹ phẩm": ["#skincare", "#beauty", "#makeup", "#glowup", "#beautyreview", "#skincarerutine", "#cosmetics", "#beautyblogger"],
    "Gia dụng": "#homedecor #homegoods #interiordesign #homeliving #homeshopping".split(" "),
    "Thực phẩm": "#foodie #foodphotography #healthyfood #mealprep #instafood #nutrition".split(" "),
    "Thể thao": "#fitness #gym #workout #fitlife #gymlife #sport #training".split(" "),
    "Sách / Văn phòng": "#bookstagram #booklover #reading #instabook #bookish".split(" "),
    "Mẹ & Bé": "#momlife #baby #newborn #parenting #kidslife #toddler".split(" "),
  },
};

const CATEGORIES = Object.keys(HASHTAG_DB.tiktok);

// ── REVIEW REPLY TEMPLATES ───────────────────────────────────────────────────
const REVIEW_TEMPLATES: Record<number, { label: string; emoji: string; templates: string[] }> = {
  5: {
    label: "5 sao — Tuyệt vời", emoji: "⭐⭐⭐⭐⭐",
    templates: [
      "Cảm ơn [TÊN KHÁCH] rất nhiều vì đánh giá 5 sao! 🥰 Shop rất vui khi sản phẩm đáp ứng được kỳ vọng của bạn. Hẹn gặp lại bạn trong lần mua sắm tiếp theo nhé!",
      "Wow, cảm ơn bạn [TÊN KHÁCH] đã yêu thích sản phẩm! ❤️ Đánh giá này là động lực lớn với shop. Bạn nhớ theo dõi shop để không bỏ lỡ ưu đãi độc quyền nhé!",
      "Shop nhận được đánh giá của [TÊN KHÁCH] và rất biết ơn! 🙏 Chúc bạn dùng sản phẩm thật vui. Lần sau mua hàng hãy để lại đánh giá thêm nhé — shop tặng voucher đặc biệt!",
    ],
  },
  4: {
    label: "4 sao — Hài lòng", emoji: "⭐⭐⭐⭐",
    templates: [
      "Cảm ơn [TÊN KHÁCH] đã đánh giá! 😊 Shop rất vui vì bạn hài lòng. Nếu có điểm nào chưa ưng ý, bạn chat trực tiếp để shop hỗ trợ ngay nhé!",
      "Cảm ơn bạn [TÊN KHÁCH]! 🌟 Shop ghi nhận ý kiến và sẽ cố gắng cải thiện hơn trong những lần sau. Hẹn gặp lại bạn sớm!",
    ],
  },
  3: {
    label: "3 sao — Bình thường", emoji: "⭐⭐⭐",
    templates: [
      "Cảm ơn [TÊN KHÁCH] đã phản hồi! 🙏 Shop rất mong muốn được hiểu thêm để cải thiện. Bạn có thể chat với shop để nói rõ hơn về trải nghiệm không? Shop sẽ hỗ trợ ngay!",
      "Cảm ơn bạn [TÊN KHÁCH] đã chia sẻ! Shop tiếp thu và sẽ cố gắng cải thiện. Nếu sản phẩm có vấn đề gì, bạn nhắn shop để được đổi/bảo hành miễn phí nhé! 💪",
    ],
  },
  2: {
    label: "2 sao — Không hài lòng", emoji: "⭐⭐",
    templates: [
      "Shop rất tiếc vì trải nghiệm của [TÊN KHÁCH] chưa tốt 😔. Bạn chat ngay với shop để được hỗ trợ đổi hàng / hoàn tiền trong 7 ngày theo chính sách shop nhé. Shop cam kết giải quyết trong 24h!",
      "Xin lỗi [TÊN KHÁCH] vì sự bất tiện! 🙏 Shop mong bạn cho shop cơ hội được khắc phục. Hãy nhắn tin để shop xử lý nhanh nhất có thể. Sự hài lòng của bạn là ưu tiên hàng đầu!",
    ],
  },
  1: {
    label: "1 sao — Rất tệ", emoji: "⭐",
    templates: [
      "Shop thành thật xin lỗi [TÊN KHÁCH] vì trải nghiệm không tốt 😢. Điều này hoàn toàn không phải tiêu chuẩn của shop. Bạn vui lòng liên hệ ngay để shop hoàn tiền 100% hoặc gửi sản phẩm thay thế. Shop cam kết xử lý trong 12h!",
      "Shop nhận thấy đánh giá của [TÊN KHÁCH] và rất áy náy về điều này 😔. Shop mong bạn chat trực tiếp — chúng tôi sẽ ưu tiên xử lý ngay và có thêm ưu đãi bù đắp cho bạn. Cảm ơn bạn đã phản hồi!",
    ],
  },
};

// ── PLATFORM CHECKLISTS ──────────────────────────────────────────────────────
const CHECKLISTS: Record<string, { title: string; color: string; bg: string; items: { group: string; checks: string[] }[] }> = {
  shopee: {
    title: "Shopee", color: "text-orange-600", bg: "bg-orange-50",
    items: [
      { group: "Hình ảnh", checks: ["Tối thiểu 3 ảnh, tối đa 9 ảnh", "Ảnh đầu nền trắng, kích thước ≥ 500×500px", "Có ảnh infographic/size chart nếu cần", "Video sản phẩm (tùy chọn nhưng tăng tỷ lệ chuyển đổi)"] },
      { group: "Tên sản phẩm", checks: ["Dài 20–120 ký tự", "Chứa tên ngành hàng + đặc tính + thương hiệu", "Không dùng ký tự đặc biệt !, @, #..."] },
      { group: "Mô tả", checks: ["Tối thiểu 100 ký tự, khuyến nghị >500 ký tự", "Liệt kê thông số kỹ thuật rõ ràng", "Có bảo hành/đổi trả nếu áp dụng", "Thêm hướng dẫn sử dụng, FAQ"] },
      { group: "Phân loại & Giá", checks: ["Cài đúng ngành hàng cấp 3", "Điền đầy đủ biến thể (màu sắc, kích thước)", "Giá nhập kho (giá gốc) > giá bán để hiển thị giá gạch", "Thiết lập khuyến mãi flash sale nếu có"] },
      { group: "Vận chuyển", checks: ["Nhập đúng cân nặng & kích thước kiện hàng", "Bật các đơn vị vận chuyển phổ biến (SPX, J&T, GHN)", "Hỗ trợ Shopee Express nếu đủ điều kiện"] },
    ],
  },
  lazada: {
    title: "Lazada", color: "text-blue-700", bg: "bg-blue-50",
    items: [
      { group: "Hình ảnh", checks: ["Tối thiểu 1 ảnh, khuyến nghị 5-8 ảnh", "Ảnh chính nền trắng thuần, 800×800px trở lên", "Không watermark trên ảnh chính"] },
      { group: "Tên sản phẩm", checks: ["Dài 2–255 ký tự (tiếng Việt)", "Bao gồm: Thương hiệu + Model + Tính năng chính", "Không dùng từ viết tắt khó hiểu"] },
      { group: "Mô tả", checks: ["Dài tối thiểu 100 ký tự", "Có Highlight (điểm nổi bật) lên đến 5 điểm", "Khai báo đúng xuất xứ hàng hóa", "Thông tin bảo hành rõ ràng"] },
      { group: "Thuộc tính & SKU", checks: ["Điền đủ thuộc tính bắt buộc theo ngành hàng", "Thiết lập SKU cho từng biến thể", "Cập nhật tồn kho chính xác"] },
      { group: "Vận chuyển", checks: ["Nhập khối lượng và kích thước chuẩn", "Đăng ký Lazada Logistics nếu có thể", "Cài đặt thời gian xử lý đơn hàng (handling time)"] },
    ],
  },
  tiktok: {
    title: "TikTok Shop", color: "text-gray-900", bg: "bg-gray-50",
    items: [
      { group: "Video sản phẩm", checks: ["Hook trong 3 giây đầu tiên (câu hỏi/tình huống/số liệu)", "Thời lượng 30s–3 phút tối ưu", "Caption có hashtag liên quan (5-10 hashtag)", "Thêm CTA rõ ràng cuối video ('Link mua ở bio')", "Bật nhạc trending phù hợp nội dung"] },
      { group: "Tên & Mô tả sản phẩm", checks: ["Tên ngắn gọn, dễ nhớ (tối đa 255 ký tự)", "Mô tả tối thiểu 100 ký tự", "Thêm từ khóa tìm kiếm TikTok Shop"] },
      { group: "Hình ảnh", checks: ["Ảnh chính vuông hoặc dọc (4:5)", "Tối thiểu 1 ảnh, khuyến nghị 5 ảnh", "Ảnh rõ nét, không blur"] },
      { group: "Live & Affiliate", checks: ["Bật TikTok Shop Affiliate nếu đủ điều kiện", "Chuẩn bị script live (hook → demo → CTA → offer)", "Thiết lập flash voucher cho phiên live"] },
      { group: "Vận chuyển", checks: ["Liên kết kho hàng đúng địa chỉ", "Cài đặt đơn vị vận chuyển J&T / GHTK / GHN", "Thời gian giao hàng ≤ 3 ngày để tăng ranking"] },
    ],
  },
};

// ── TIPS DATA ─────────────────────────────────────────────────────────────────
const TIPS = [
  { title: "Chọn sản phẩm bán chạy và tỉ lệ hoàn tiền cao", body: "Tập trung vào sản phẩm có tỉ lệ hoàn tiền cao (>10%) và đang được tìm kiếm nhiều. Shopee flash sale, Lazada LazMall thường có tỉ lệ tốt hơn.", icon: "🎯" },
  { title: "Chia sẻ link trong các nhóm cộng đồng", body: "Tham gia các group Facebook, Zalo, Telegram về mua sắm, deal giảm giá. Chia sẻ link hoàn tiền của bạn kèm mô tả sản phẩm hấp dẫn.", icon: "👥" },
  { title: "Tạo nội dung review trước khi share link", body: "Viết review ngắn về sản phẩm trước khi đăng link. Người dùng tin tưởng hơn khi thấy review thật thay vì chỉ link trần.", icon: "✍️" },
  { title: "Thời điểm đăng link quan trọng", body: "Tốt nhất là buổi tối (20h-22h) và cuối tuần. Flash sale 0h hàng tuần, mega sale 10/10, 11/11, 12/12 là những dịp vàng.", icon: "⏰" },
  { title: "Dùng link ngắn và dễ nhớ", body: "Khi share trên mạng xã hội, đặt mô tả hấp dẫn cạnh link. Dùng emoji để thu hút ánh nhìn hơn những post thông thường.", icon: "🔗" },
  { title: "Tăng chiều sâu giỏ hàng của người mua", body: "Gợi ý người mua mua nhiều sản phẩm cùng một lần để tối đa hóa cashback. Chia sẻ combo sản phẩm liên quan.", icon: "🛒" },
];

const FAQS = [
  { q: "Hoa hồng của tôi được tính như thế nào?", a: "Mỗi khi người dùng click link hoàn tiền của bạn và mua hàng thành công, hoa hồng sẽ được tính theo tỉ lệ: Shopee 12%, Lazada 10%, TikTok Shop 9% trên giá trị đơn hàng. Hoa hồng sẽ về ví sau khi đơn hàng được xác nhận hoàn thành (không hoàn trả)." },
  { q: "Bao lâu thì hoa hồng được xác nhận?", a: "Thông thường mất 7-30 ngày để đơn hàng được xác nhận hoàn thành (tùy sàn). Sau khi xác nhận, hoa hồng sẽ chuyển từ trạng thái 'Đang chờ' sang 'Đã xác nhận' trong ví của bạn." },
  { q: "Tôi có thể rút tiền khi nào?", a: "Bạn có thể rút tiền khi số dư ví đạt tối thiểu 50,000đ. Hỗ trợ rút qua MoMo, ZaloPay, ShopeePay và tài khoản ngân hàng. Thời gian xử lý 1-3 ngày làm việc." },
  { q: "Link hoàn tiền có hạn sử dụng không?", a: "Link hoàn tiền có hiệu lực trong 30 ngày kể từ ngày tạo. Sau 30 ngày, link vẫn hoạt động nhưng không còn tracking hoa hồng. Bạn nên tạo link mới định kỳ." },
  { q: "Tôi có thể share link cho bao nhiêu người?", a: "Không giới hạn! Bạn có thể share một link cho nhiều người. Mỗi lần click và mua hàng thành công đều được tính hoa hồng cho bạn." },
  { q: "Đơn hàng bị hủy có ảnh hưởng hoa hồng không?", a: "Nếu đơn hàng bị hủy trước khi hoàn thành, hoa hồng tương ứng sẽ bị hủy bỏ. Chỉ những đơn hàng đã giao thành công mới được tính hoa hồng." },
];

// ── PLATFORM FEE DATA ─────────────────────────────────────────────────────────
const PLATFORM_FEES: Record<string, { commission: number; payment: number; label: string }> = {
  shopee:  { commission: 3.0, payment: 2.0, label: "Shopee" },
  lazada:  { commission: 4.0, payment: 2.0, label: "Lazada" },
  tiktok:  { commission: 2.0, payment: 2.0, label: "TikTok Shop" },
  other:   { commission: 0,   payment: 0,   label: "Khác" },
};

// ── COMPONENTS ────────────────────────────────────────────────────────────────

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button onClick={copy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-semibold transition-colors">
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? "Đã copy!" : label}
    </button>
  );
}

function CommissionCalculator() {
  const [price, setPrice] = useState("");
  const [platform, setPlatform] = useState("shopee");
  const [qty, setQty] = useState("1");

  const totalPrice = (parseFloat(price) || 0) * (parseInt(qty) || 1);
  const plat = PLATFORMS[platform];
  const cashback = totalPrice * plat.rate;
  const sellerEarns = cashback * 0.3;
  const buyerGets = cashback * 0.7;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Giá sản phẩm (VNĐ)</label>
          <input type="number" value={price} onChange={e => setPrice(e.target.value)} placeholder="100,000"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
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
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Số lượng</label>
          <input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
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

function ProfitCalculator() {
  const [cost, setCost] = useState("");
  const [ship, setShip] = useState("30000");
  const [margin, setMargin] = useState("20");
  const [platform, setPlatform] = useState("shopee");
  const [flashPct, setFlashPct] = useState("");

  const costN = parseFloat(cost) || 0;
  const shipN = parseFloat(ship) || 0;
  const marginN = parseFloat(margin) || 0;
  const plat = PLATFORM_FEES[platform];
  const totalFeeRate = (plat.commission + plat.payment) / 100;

  const minSell = costN > 0
    ? Math.ceil((costN + shipN) / (1 - totalFeeRate - marginN / 100) / 1000) * 1000
    : 0;
  const netProfit = minSell - costN - shipN - minSell * totalFeeRate;
  const actualMargin = minSell > 0 ? (netProfit / minSell) * 100 : 0;

  const flashPrice = flashPct ? Math.round(minSell * (1 - parseFloat(flashPct) / 100) / 1000) * 1000 : 0;
  const flashProfit = flashPrice - costN - shipN - flashPrice * totalFeeRate;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Giá vốn / nhập hàng (VNĐ)</label>
          <input type="number" value={cost} onChange={e => setCost(e.target.value)} placeholder="50,000"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Phí ship / đóng gói (VNĐ)</label>
          <input type="number" value={ship} onChange={e => setShip(e.target.value)} placeholder="30,000"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Sàn bán</label>
          <select value={platform} onChange={e => setPlatform(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
            {Object.entries(PLATFORM_FEES).map(([k, v]) => (
              <option key={k} value={k}>{v.label}{k !== "other" ? ` (phí ${v.commission + v.payment}%)` : ""}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block font-medium">Biên lợi nhuận mong muốn (%)</label>
          <input type="number" value={margin} onChange={e => setMargin(e.target.value)} placeholder="20"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
        </div>
      </div>

      {minSell > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-orange-50 rounded-xl p-4 text-center border border-orange-100 col-span-2 sm:col-span-1">
            <p className="text-[10px] text-orange-600 font-semibold uppercase mb-1">Giá bán tối thiểu</p>
            <p className="text-2xl font-black text-orange-700">{minSell.toLocaleString("vi-VN")}đ</p>
          </div>
          <div className="bg-green-50 rounded-xl p-4 text-center border border-green-100">
            <p className="text-[10px] text-green-600 font-semibold uppercase mb-1">Lợi nhuận/đơn</p>
            <p className="text-xl font-black text-green-700">{Math.round(netProfit).toLocaleString("vi-VN")}đ</p>
          </div>
          <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
            <p className="text-[10px] text-blue-600 font-semibold uppercase mb-1">Biên thực tế</p>
            <p className="text-xl font-black text-blue-700">{actualMargin.toFixed(1)}%</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100">
            <p className="text-[10px] text-gray-500 font-semibold uppercase mb-1">Phí sàn</p>
            <p className="text-xl font-black text-gray-700">{Math.round(minSell * totalFeeRate).toLocaleString("vi-VN")}đ</p>
            <p className="text-[10px] text-gray-400">{((plat.commission + plat.payment))}%</p>
          </div>
        </div>
      )}

      {minSell > 0 && (
        <div className="bg-white border border-dashed border-orange-200 rounded-xl p-4">
          <p className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2"><Flame className="w-4 h-4 text-orange-500" /> Mô phỏng Flash Sale</p>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <label className="text-xs text-gray-500 mb-1 block">Giảm bao nhiêu % (Flash Sale)</label>
              <input type="number" value={flashPct} onChange={e => setFlashPct(e.target.value)} placeholder="20"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
            </div>
            {flashPrice > 0 && (
              <div className="flex gap-3 mt-4">
                <div className="text-center">
                  <p className="text-[10px] text-gray-400">Giá flash</p>
                  <p className="text-lg font-black text-orange-600">{flashPrice.toLocaleString("vi-VN")}đ</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-gray-400">Lãi/đơn</p>
                  <p className={`text-lg font-black ${flashProfit < 0 ? "text-red-500" : "text-green-600"}`}>
                    {flashProfit < 0 ? "−" : "+"}{Math.abs(Math.round(flashProfit)).toLocaleString("vi-VN")}đ
                  </p>
                </div>
              </div>
            )}
          </div>
          {flashProfit < 0 && flashPrice > 0 && (
            <p className="mt-2 text-xs text-red-500 font-semibold">⚠️ Giá flash sale này đang lỗ! Hãy tăng giá bán gốc hoặc giảm tỷ lệ flash.</p>
          )}
        </div>
      )}
    </div>
  );
}

function HashtagGenerator() {
  const [platform, setPlatform] = useState<"tiktok" | "facebook" | "instagram">("tiktok");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const hashtags = HASHTAG_DB[platform]?.[category] ?? [];

  const toggle = (tag: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(tag) ? next.delete(tag) : next.add(tag);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(hashtags));
  const clearAll = () => setSelected(new Set());
  const copySelected = () => {
    const text = Array.from(selected).join(" ");
    navigator.clipboard.writeText(text);
  };

  const PLAT_TABS = [
    { id: "tiktok", label: "TikTok", color: "bg-gray-900 text-white", inactive: "border border-gray-200 text-gray-700" },
    { id: "facebook", label: "Facebook", color: "bg-blue-600 text-white", inactive: "border border-gray-200 text-gray-700" },
    { id: "instagram", label: "Instagram", color: "bg-gradient-to-r from-purple-500 to-pink-500 text-white", inactive: "border border-gray-200 text-gray-700" },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Platform tabs */}
      <div className="flex gap-2 flex-wrap">
        {PLAT_TABS.map(p => (
          <button key={p.id} onClick={() => { setPlatform(p.id); setSelected(new Set()); }}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${platform === p.id ? p.color : p.inactive}`}>
            {p.label}
          </button>
        ))}
      </div>

      {/* Category select */}
      <div>
        <label className="text-xs text-gray-500 mb-1.5 block font-medium">Ngành hàng</label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map(cat => (
            <button key={cat} onClick={() => { setCategory(cat); setSelected(new Set()); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${category === cat ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Hashtag list */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-bold text-gray-700">{hashtags.length} hashtag gợi ý — click để chọn</p>
          <div className="flex items-center gap-2">
            <button onClick={selectAll} className="text-xs text-orange-600 hover:underline font-semibold">Chọn tất cả</button>
            <span className="text-gray-300">|</span>
            <button onClick={clearAll} className="text-xs text-gray-400 hover:underline">Bỏ chọn</button>
            {selected.size > 0 && (
              <>
                <span className="text-gray-300">|</span>
                <CopyButton text={Array.from(selected).join(" ")} label={`Copy ${selected.size}`} />
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {hashtags.map(tag => (
            <button key={tag} onClick={() => toggle(tag)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-all ${
                selected.has(tag)
                  ? "bg-orange-500 text-white border-orange-500 shadow-sm"
                  : "bg-white border-gray-200 text-gray-600 hover:border-orange-300"
              }`}>
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Selected result */}
      {selected.size > 0 && (
        <div className="bg-orange-50 border border-orange-100 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-orange-700">{selected.size} hashtag đã chọn</p>
            <CopyButton text={Array.from(selected).join(" ")} label="Copy tất cả" />
          </div>
          <p className="text-sm text-gray-700 break-all leading-relaxed">{Array.from(selected).join(" ")}</p>
        </div>
      )}
    </div>
  );
}

function PlatformChecklist() {
  const [platform, setPlatform] = useState<"shopee" | "lazada" | "tiktok">("shopee");
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const checklist = CHECKLISTS[platform];
  const allItems = checklist.items.flatMap(g => g.checks);
  const doneCount = allItems.filter(c => checked[`${platform}::${c}`]).length;
  const pct = allItems.length > 0 ? Math.round((doneCount / allItems.length) * 100) : 0;

  const toggle = (key: string) => setChecked(prev => ({ ...prev, [key]: !prev[key] }));
  const reset = () => {
    const next = { ...checked };
    allItems.forEach(c => { next[`${platform}::${c}`] = false; });
    setChecked(next);
  };

  return (
    <div className="space-y-5">
      {/* Platform tabs */}
      <div className="flex gap-2">
        {(["shopee", "lazada", "tiktok"] as const).map(p => (
          <button key={p} onClick={() => setPlatform(p)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              platform === p
                ? p === "shopee" ? "bg-orange-500 text-white" : p === "lazada" ? "bg-blue-600 text-white" : "bg-gray-900 text-white"
                : "border border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}>
            {CHECKLISTS[p].title}
          </button>
        ))}
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-bold text-gray-700">{doneCount}/{allItems.length} mục hoàn thành</span>
          <div className="flex items-center gap-3">
            <span className={`text-sm font-black ${pct === 100 ? "text-green-600" : "text-orange-600"}`}>{pct}%</span>
            <button onClick={reset} className="text-xs text-gray-400 hover:text-red-500 hover:underline">Reset</button>
          </div>
        </div>
        <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-500 ${pct === 100 ? "bg-green-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} />
        </div>
        {pct === 100 && <p className="text-xs text-green-600 font-semibold mt-1.5">✅ Sản phẩm sẵn sàng đăng bán!</p>}
      </div>

      {/* Groups */}
      <div className="space-y-4">
        {checklist.items.map((group) => (
          <div key={group.group} className={`rounded-xl overflow-hidden border ${platform === "shopee" ? "border-orange-100" : platform === "lazada" ? "border-blue-100" : "border-gray-200"}`}>
            <div className={`px-4 py-2.5 ${checklist.bg}`}>
              <p className={`text-xs font-black uppercase tracking-wide ${checklist.color}`}>{group.group}</p>
            </div>
            <div className="divide-y divide-gray-50">
              {group.checks.map((item) => {
                const key = `${platform}::${item}`;
                const done = !!checked[key];
                return (
                  <div key={item} onClick={() => toggle(key)}
                    className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors select-none">
                    <div className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${done ? "bg-green-500 border-green-500" : "border-gray-300"}`}>
                      {done && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <span className={`text-sm leading-relaxed ${done ? "line-through text-gray-400" : "text-gray-700"}`}>{item}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReviewReply() {
  const [stars, setStars] = useState(5);
  const [templateIdx, setTemplateIdx] = useState(0);
  const [name, setName] = useState("");

  const tpl = REVIEW_TEMPLATES[stars];
  const templates = tpl.templates;
  const raw = templates[templateIdx] ?? "";
  const filled = name ? raw.replace(/\[TÊN KHÁCH\]/g, name) : raw;

  return (
    <div className="space-y-5">
      {/* Star selector */}
      <div>
        <label className="text-xs text-gray-500 mb-2 block font-medium">Chọn số sao đánh giá cần trả lời</label>
        <div className="flex gap-2 flex-wrap">
          {([5, 4, 3, 2, 1] as const).map(s => (
            <button key={s} onClick={() => { setStars(s); setTemplateIdx(0); }}
              className={`px-3 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-1 ${
                stars === s ? "bg-orange-500 text-white shadow-md" : "border border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}>
              <Star className="w-3.5 h-3.5" /> {REVIEW_TEMPLATES[s].label.split(" — ")[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 bg-yellow-50 border border-yellow-100 rounded-xl px-4 py-2">
        <span className="text-lg">{tpl.emoji}</span>
        <span className="text-sm font-bold text-yellow-800">{tpl.label}</span>
      </div>

      {/* Name input */}
      <div>
        <label className="text-xs text-gray-500 mb-1.5 block font-medium">Tên khách hàng (tùy chọn — để tạo phản hồi cá nhân hóa)</label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="VD: Lan Anh"
          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 max-w-xs" />
      </div>

      {/* Templates */}
      <div className="space-y-3">
        <p className="text-xs text-gray-500 font-medium">{templates.length} mẫu phản hồi — click để chọn</p>
        {templates.map((t, i) => {
          const display = name ? t.replace(/\[TÊN KHÁCH\]/g, name) : t;
          return (
            <div key={i} onClick={() => setTemplateIdx(i)}
              className={`border rounded-xl p-4 cursor-pointer transition-all ${templateIdx === i ? "border-orange-400 bg-orange-50" : "border-gray-100 hover:border-orange-200 bg-white"}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-gray-700 leading-relaxed">{display}</p>
                {templateIdx === i && <Check className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Copy area */}
      <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-bold text-gray-600">Phản hồi đã chọn</p>
          <CopyButton text={filled} label="Copy phản hồi" />
        </div>
        <p className="text-sm text-gray-700 leading-relaxed">{filled}</p>
      </div>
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

// ── PAGE ──────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "profit",    label: "Tính giá bán",       icon: DollarSign,    group: "sell" },
  { id: "hashtag",  label: "Hashtag",              icon: Hash,          group: "sell" },
  { id: "checklist",label: "Checklist đăng sản phẩm", icon: ClipboardList, group: "sell" },
  { id: "review",   label: "Trả lời Review",       icon: MessageSquare, group: "sell" },
  { id: "calculator",label: "Máy tính hoa hồng",  icon: Calculator,    group: "affiliate" },
  { id: "performance",label: "Hiệu suất link",    icon: BarChart2,     group: "affiliate" },
  { id: "tips",     label: "Mẹo tối ưu",           icon: Lightbulb,     group: "affiliate" },
  { id: "faq",      label: "FAQ",                  icon: HelpCircle,    group: "affiliate" },
] as const;

type TabId = typeof TABS[number]["id"];

export default function SellerTools() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("profit");

  const sellTabs = TABS.filter(t => t.group === "sell");
  const affiliateTabs = TABS.filter(t => t.group === "affiliate");

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black">Công cụ hỗ trợ Seller</h1>
            <p className="text-sm text-white/60">Tính giá · Hashtag · Checklist · Trả lời review · Phân tích</p>
          </div>
        </div>
      </div>

      {/* Section: Bán hàng */}
      <div>
        <p className="text-[11px] font-black text-orange-500 uppercase tracking-widest mb-2 pl-1">🛒 Công cụ Bán hàng & Social</p>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {sellTabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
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
      </div>

      {/* Section: Affiliate */}
      <div>
        <p className="text-[11px] font-black text-blue-500 uppercase tracking-widest mb-2 pl-1">💰 Công cụ Affiliate & Hoa hồng</p>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {affiliateTabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white shadow-md shadow-blue-200"
                  : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"
              }`}>
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        {activeTab === "profit" && (
          <>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <DollarSign className="w-5 h-5 text-orange-500" /> Máy tính Giá Bán & Lợi nhuận
            </h2>
            <ProfitCalculator />
            <p className="mt-4 text-xs text-gray-400">* Phí sàn tham khảo: Shopee 5%, Lazada 6%, TikTok Shop 4% (commission + payment). Phí thực tế tùy danh mục và gói bán hàng.</p>
          </>
        )}

        {activeTab === "hashtag" && (
          <>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <Hash className="w-5 h-5 text-purple-500" /> Hashtag Generator — TikTok · Facebook · Instagram
            </h2>
            <HashtagGenerator />
          </>
        )}

        {activeTab === "checklist" && (
          <>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <ClipboardList className="w-5 h-5 text-green-500" /> Checklist Đăng sản phẩm theo sàn
            </h2>
            <PlatformChecklist />
          </>
        )}

        {activeTab === "review" && (
          <>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <MessageSquare className="w-5 h-5 text-blue-500" /> Template Trả lời Đánh giá Khách hàng
            </h2>
            <ReviewReply />
          </>
        )}

        {activeTab === "calculator" && (
          <>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <Calculator className="w-5 h-5 text-orange-500" /> Máy tính hoa hồng & hoàn tiền
            </h2>
            <CommissionCalculator />
            <p className="mt-4 text-xs text-gray-400">* Tỉ lệ: Shopee 12%, Lazada 10%, TikTok Shop 9%. Người mua nhận 70% cashback, bạn nhận 30% hoa hồng còn lại.</p>
          </>
        )}

        {activeTab === "performance" && (
          <>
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
          </>
        )}

        {activeTab === "tips" && (
          <div>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <Lightbulb className="w-5 h-5 text-yellow-500" /> 6 mẹo tối ưu hóa doanh thu
            </h2>
            <div className="divide-y divide-gray-50 -mx-6">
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
          <div>
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-5">
              <HelpCircle className="w-5 h-5 text-purple-500" /> Câu hỏi thường gặp
            </h2>
            <div className="divide-y divide-gray-50 -mx-6">
              {FAQS.map((faq, i) => (
                <div key={i}>
                  <button onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full px-6 py-4 flex items-start justify-between gap-4 text-left hover:bg-gray-50 transition-colors">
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
      </div>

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
