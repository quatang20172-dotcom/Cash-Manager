import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/hooks/use-toast";
import { adminApi } from "@/lib/admin-api";
import {
  Tag, Plus, Pencil, Trash2, X, Check, ChevronDown,
  ToggleLeft, ToggleRight, Star, StarOff, Search
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const API_BASE = "/api/coupons/admin";

function getAuthHeaders() {
  const token = localStorage.getItem("token");
  return token ? { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

interface Coupon {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  shopName: string;
  platform: string;
  discountType: string;
  discountValue: string;
  minOrderValue?: string | null;
  maxDiscount?: string | null;
  shopeeUrl: string;
  productTitle?: string | null;
  productImage?: string | null;
  productPrice?: string | null;
  originalPrice?: string | null;
  cashbackPercent: string;
  maxUses?: number | null;
  usedCount: number;
  totalSold: number;
  expiresAt?: string | null;
  isActive: boolean;
  isFeatured: boolean;
  category?: string | null;
  createdAt: string;
}

const EMPTY_FORM: Partial<Coupon> = {
  code: "", title: "", description: "", shopName: "", platform: "shopee",
  discountType: "percent", discountValue: "", minOrderValue: "", maxDiscount: "",
  shopeeUrl: "", productTitle: "", productImage: "", productPrice: "", originalPrice: "",
  cashbackPercent: "12", maxUses: undefined, expiresAt: "",
  isActive: true, isFeatured: false, category: "",
};

const PLATFORM_OPTIONS = ["shopee", "lazada", "tiktok"];
const DISCOUNT_TYPES = [{ value: "percent", label: "% giảm" }, { value: "fixed", label: "Giảm cố định" }];
const CATEGORY_OPTIONS = ["Làm đẹp", "Thể thao", "Thời trang", "Điện tử", "Nhà cửa", "Ẩm thực", "Khác"];

function PlatformDot({ platform }: { platform: string }) {
  const map: Record<string, string> = { shopee: "bg-orange-500", lazada: "bg-blue-700", tiktok: "bg-gray-900" };
  return <span className={`inline-block w-2 h-2 rounded-full ${map[platform] ?? "bg-gray-300"}`} />;
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
      {active ? "Đang hoạt động" : "Đã tắt"}
    </span>
  );
}

function CouponForm({
  initial, onSave, onCancel,
}: { initial: Partial<Coupon>; onSave: (data: Partial<Coupon>) => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState<Partial<Coupon>>(initial);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof Coupon, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code || !form.title || !form.shopName || !form.shopeeUrl || !form.discountValue) return;
    setSaving(true);
    try { await onSave(form); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Code */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Mã code *</label>
          <Input value={form.code ?? ""} onChange={e => set("code", e.target.value.toUpperCase())}
            placeholder="VD: SHOPEE12" className="uppercase font-mono" required />
        </div>
        {/* Platform */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Sàn *</label>
          <select value={form.platform ?? "shopee"} onChange={e => set("platform", e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {PLATFORM_OPTIONS.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
          </select>
        </div>
        {/* Title */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Tiêu đề *</label>
          <Input value={form.title ?? ""} onChange={e => set("title", e.target.value)} placeholder="VD: Giảm 12% tất cả đơn Shopee" required />
        </div>
        {/* Description */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Mô tả</label>
          <Input value={form.description ?? ""} onChange={e => set("description", e.target.value)} placeholder="Điều kiện, ghi chú..." />
        </div>
        {/* Shop name */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Tên shop *</label>
          <Input value={form.shopName ?? ""} onChange={e => set("shopName", e.target.value)} placeholder="VD: Shopee Official" required />
        </div>
        {/* Category */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Danh mục</label>
          <select value={form.category ?? ""} onChange={e => set("category", e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="">-- Không có --</option>
            {CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {/* Discount type + value */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Loại giảm *</label>
          <select value={form.discountType ?? "percent"} onChange={e => set("discountType", e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            {DISCOUNT_TYPES.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Giá trị giảm * {form.discountType === "percent" ? "(%)" : "(đ)"}
          </label>
          <Input type="number" min="0" value={form.discountValue ?? ""} onChange={e => set("discountValue", e.target.value)} required />
        </div>
        {/* Min order / Max discount */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Đơn tối thiểu (đ)</label>
          <Input type="number" min="0" value={form.minOrderValue ?? ""} onChange={e => set("minOrderValue", e.target.value)} placeholder="0 = không giới hạn" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Giảm tối đa (đ)</label>
          <Input type="number" min="0" value={form.maxDiscount ?? ""} onChange={e => set("maxDiscount", e.target.value)} placeholder="Bỏ trống = không giới hạn" />
        </div>
        {/* Cashback % */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Hoàn tiền (%)</label>
          <Input type="number" min="0" max="100" step="0.1" value={form.cashbackPercent ?? "12"} onChange={e => set("cashbackPercent", e.target.value)} />
        </div>
        {/* Max uses */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Số lượt dùng tối đa</label>
          <Input type="number" min="0" value={form.maxUses ?? ""} onChange={e => set("maxUses", e.target.value ? Number(e.target.value) : undefined)} placeholder="Bỏ trống = không giới hạn" />
        </div>
        {/* Shopee URL */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Link sản phẩm (Shopee/Lazada/TikTok) *</label>
          <Input value={form.shopeeUrl ?? ""} onChange={e => set("shopeeUrl", e.target.value)} placeholder="https://shopee.vn/..." required />
        </div>
        {/* Product title */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Tên sản phẩm</label>
          <Input value={form.productTitle ?? ""} onChange={e => set("productTitle", e.target.value)} placeholder="Hiển thị trên card coupon" />
        </div>
        {/* Product image */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Ảnh sản phẩm (URL)</label>
          <Input value={form.productImage ?? ""} onChange={e => set("productImage", e.target.value)} placeholder="https://..." />
        </div>
        {/* Prices */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Giá bán (đ)</label>
          <Input type="number" min="0" value={form.productPrice ?? ""} onChange={e => set("productPrice", e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Giá gốc (đ)</label>
          <Input type="number" min="0" value={form.originalPrice ?? ""} onChange={e => set("originalPrice", e.target.value)} />
        </div>
        {/* Expires at */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Hạn sử dụng</label>
          <Input type="date" value={form.expiresAt ? form.expiresAt.slice(0, 10) : ""} onChange={e => set("expiresAt", e.target.value)} />
        </div>
        {/* Toggles */}
        <div className="flex items-center gap-6 pt-5">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <button type="button" onClick={() => set("isActive", !form.isActive)}
              className={`w-10 h-6 rounded-full transition-colors relative ${form.isActive ? "bg-green-500" : "bg-gray-300"}`}>
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.isActive ? "translate-x-4" : ""}`} />
            </button>
            <span className="text-xs font-medium text-gray-700">Kích hoạt</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <button type="button" onClick={() => set("isFeatured", !form.isFeatured)}
              className={`w-10 h-6 rounded-full transition-colors relative ${form.isFeatured ? "bg-yellow-400" : "bg-gray-300"}`}>
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.isFeatured ? "translate-x-4" : ""}`} />
            </button>
            <span className="text-xs font-medium text-gray-700">Nổi bật</span>
          </label>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Hủy</Button>
        <Button type="submit" size="sm" disabled={saving}
          className="bg-orange-500 hover:bg-orange-600 text-white min-w-[100px]">
          {saving ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Đang lưu...</span> : <span className="flex items-center gap-1"><Check className="w-4 h-4" /> Lưu</span>}
        </Button>
      </div>
    </form>
  );
}

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [modal, setModal] = useState<{ mode: "create" | "edit"; coupon?: Coupon } | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const { toast } = useToast();

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/all`, { headers: getAuthHeaders() });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCoupons(data);
    } catch {
      toast({ title: "Không thể tải danh sách mã giảm giá", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCoupons(); }, []);

  const filtered = coupons.filter(c => {
    const matchSearch = !search || c.code.toLowerCase().includes(search.toLowerCase()) || c.title.toLowerCase().includes(search.toLowerCase());
    const matchPlatform = filterPlatform === "all" || c.platform === filterPlatform;
    const matchStatus = filterStatus === "all" || (filterStatus === "active" ? c.isActive : !c.isActive);
    return matchSearch && matchPlatform && matchStatus;
  });

  const handleCreate = async (data: Partial<Coupon>) => {
    const res = await fetch(API_BASE, {
      method: "POST", headers: getAuthHeaders(), body: JSON.stringify(data),
    });
    const body = await res.json();
    if (!res.ok) { toast({ title: "Lỗi", description: body.message, variant: "destructive" }); return; }
    toast({ title: "Đã tạo mã giảm giá!" });
    setModal(null);
    fetchCoupons();
  };

  const handleUpdate = async (data: Partial<Coupon>) => {
    if (!modal?.coupon) return;
    const res = await fetch(`${API_BASE}/${modal.coupon.id}`, {
      method: "PUT", headers: getAuthHeaders(), body: JSON.stringify(data),
    });
    const body = await res.json();
    if (!res.ok) { toast({ title: "Lỗi", description: body.message, variant: "destructive" }); return; }
    toast({ title: "Đã cập nhật!" });
    setModal(null);
    fetchCoupons();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Xóa mã giảm giá này?")) return;
    setDeleting(id);
    try {
      const res = await fetch(`${API_BASE}/${id}`, { method: "DELETE", headers: getAuthHeaders() });
      if (!res.ok) { toast({ title: "Xóa thất bại", variant: "destructive" }); return; }
      toast({ title: "Đã xóa!" });
      setCoupons(prev => prev.filter(c => c.id !== id));
    } finally { setDeleting(null); }
  };

  const handleToggleActive = async (c: Coupon) => {
    const res = await fetch(`${API_BASE}/${c.id}`, {
      method: "PUT", headers: getAuthHeaders(), body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (!res.ok) { toast({ title: "Cập nhật thất bại", variant: "destructive" }); return; }
    setCoupons(prev => prev.map(x => x.id === c.id ? { ...x, isActive: !c.isActive } : x));
  };

  const handleToggleFeatured = async (c: Coupon) => {
    const res = await fetch(`${API_BASE}/${c.id}`, {
      method: "PUT", headers: getAuthHeaders(), body: JSON.stringify({ isFeatured: !c.isFeatured }),
    });
    if (!res.ok) { toast({ title: "Cập nhật thất bại", variant: "destructive" }); return; }
    setCoupons(prev => prev.map(x => x.id === c.id ? { ...x, isFeatured: !c.isFeatured } : x));
  };

  const platformLabel = (p: string) => ({ shopee: "Shopee", lazada: "Lazada", tiktok: "TikTok" }[p] ?? p);

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Tag className="w-5 h-5 text-orange-500" /> Quản lý Mã giảm giá
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">{coupons.length} mã · {coupons.filter(c => c.isActive).length} đang hoạt động</p>
          </div>
          <Button onClick={() => setModal({ mode: "create" })}
            className="bg-orange-500 hover:bg-orange-600 text-white flex items-center gap-2">
            <Plus className="w-4 h-4" /> Thêm mã mới
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-48 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm mã, tiêu đề..." className="pl-9" />
          </div>
          <select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="all">Tất cả sàn</option>
            {PLATFORM_OPTIONS.map(p => <option key={p} value={p}>{platformLabel(p)}</option>)}
          </select>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="inactive">Đã tắt</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Tag className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Chưa có mã giảm giá nào</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3">Mã / Tiêu đề</th>
                    <th className="text-left text-xs font-semibold text-gray-500 px-3 py-3">Sàn</th>
                    <th className="text-left text-xs font-semibold text-gray-500 px-3 py-3">Giảm</th>
                    <th className="text-left text-xs font-semibold text-gray-500 px-3 py-3">Hoàn</th>
                    <th className="text-left text-xs font-semibold text-gray-500 px-3 py-3">Đã dùng</th>
                    <th className="text-left text-xs font-semibold text-gray-500 px-3 py-3">Hết hạn</th>
                    <th className="text-left text-xs font-semibold text-gray-500 px-3 py-3">Trạng thái</th>
                    <th className="text-right text-xs font-semibold text-gray-500 px-4 py-3">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(c => (
                    <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {c.productImage && (
                            <img src={c.productImage} alt="" className="w-8 h-8 rounded object-cover border border-gray-100 shrink-0" />
                          )}
                          <div>
                            <p className="font-mono font-bold text-orange-600 text-xs">{c.code}</p>
                            <p className="text-gray-700 text-xs line-clamp-1 max-w-48">{c.title}</p>
                            {c.category && <span className="text-[10px] text-gray-400">{c.category}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-1.5">
                          <PlatformDot platform={c.platform} />
                          <span className="text-xs text-gray-600">{platformLabel(c.platform)}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-gray-800">
                        {c.discountType === "percent" ? `${c.discountValue}%` : `${Number(c.discountValue).toLocaleString("vi-VN")}đ`}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-green-600">{c.cashbackPercent}%</td>
                      <td className="px-3 py-3 text-xs text-gray-500">
                        {c.usedCount.toLocaleString()}{c.maxUses ? `/${c.maxUses}` : ""}
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-500">
                        {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("vi-VN") : "Không giới hạn"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge active={c.isActive} />
                          {c.isFeatured && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-yellow-100 text-yellow-700">Nổi bật</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {/* Toggle featured */}
                          <button onClick={() => handleToggleFeatured(c)} title={c.isFeatured ? "Bỏ nổi bật" : "Đánh dấu nổi bật"}
                            className="p-1.5 rounded hover:bg-yellow-50 text-gray-400 hover:text-yellow-500 transition-colors">
                            {c.isFeatured ? <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" /> : <StarOff className="w-4 h-4" />}
                          </button>
                          {/* Toggle active */}
                          <button onClick={() => handleToggleActive(c)} title={c.isActive ? "Tắt" : "Kích hoạt"}
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
                            {c.isActive ? <ToggleRight className="w-4 h-4 text-green-500" /> : <ToggleLeft className="w-4 h-4" />}
                          </button>
                          {/* Edit */}
                          <button onClick={() => setModal({ mode: "edit", coupon: c })}
                            className="p-1.5 rounded hover:bg-orange-50 text-gray-400 hover:text-orange-500 transition-colors">
                            <Pencil className="w-4 h-4" />
                          </button>
                          {/* Delete */}
                          <button onClick={() => handleDelete(c.id)} disabled={deleting === c.id}
                            className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                            {deleting === c.id
                              ? <span className="w-4 h-4 border border-red-400 border-t-transparent rounded-full animate-spin block" />
                              : <Trash2 className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                <Tag className="w-4 h-4 text-orange-500" />
                {modal.mode === "create" ? "Thêm mã giảm giá mới" : "Chỉnh sửa mã giảm giá"}
              </h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 py-5">
              <CouponForm
                initial={modal.mode === "edit" && modal.coupon ? modal.coupon : EMPTY_FORM}
                onSave={modal.mode === "create" ? handleCreate : handleUpdate}
                onCancel={() => setModal(null)}
              />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
