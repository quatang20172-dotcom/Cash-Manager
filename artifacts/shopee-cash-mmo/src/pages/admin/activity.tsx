import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  Bell, Plus, Trash2, Edit2, Check, X, Play, Save,
  Clock, Users, ToggleLeft, ToggleRight, Eye
} from "lucide-react";

const API = "/api/activity";

interface Template {
  id: number;
  type: string;
  template: string;
  platform: string | null;
  amountMin: number;
  amountMax: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

interface Settings {
  id: number;
  isEnabled: boolean;
  minDelaySec: number;
  maxDelaySec: number;
  maxPerSession: number;
  activeHourStart: number;
  activeHourEnd: number;
}

const TYPE_LABELS: Record<string, { label: string; color: string }> = {
  cashback_received: { label: "Hoàn tiền", color: "bg-green-100 text-green-700" },
  link_created: { label: "Tạo link", color: "bg-orange-100 text-orange-700" },
  withdrawal: { label: "Rút tiền", color: "bg-blue-100 text-blue-700" },
  new_user: { label: "Thành viên", color: "bg-purple-100 text-purple-700" },
};

const PLATFORM_OPTIONS = [
  { value: "", label: "Ngẫu nhiên" },
  { value: "Shopee", label: "Shopee" },
  { value: "Lazada", label: "Lazada" },
  { value: "TikTok Shop", label: "TikTok Shop" },
];

const EMPTY_FORM = {
  type: "cashback_received",
  template: "",
  platform: "",
  amountMin: 5000,
  amountMax: 150000,
  isActive: true,
  sortOrder: 0,
};

function getToken() { return localStorage.getItem("token"); }
function authHeader(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

function formatVND(n: number) {
  return n ? n.toLocaleString("vi-VN") + "đ" : "—";
}

export default function AdminActivity() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formSaving, setFormSaving] = useState(false);

  const [preview, setPreview] = useState<{ message: string; emoji: string; type: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadTemplates = useCallback(async () => {
    const res = await fetch(`${API}/admin/templates`, { headers: authHeader() });
    if (res.ok) setTemplates(await res.json());
  }, []);

  const loadSettings = useCallback(async () => {
    const res = await fetch(`${API}/admin/settings`, { headers: authHeader() });
    if (res.ok) setSettings(await res.json());
  }, []);

  useEffect(() => {
    loadSettings();
    loadTemplates();
  }, [loadSettings, loadTemplates]);

  function patchSettings(patch: Partial<Settings>) {
    setSettings(prev => prev ? { ...prev, ...patch } : prev);
    setSettingsDirty(true);
  }

  async function saveSettings() {
    if (!settings) return;
    setSettingsSaving(true);
    try {
      const res = await fetch(`${API}/admin/settings`, {
        method: "PUT",
        headers: authHeader(),
        body: JSON.stringify({
          isEnabled: settings.isEnabled,
          minDelaySec: settings.minDelaySec,
          maxDelaySec: settings.maxDelaySec,
          maxPerSession: settings.maxPerSession,
          activeHourStart: settings.activeHourStart,
          activeHourEnd: settings.activeHourEnd,
        }),
      });
      if (res.ok) {
        setSettings(await res.json());
        setSettingsDirty(false);
      }
    } finally {
      setSettingsSaving(false);
    }
  }

  async function toggleTemplate(id: number, isActive: boolean) {
    const tmpl = templates.find(t => t.id === id);
    if (!tmpl) return;
    const res = await fetch(`${API}/admin/templates/${id}`, {
      method: "PUT",
      headers: authHeader(),
      body: JSON.stringify({ ...tmpl, isActive }),
    });
    if (res.ok) setTemplates(prev => prev.map(t => t.id === id ? { ...t, isActive } : t));
  }

  function openCreate() {
    setEditId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function openEdit(tmpl: Template) {
    setEditId(tmpl.id);
    setForm({
      type: tmpl.type,
      template: tmpl.template,
      platform: tmpl.platform ?? "",
      amountMin: tmpl.amountMin,
      amountMax: tmpl.amountMax,
      isActive: tmpl.isActive,
      sortOrder: tmpl.sortOrder,
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY_FORM);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!form.template.trim()) return;
    setFormSaving(true);
    try {
      const url = editId ? `${API}/admin/templates/${editId}` : `${API}/admin/templates`;
      const method = editId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: authHeader(),
        body: JSON.stringify({ ...form, platform: form.platform || null }),
      });
      if (res.ok) {
        cancelForm();
        loadTemplates();
      }
    } finally {
      setFormSaving(false);
    }
  }

  async function deleteTemplate(id: number) {
    if (!confirm("Xoá mẫu thông báo này?")) return;
    await fetch(`${API}/admin/templates/${id}`, { method: "DELETE", headers: authHeader() });
    setTemplates(prev => prev.filter(t => t.id !== id));
  }

  async function handlePreview() {
    setPreviewLoading(true);
    setPreview(null);
    try {
      const res = await fetch(`${API}/next`);
      if (res.status === 204) {
        setPreview({ message: "Thông báo đang tắt hoặc ngoài giờ hoạt động", emoji: "⏸️", type: "cashback" });
      } else if (res.ok) {
        setPreview(await res.json());
      }
    } catch {
      setPreview({ message: "Không thể kết nối API", emoji: "❌", type: "cashback" });
    } finally {
      setPreviewLoading(false);
    }
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Bell className="w-5 h-5 text-orange-500" /> Thông báo hoạt động ảo
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">Tạo hiệu ứng xã hội — hiển thị góc dưới trái cho người dùng</p>
          </div>
          <button
            onClick={handlePreview}
            disabled={previewLoading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            <Eye className="w-4 h-4" />
            {previewLoading ? "Đang tải..." : "Xem thử"}
          </button>
        </div>

        {/* Preview toast */}
        {preview && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs text-gray-500 mb-3 font-medium uppercase tracking-wide">Xem trước thông báo</p>
            <div className={`inline-flex items-start gap-3 bg-white rounded-xl shadow-lg border border-gray-100 border-l-4 ${preview.type === "cashback" ? "border-l-green-400" : preview.type === "link" ? "border-l-orange-400" : "border-l-blue-400"} px-4 py-3 max-w-xs`}>
              <span className="text-xl">{preview.emoji}</span>
              <div>
                <p className="text-sm font-semibold text-gray-800">{preview.message}</p>
                <p className="text-[10px] text-gray-300 mt-1">vừa xong</p>
              </div>
            </div>
          </div>
        )}

        {/* Settings card */}
        {settings && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-gray-800 text-sm">Cài đặt hệ thống</h2>
              {settingsDirty && (
                <button
                  onClick={saveSettings}
                  disabled={settingsSaving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {settingsSaving ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Master switch */}
              <div className="sm:col-span-2 flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-100">
                <div>
                  <p className="text-sm font-semibold text-gray-800">Bật/tắt thông báo</p>
                  <p className="text-xs text-gray-500 mt-0.5">Tắt toàn bộ — không hiện thông báo nào</p>
                </div>
                <button
                  onClick={() => patchSettings({ isEnabled: !settings.isEnabled })}
                  className={`text-2xl transition-colors ${settings.isEnabled ? "text-orange-500" : "text-gray-300"}`}
                >
                  {settings.isEnabled ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
                </button>
              </div>

              {/* Min delay */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  <Clock className="w-3.5 h-3.5 inline mr-1" />
                  Thời gian chờ tối thiểu: <span className="text-orange-500 font-bold">{settings.minDelaySec}s</span>
                </label>
                <input
                  type="range" min={3} max={60} step={1}
                  value={settings.minDelaySec}
                  onChange={e => patchSettings({ minDelaySec: Number(e.target.value) })}
                  className="w-full accent-orange-500"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-0.5"><span>3s</span><span>60s</span></div>
              </div>

              {/* Max delay */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  <Clock className="w-3.5 h-3.5 inline mr-1" />
                  Thời gian chờ tối đa: <span className="text-orange-500 font-bold">{settings.maxDelaySec}s</span>
                </label>
                <input
                  type="range" min={5} max={120} step={5}
                  value={settings.maxDelaySec}
                  onChange={e => patchSettings({ maxDelaySec: Number(e.target.value) })}
                  className="w-full accent-orange-500"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-0.5"><span>5s</span><span>120s</span></div>
              </div>

              {/* Max per session */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  <Users className="w-3.5 h-3.5 inline mr-1" />
                  Tối đa mỗi phiên: <span className="text-orange-500 font-bold">{settings.maxPerSession === 0 ? "∞ không giới hạn" : `${settings.maxPerSession} thông báo`}</span>
                </label>
                <input
                  type="range" min={0} max={50} step={1}
                  value={settings.maxPerSession}
                  onChange={e => patchSettings({ maxPerSession: Number(e.target.value) })}
                  className="w-full accent-orange-500"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-0.5"><span>∞</span><span>50</span></div>
              </div>

              {/* Active hours */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">
                  Giờ hoạt động (giờ VN)
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={settings.activeHourStart}
                    onChange={e => patchSettings({ activeHourStart: Number(e.target.value) })}
                    className="flex-1 text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-orange-300"
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>
                    ))}
                  </select>
                  <span className="text-gray-400 text-sm">→</span>
                  <select
                    value={settings.activeHourEnd}
                    onChange={e => patchSettings({ activeHourEnd: Number(e.target.value) })}
                    className="flex-1 text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-orange-300"
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>
                    ))}
                  </select>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Ngoài khung giờ này sẽ không hiện thông báo</p>
              </div>
            </div>

            {settingsDirty && (
              <div className="mt-4 pt-4 border-t border-gray-50 flex justify-end">
                <button
                  onClick={saveSettings}
                  disabled={settingsSaving}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {settingsSaving ? "Đang lưu..." : "Lưu cài đặt"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Templates section */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <div>
              <h2 className="font-bold text-gray-800 text-sm">Mẫu thông báo</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Hỗ trợ biến: <code className="bg-gray-100 px-1 rounded text-orange-600">&#123;name&#125;</code>{" "}
                <code className="bg-gray-100 px-1 rounded text-orange-600">&#123;amount&#125;</code>{" "}
                <code className="bg-gray-100 px-1 rounded text-orange-600">&#123;platform&#125;</code>
              </p>
            </div>
            <button
              onClick={openCreate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 transition-colors"
            >
              <Plus className="w-4 h-4" /> Thêm mẫu
            </button>
          </div>

          {/* Create / Edit form */}
          {showForm && (
            <form onSubmit={submitForm} className="px-5 py-4 bg-orange-50 border-b border-orange-100 space-y-3">
              <p className="text-xs font-bold text-orange-700 uppercase tracking-wide">
                {editId ? "Chỉnh sửa mẫu" : "Tạo mẫu mới"}
              </p>

              <div className="grid grid-cols-2 gap-3">
                {/* Type */}
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Loại</label>
                  <select
                    value={form.type}
                    onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 bg-white"
                  >
                    <option value="cashback_received">💰 Hoàn tiền</option>
                    <option value="link_created">🔗 Tạo link</option>
                    <option value="withdrawal">🏦 Rút tiền</option>
                    <option value="new_user">🎉 Thành viên mới</option>
                  </select>
                </div>
                {/* Platform */}
                <div>
                  <label className="text-xs text-gray-600 mb-1 block">Sàn</label>
                  <select
                    value={form.platform}
                    onChange={e => setForm(f => ({ ...f, platform: e.target.value }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300 bg-white"
                  >
                    {PLATFORM_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Template text */}
              <div>
                <label className="text-xs text-gray-600 mb-1 block">Nội dung mẫu</label>
                <textarea
                  required
                  rows={2}
                  value={form.template}
                  onChange={e => setForm(f => ({ ...f, template: e.target.value }))}
                  placeholder="VD: {name} vừa nhận {amount} hoàn tiền từ {platform}"
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-orange-300"
                />
              </div>

              {/* Amount range */}
              {(form.type === "cashback_received" || form.type === "withdrawal") && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-600 mb-1 block">Số tiền tối thiểu (đ)</label>
                    <input
                      type="number" min={0} step={1000}
                      value={form.amountMin}
                      onChange={e => setForm(f => ({ ...f, amountMin: Number(e.target.value) }))}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600 mb-1 block">Số tiền tối đa (đ)</label>
                    <input
                      type="number" min={0} step={1000}
                      value={form.amountMax}
                      onChange={e => setForm(f => ({ ...f, amountMax: Number(e.target.value) }))}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    />
                  </div>
                </div>
              )}

              {/* Sort order + active */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={form.isActive}
                    onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                    className="accent-orange-500"
                  />
                  <label htmlFor="isActive" className="text-xs text-gray-600">Kích hoạt ngay</label>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-600">Thứ tự:</label>
                  <input
                    type="number" min={0}
                    value={form.sortOrder}
                    onChange={e => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))}
                    className="w-16 text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-orange-300 text-center"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={formSaving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition-colors disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {formSaving ? "Đang lưu..." : editId ? "Cập nhật" : "Tạo mẫu"}
                </button>
                <button
                  type="button"
                  onClick={cancelForm}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Huỷ
                </button>
              </div>
            </form>
          )}

          {/* Templates list */}
          {templates.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Chưa có mẫu nào. Nhấn "Thêm mẫu" để bắt đầu.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {templates.map(tmpl => {
                const typeInfo = TYPE_LABELS[tmpl.type] ?? { label: tmpl.type, color: "bg-gray-100 text-gray-600" };
                return (
                  <div key={tmpl.id} className={`px-5 py-3.5 flex items-start gap-3 transition-colors ${tmpl.isActive ? "" : "opacity-50 bg-gray-50"}`}>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold mt-0.5 ${typeInfo.color}`}>
                      {typeInfo.label}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 font-medium leading-snug">{tmpl.template}</p>
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-400">
                        <span>Sàn: {tmpl.platform ?? "Ngẫu nhiên"}</span>
                        {(tmpl.amountMin > 0 || tmpl.amountMax > 0) && (
                          <span>Tiền: {formatVND(tmpl.amountMin)} – {formatVND(tmpl.amountMax)}</span>
                        )}
                        <span>#{tmpl.sortOrder}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {/* Toggle */}
                      <button
                        onClick={() => toggleTemplate(tmpl.id, !tmpl.isActive)}
                        title={tmpl.isActive ? "Tắt" : "Bật"}
                        className={`p-1.5 rounded-lg transition-colors ${tmpl.isActive ? "text-green-500 hover:bg-green-50" : "text-gray-300 hover:bg-gray-100"}`}
                      >
                        {tmpl.isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      </button>
                      {/* Edit */}
                      <button
                        onClick={() => openEdit(tmpl)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {/* Delete */}
                      <button
                        onClick={() => deleteTemplate(tmpl.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tips card */}
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl border border-orange-100 p-5">
          <p className="text-sm font-bold text-orange-700 mb-2">💡 Gợi ý cấu hình tối ưu</p>
          <ul className="text-xs text-orange-600 space-y-1 leading-relaxed">
            <li>• Thời gian chờ: <strong>10–25s</strong> là đủ tự nhiên, không quá dày hay quá thưa</li>
            <li>• Tối đa phiên: <strong>10–20 thông báo</strong> — tránh người dùng thấy vòng lặp</li>
            <li>• Giờ hoạt động: <strong>07:00 – 23:00</strong> — phù hợp giờ Việt Nam</li>
            <li>• Nên có hỗn hợp cả 3 loại: hoàn tiền, tạo link, rút tiền để đa dạng</li>
            <li>• Số tiền hoàn tiền nên trong khoảng <strong>5,000đ – 200,000đ</strong> để hợp lý</li>
          </ul>
        </div>
      </div>
    </AdminLayout>
  );
}
