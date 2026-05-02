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
  const inRange = (t: CommissionTier) => partsOf(t).every(p => Number.isFinite(p) && p >= 0 && p <= 100);
  const isValid = (t: CommissionTier) => inRange(t) && Math.abs(sumOf(t) - 100) <= 0.01;
  const allValid = tiers.every(isValid);

  const save = async () => {
    if (!allValid) { showToast("Tổng tỷ lệ phải bằng 100%", false); return; }
    setSaving(true);
    try {
      const updated = await adminApi.updateCommissionTiers(
        tiers.map(t => ({
          platform: t.platform,
          totalPercent: Number(t.totalPercent),
          systemPercent: Number(t.systemPercent),
          refL1Percent: Number(t.refL1Percent),
          refL2Percent: Number(t.refL2Percent),
          endUserPercent: Number(t.endUserPercent),
        }))
      );
      setTiers(updated as CommissionTier[]);
      showToast("Đã lưu cấu hình tỷ lệ phân chia hoa hồng");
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
          <h3 className="font-semibold text-gray-900 text-sm">Cấu hình tỷ lệ phân chia hoa hồng</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Mỗi sản phẩm có hoa hồng khác nhau. Cấu hình bên dưới là <strong>tỷ lệ %</strong> phân chia số hoa hồng thực nhận từ sàn cho 4 cấp. <strong>Tổng 4 cột phải = 100%.</strong>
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
                <th className="text-center px-2 py-3 font-semibold" title="Hoa hồng tham chiếu trung bình từ sàn — chỉ dùng để xem trước, không ảnh hưởng tính toán">
                  HH tham chiếu
                </th>
                <th className="text-center px-2 py-3 font-semibold">Hệ thống %</th>
                <th className="text-center px-2 py-3 font-semibold">Ref cấp 1 %</th>
                <th className="text-center px-2 py-3 font-semibold">Ref cấp 2 %</th>
                <th className="text-center px-2 py-3 font-semibold">Người dùng %</th>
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
                      <div className="relative inline-block">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={t.totalPercent}
                          onChange={e => updateField(t.platform, "totalPercent", parseFloat(e.target.value) || 0)}
                          className="w-16 text-center bg-gray-50 border border-gray-200 rounded-md px-1.5 py-1.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-300"
                        />
                        <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">%</span>
                      </div>
                    </td>
                    {(["systemPercent", "refL1Percent", "refL2Percent", "endUserPercent"] as const).map(field => (
                      <td key={field} className="px-2 py-3">
                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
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

      {/* Live preview: shows what each tier earns when commission = totalPercent (reference) */}
      {!loading && tiers.length > 0 && (
        <div className="px-5 py-3 bg-blue-50/40 border-t border-blue-100">
          <p className="text-[11px] uppercase font-semibold text-blue-800 mb-2">Xem trước với hoa hồng tham chiếu</p>
          <div className="space-y-1.5 text-xs">
            {tiers.map(t => {
              const eff = (share: number) => +(t.totalPercent * share / 100).toFixed(3);
              return (
                <div key={t.platform} className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-gray-700 min-w-[90px]">{t.platformLabel}:</span>
                  <span className="text-gray-500">HH {t.totalPercent}% →</span>
                  <span className="text-gray-700">Hệ thống <strong className="text-orange-600">{eff(t.systemPercent)}%</strong></span>
                  <span className="text-gray-300">·</span>
                  <span className="text-gray-700">Ref L1 <strong className="text-orange-600">{eff(t.refL1Percent)}%</strong></span>
                  <span className="text-gray-300">·</span>
                  <span className="text-gray-700">Ref L2 <strong className="text-orange-600">{eff(t.refL2Percent)}%</strong></span>
                  <span className="text-gray-300">·</span>
                  <span className="text-gray-700">Người dùng <strong className="text-green-700">{eff(t.endUserPercent)}%</strong></span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-5 py-4 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-gray-500">
          {allValid ? (
            <span className="text-green-700 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Tất cả sàn đạt 100% — sẵn sàng lưu
            </span>
          ) : (
            <span className="text-red-700 font-medium flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> Có sàn chưa đủ 100% — kiểm tra cột "Tổng"
            </span>
          )}
        </p>
        <button onClick={save} disabled={saving || !allValid || loading}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          <Save className="w-3.5 h-3.5" />
          {saving ? "Đang lưu..." : "Lưu cấu hình"}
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
          <h3 className="text-sm font-semibold text-blue-900 mb-2">Cách hoạt động của tỷ lệ phân chia hoa hồng</h3>
          <div className="text-xs text-blue-700 space-y-1.5">
            <p>Hoa hồng từ sàn <strong>không cố định</strong> — mỗi sản phẩm/ngành hàng có rate riêng (Shopee 1-15%, Lazada 1-12%, TikTok 1-10%).</p>
            <p>Khi có đơn thành công, hệ thống lấy <strong>số hoa hồng thực nhận</strong> rồi chia theo tỷ lệ % cấu hình ở trên cho 4 cấp.</p>
            <p><strong>Ví dụ:</strong> đơn 1.000.000đ trên Shopee, hoa hồng thực nhận từ Shopee là 8% = 80.000đ. Với cấu hình hiện tại (Hệ thống 15% / L1 10% / L2 5% / Người dùng 70%):</p>
            <ul className="list-disc pl-5 space-y-0.5 text-blue-600">
              <li>Hệ thống: 80.000 × 15% = <strong>12.000đ</strong></li>
              <li>Ref cấp 1: 80.000 × 10% = <strong>8.000đ</strong></li>
              <li>Ref cấp 2: 80.000 × 5% = <strong>4.000đ</strong></li>
              <li>Người dùng cuối: 80.000 × 70% = <strong>56.000đ</strong></li>
            </ul>
            <p className="text-blue-900 font-medium pt-1">Cột "HH tham chiếu" chỉ dùng làm số mẫu cho phần "Xem trước", không ảnh hưởng tính toán thực tế.</p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
