import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Save, Percent, CreditCard, Link2, Bell, Settings2, Eye, EyeOff, Layers, AlertCircle, CheckCircle2 } from "lucide-react";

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

interface CommissionTier {
  id: number;
  platform: "shopee" | "lazada" | "tiktok";
  platformLabel: string;
  totalPercent: number;
  systemPercent: number;
  refL1Percent: number;
  refL2Percent: number;
  endUserPercent: number;
}

const PLATFORM_STYLE: Record<string, { bg: string; text: string; border: string; chip: string }> = {
  shopee: { bg: "bg-orange-50", text: "text-orange-600", border: "border-orange-200", chip: "bg-orange-500" },
  lazada: { bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200",   chip: "bg-blue-600" },
  tiktok: { bg: "bg-gray-50",   text: "text-gray-800",   border: "border-gray-200",   chip: "bg-gray-900" },
};

function CommissionTiersCard({ showToast }: { showToast: (msg: string, ok?: boolean) => void }) {
  const [tiers, setTiers] = useState<CommissionTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.getCommissionTiers()
      .then(d => setTiers(d as CommissionTier[]))
      .finally(() => setLoading(false));
  }, []);

  const updateField = (platform: string, field: keyof CommissionTier, value: number) => {
    setTiers(prev => prev.map(t => t.platform === platform ? { ...t, [field]: value } : t));
  };

  const sumOf = (t: CommissionTier) => +(t.systemPercent + t.refL1Percent + t.refL2Percent + t.endUserPercent).toFixed(2);
  const partsOf = (t: CommissionTier) => [t.systemPercent, t.refL1Percent, t.refL2Percent, t.endUserPercent];
  const inRange = (t: CommissionTier) => partsOf(t).every(p => Number.isFinite(p) && p >= 0 && p <= t.totalPercent);
  const isValid = (t: CommissionTier) => inRange(t) && Math.abs(sumOf(t) - t.totalPercent) <= 0.01;
  const allValid = tiers.every(isValid);

  const save = async () => {
    if (!allValid) { showToast("Tổng các cấp phải bằng hoa hồng từ sàn", false); return; }
    setSaving(true);
    try {
      const updated = await adminApi.updateCommissionTiers(
        tiers.map(t => ({
          platform: t.platform,
          systemPercent: Number(t.systemPercent),
          refL1Percent: Number(t.refL1Percent),
          refL2Percent: Number(t.refL2Percent),
          endUserPercent: Number(t.endUserPercent),
        }))
      );
      setTiers(updated as CommissionTier[]);
      showToast("Đã lưu cấu hình hoa hồng theo cấp");
    } catch (e: any) {
      showToast(e.message, false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center shrink-0">
          <Layers className="w-4 h-4 text-orange-500" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 text-sm">Cấu hình hoa hồng theo cấp</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Phân bổ hoa hồng từ sàn theo mô hình: Hệ thống → Ref cấp 1 → Ref cấp 2 → Người dùng cuối. Tổng các cấp phải bằng hoa hồng từ sàn.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50/70 text-[11px] uppercase text-gray-500">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Sàn</th>
                <th className="text-center px-2 py-3 font-semibold">Từ sàn</th>
                <th className="text-center px-2 py-3 font-semibold">Hệ thống</th>
                <th className="text-center px-2 py-3 font-semibold">Ref cấp 1</th>
                <th className="text-center px-2 py-3 font-semibold">Ref cấp 2</th>
                <th className="text-center px-2 py-3 font-semibold">Người dùng</th>
                <th className="text-center px-2 py-3 font-semibold">Tổng</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map(t => {
                const sum = sumOf(t);
                const ok = isValid(t);
                const style = PLATFORM_STYLE[t.platform];
                return (
                  <tr key={t.platform} className="border-t border-gray-50">
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md ${style.bg} ${style.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${style.chip}`} />
                        {t.platformLabel}
                      </span>
                    </td>
                    <td className="text-center px-2 py-3">
                      <span className="inline-block bg-gray-100 text-gray-700 font-bold text-xs px-2.5 py-1 rounded-md">
                        {t.totalPercent}%
                      </span>
                    </td>
                    {(["systemPercent", "refL1Percent", "refL2Percent", "endUserPercent"] as const).map(field => (
                      <td key={field} className="px-2 py-3">
                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={t.totalPercent}
                            value={t[field]}
                            onChange={e => updateField(t.platform, field, parseFloat(e.target.value) || 0)}
                            className="w-20 mx-auto block text-center border border-gray-200 rounded-md px-2 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400"
                          />
                          <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">%</span>
                        </div>
                      </td>
                    ))}
                    <td className="text-center px-2 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md ${ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                        {ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                        {sum.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-5 py-4 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          {allValid ? (
            <span className="text-green-700 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Tất cả sàn đã cân bằng — sẵn sàng lưu
            </span>
          ) : (
            <span className="text-red-700 font-medium flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> Có sàn chưa cân bằng — kiểm tra cột "Tổng"
            </span>
          )}
        </p>
        <button onClick={save} disabled={saving || !allValid || loading}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          <Save className="w-3.5 h-3.5" />
          {saving ? "Đang lưu..." : "Lưu cấu hình hoa hồng"}
        </button>
      </div>
    </div>
  );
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

        {/* Commission tier table — top priority section */}
        <CommissionTiersCard showToast={showToast} />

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
