import { useState, useRef, useEffect } from "react";
import {
  Image as ImageIcon, Camera, Layout, Award, Users,
  Loader2, Wand2, Download,
} from "lucide-react";

type ToolKey = "product" | "lifestyle" | "banner" | "logo";

const TOOLS: { key: ToolKey; label: string; icon: any; color: string; desc: string }[] = [
  { key: "product",   label: "Ảnh sản phẩm",  icon: Camera, color: "from-orange-500 to-red-500",     desc: "Ảnh chính chuẩn sàn TMĐT" },
  { key: "lifestyle", label: "Ảnh lifestyle", icon: Users,  color: "from-pink-500 to-rose-500",      desc: "Ảnh khách dùng sản phẩm" },
  { key: "banner",    label: "Banner sale",   icon: Layout, color: "from-purple-500 to-fuchsia-500", desc: "Banner khuyến mãi cho ad" },
  { key: "logo",      label: "Logo & avatar", icon: Award,  color: "from-blue-500 to-indigo-500",    desc: "Logo / avatar cho shop" },
];

function Field({ label, value, onChange, placeholder, hint, multiline }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; hint?: string; multiline?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 block">
        {label} {hint && <span className="text-gray-400 font-normal">({hint})</span>}
      </label>
      {multiline ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
      ) : (
        <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
      )}
    </div>
  );
}

function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 block">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-200">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export default function AIImage() {
  const [tool, setTool] = useState<ToolKey>("product");
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => () => abortRef.current?.abort(), []);

  function switchTool(key: ToolKey) {
    abortRef.current?.abort();
    reqIdRef.current++;
    setTool(key);
    setImage("");
    setError("");
    setLoading(false);
  }

  // form fields
  const [productName, setProductName] = useState("");
  const [productStyle, setProductStyle] = useState("studio");
  const [scene, setScene] = useState("home");
  const [mainText, setMainText] = useState("");
  const [subText, setSubText] = useState("");
  const [theme, setTheme] = useState("flash");
  const [productHint, setProductHint] = useState("");
  const [shopName, setShopName] = useState("");
  const [industry, setIndustry] = useState("");
  const [logoStyle, setLogoStyle] = useState("modern");

  async function generate() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const myId = ++reqIdRef.current;
    setError(""); setImage(""); setLoading(true);
    try {
      let endpoint = "";
      let body: any = {};
      if (tool === "product") {
        if (!productName.trim()) throw new Error("Nhập tên sản phẩm");
        endpoint = "/api/seller-ai/image/product";
        body = { productName, style: productStyle };
      } else if (tool === "lifestyle") {
        if (!productName.trim()) throw new Error("Nhập tên sản phẩm");
        endpoint = "/api/seller-ai/image/lifestyle";
        body = { productName, scene };
      } else if (tool === "banner") {
        if (!mainText.trim()) throw new Error("Nhập text chính của banner");
        endpoint = "/api/seller-ai/image/banner";
        body = { mainText, subText, theme, productHint };
      } else if (tool === "logo") {
        if (!shopName.trim()) throw new Error("Nhập tên shop");
        endpoint = "/api/seller-ai/image/logo";
        body = { shopName, industry, style: logoStyle };
      }
      const token = localStorage.getItem("token");
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${BASE}${endpoint}`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      let data: any = {};
      try { data = await res.json(); } catch { /* non-json */ }
      if (myId !== reqIdRef.current) return;
      if (!res.ok) throw new Error(data.message || `Lỗi máy chủ (${res.status})`);
      setImage(data.image || "");
    } catch (e: any) {
      if (e.name === "AbortError" || myId !== reqIdRef.current) return;
      setError(e.message || "Có lỗi xảy ra");
    } finally {
      if (myId === reqIdRef.current) setLoading(false);
    }
  }

  function downloadImage() {
    if (!image) return;
    const a = document.createElement("a");
    a.href = image;
    a.download = `shopeecash-ai-${tool}-${Date.now()}.png`;
    a.click();
  }

  function renderForm() {
    if (tool === "product") return (
      <>
        <Field label="Tên / mô tả sản phẩm *" value={productName} onChange={setProductName}
          placeholder="VD: Chai nước hoa hồng nhỏ 50ml màu trong suốt" multiline />
        <Select label="Phong cách ảnh" value={productStyle} onChange={setProductStyle} options={[
          { value: "studio",    label: "📸 Studio (nền trắng chuẩn sàn)" },
          { value: "lifestyle", label: "🏠 Lifestyle (nội thất ấm cúng)" },
          { value: "beach",     label: "🏖️ Beach (mùa hè biển)" },
          { value: "holiday",   label: "🧧 Tết / Holiday VN" },
          { value: "minimal",   label: "✨ Minimal flat lay" },
        ]} />
      </>
    );
    if (tool === "lifestyle") return (
      <>
        <Field label="Tên / mô tả sản phẩm *" value={productName} onChange={setProductName}
          placeholder="VD: Áo hoodie oversize màu be" multiline />
        <Select label="Bối cảnh" value={scene} onChange={setScene} options={[
          { value: "home",    label: "🏠 Phòng khách hiện đại" },
          { value: "cafe",    label: "☕ Quán cafe Sài Gòn" },
          { value: "office",  label: "💼 Bàn làm việc văn phòng" },
          { value: "outdoor", label: "🏙️ Phố Việt sôi động" },
          { value: "gym",     label: "💪 Phòng gym hiện đại" },
        ]} />
      </>
    );
    if (tool === "banner") return (
      <>
        <Field label="Text chính (lớn) *" value={mainText} onChange={setMainText} placeholder="VD: SALE 50%" />
        <Field label="Text phụ" value={subText} onChange={setSubText} placeholder="VD: Duy nhất 11.11" />
        <Select label="Chủ đề" value={theme} onChange={setTheme} options={[
          { value: "flash",   label: "⚡ Flash sale (đỏ-vàng)" },
          { value: "luxury",  label: "💎 Luxury (vàng-đen)" },
          { value: "tet",     label: "🧧 Tết Nguyên Đán" },
          { value: "summer",  label: "🏖️ Summer sale" },
          { value: "minimal", label: "🤍 Minimal hiện đại" },
        ]} />
        <Field label="Sản phẩm xuất hiện trong banner" value={productHint} onChange={setProductHint}
          placeholder="VD: chai nước hoa, túi xách, điện thoại" />
      </>
    );
    if (tool === "logo") return (
      <>
        <Field label="Tên shop *" value={shopName} onChange={setShopName} placeholder="VD: NhaBep247" />
        <Field label="Ngành hàng" value={industry} onChange={setIndustry} placeholder="VD: dụng cụ nhà bếp, mỹ phẩm, thời trang nữ" />
        <Select label="Phong cách logo" value={logoStyle} onChange={setLogoStyle} options={[
          { value: "modern",  label: "🔷 Modern minimalist" },
          { value: "cute",    label: "🧸 Cute / mascot" },
          { value: "luxury",  label: "💎 Luxury / cao cấp" },
          { value: "vintage", label: "🎞️ Vintage / retro" },
          { value: "sport",   label: "⚡ Sport / năng động" },
        ]} />
      </>
    );
    return null;
  }

  const activeTool = TOOLS.find(t => t.key === tool)!;

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-purple-50 py-8">
      <div className="max-w-7xl mx-auto px-4 space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 rounded-3xl p-8 text-white shadow-xl">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black">AI Image Studio</h1>
              <p className="text-sm text-white/90">4 công cụ AI tạo ảnh chuyên nghiệp</p>
            </div>
          </div>
          <p className="text-sm text-white/80">
            Sinh ảnh sản phẩm, ảnh lifestyle, banner sale và logo shop trong vài giây — không cần Photoshop, không cần studio.
          </p>
        </div>

        {/* Tool selector */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {TOOLS.map(t => {
            const Icon = t.icon;
            const active = tool === t.key;
            return (
              <button key={t.key}
                onClick={() => switchTool(t.key)}
                className={`p-4 rounded-2xl border-2 transition-all text-left ${active ? `bg-gradient-to-br ${t.color} text-white border-transparent shadow-lg scale-105` : "bg-white border-gray-200 hover:border-pink-200"}`}>
                <Icon className={`w-6 h-6 mb-2 ${active ? "text-white" : "text-gray-700"}`} />
                <p className={`text-sm font-bold ${active ? "text-white" : "text-gray-900"}`}>{t.label}</p>
                <p className={`text-[11px] mt-1 ${active ? "text-white/85" : "text-gray-500"}`}>{t.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Form + Result */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <activeTool.icon className="w-5 h-5 text-pink-500" />
              <h2 className="font-black text-gray-900">{activeTool.label}</h2>
            </div>
            {renderForm()}
            <button onClick={generate} disabled={loading}
              className={`w-full mt-2 py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-all ${loading ? "bg-gray-400 cursor-wait" : `bg-gradient-to-r ${activeTool.color} hover:shadow-lg`}`}>
              {loading ? <><Loader2 className="w-5 h-5 animate-spin" /> Đang vẽ...</> : <><Wand2 className="w-5 h-5" /> Tạo ảnh AI</>}
            </button>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">⚠️ {error}</div>}
            <p className="text-[11px] text-gray-400 text-center">⚡ AI vẽ ảnh thường mất 15-40 giây. Ảnh do AI sinh — kiểm tra trước khi dùng thương mại.</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h2 className="font-black text-gray-900 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-purple-500" /> Kết quả
              </h2>
              {image && (
                <button onClick={downloadImage}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-600 text-xs font-semibold">
                  <Download className="w-3.5 h-3.5" /> Tải về
                </button>
              )}
            </div>
            {!image && !loading && (
              <div className="py-16 text-center text-gray-400">
                <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Điền thông tin và bấm "Tạo ảnh AI" để bắt đầu</p>
              </div>
            )}
            {loading && (
              <div className="py-16 text-center text-gray-500">
                <Loader2 className="w-12 h-12 mx-auto mb-3 animate-spin text-pink-500" />
                <p className="text-sm font-semibold">AI đang vẽ ảnh cho bạn...</p>
                <p className="text-xs text-gray-400 mt-1">Có thể mất 15-40 giây</p>
              </div>
            )}
            {image && (
              <div className="rounded-xl overflow-hidden border border-gray-100 bg-gradient-to-br from-pink-50/30 to-purple-50/30 p-2">
                <img src={image} alt="AI generated" className="w-full rounded-lg" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
