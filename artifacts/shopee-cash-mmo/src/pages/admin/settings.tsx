import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Save, Percent, CreditCard, Link2, Bell, Settings2, Eye, EyeOff } from "lucide-react";

const CATEGORY_META: Record<string, { label: string; icon: any; desc: string }> = {
  commission: { label: "Hoa hồng & Cashback", icon: Percent, desc: "Cấu hình % hoa hồng từ sàn và % hoàn tiền cho người dùng" },
  payment: { label: "Thanh toán", icon: CreditCard, desc: "Ngưỡng rút tiền và thời gian xử lý" },
  affiliate: { label: "API Affiliate", icon: Link2, desc: "Kết nối API chương trình affiliate các sàn thương mại điện tử" },
  notification: { label: "Thông báo", icon: Bell, desc: "Cấu hình kênh gửi OTP và thông báo cho người dùng" },
  general: { label: "Cài đặt chung", icon: Settings2, desc: "Thông tin nền tảng và chế độ bảo trì" },
};

interface Setting {
  key: string; value: string; label: string; description?: string; category: string;
}

function SettingField({ s, value, onChange }: { s: Setting; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  const isSecret = s.key.includes("api_key") || s.key.includes("secret");
  const isBool = value === "true" || value === "false";
  const isNumber = !isNaN(Number(value)) && value !== "" && !isBool;

  if (isBool) {
    return (
      <div className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
        <div>
          <p className="text-sm font-medium text-gray-800">{s.label}</p>
          {s.description && <p className="text-xs text-gray-400 mt-0.5">{s.description}</p>}
        </div>
        <button
          onClick={() => onChange(value === "true" ? "false" : "true")}
          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${value === "true" ? "bg-orange-500" : "bg-gray-200"}`}
        >
          <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${value === "true" ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
    );
  }

  return (
    <div className="py-3 border-b border-gray-50 last:border-0">
      <label className="text-sm font-medium text-gray-800 block mb-1">{s.label}</label>
      {s.description && <p className="text-xs text-gray-400 mb-2">{s.description}</p>}
      <div className="relative">
        <input
          type={isSecret && !show ? "password" : isNumber ? "number" : "text"}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={isSecret ? "••••••••••••" : s.label}
          className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 pr-9"
        />
        {isSecret && (
          <button type="button" onClick={() => setShow(v => !v)}
            className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600">
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AdminSettings() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok }); setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    adminApi.getSettings().then(res => {
      setSettings(res);
      setValues(Object.fromEntries(res.map((s: Setting) => [s.key, s.value])));
    }).finally(() => setLoading(false));
  }, []);

  const handleSave = async (category: string) => {
    const catSettings = settings.filter(s => s.category === category);
    const updates = Object.fromEntries(catSettings.map(s => [s.key, values[s.key] ?? s.value]));
    setSaving(category);
    try {
      await adminApi.updateSettings(updates);
      showToast("Đã lưu cài đặt thành công");
    } catch (e: any) { showToast(e.message, false); }
    finally { setSaving(null); }
  };

  const categories = [...new Set(settings.map(s => s.category))];

  return (
    <AdminLayout>
      {toast && (
        <div className={`fixed top-4 right-4 z-50 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 ${toast.ok ? "bg-green-600" : "bg-red-600"}`}>
          {toast.ok ? <Save className="w-4 h-4" /> : null} {toast.msg}
        </div>
      )}

      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Cài đặt nền tảng</h1>
          <p className="text-sm text-gray-500 mt-0.5">Quản lý cấu hình hoa hồng, API và thông báo</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {categories.map(cat => {
              const meta = CATEGORY_META[cat] ?? { label: cat, icon: Settings2, desc: "" };
              const catSettings = settings.filter(s => s.category === cat);
              return (
                <div key={cat} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center shrink-0">
                      <meta.icon className="w-4 h-4 text-orange-500" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">{meta.label}</h3>
                      <p className="text-xs text-gray-400 mt-0.5">{meta.desc}</p>
                    </div>
                  </div>
                  <div className="px-5">
                    {catSettings.map(s => (
                      <SettingField key={s.key} s={s} value={values[s.key] ?? s.value}
                        onChange={v => setValues(prev => ({ ...prev, [s.key]: v }))} />
                    ))}
                  </div>
                  <div className="px-5 py-4 bg-gray-50/50 border-t border-gray-100">
                    <button onClick={() => handleSave(cat)} disabled={saving === cat}
                      className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50">
                      <Save className="w-3.5 h-3.5" />
                      {saving === cat ? "Đang lưu..." : "Lưu nhóm này"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Help box */}
        <div className="bg-blue-50 rounded-xl border border-blue-100 p-5">
          <h3 className="text-sm font-semibold text-blue-900 mb-2">Hướng dẫn cài đặt hoa hồng</h3>
          <div className="text-xs text-blue-700 space-y-1">
            <p><strong>Hoa hồng sàn</strong> = % sàn thương mại điện tử trả cho nền tảng ShopeeCash</p>
            <p><strong>Cashback user</strong> = % nền tảng trả lại cho người mua hàng (phải nhỏ hơn hoa hồng sàn)</p>
            <p><strong>Chênh lệch</strong> = lợi nhuận của nền tảng. VD: Shopee hoa hồng 12%, cashback 10% → lợi nhuận 2%</p>
            <p><strong>Thưởng giới thiệu</strong> = % tính trên cashback của người được giới thiệu trả cho người giới thiệu</p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
