import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus, Pencil, Trash2, Eye, EyeOff, Star, StarOff, Search,
  Package, ExternalLink, X, MousePointerClick, Image as ImageIcon,
} from "lucide-react";

const API = "/api/products";

interface CuratedProduct {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  originalUrl: string;
  platform: string;
  category: string | null;
  price: string | null;
  originalPrice: string | null;
  cashbackPercent: string;
  badge: string | null;
  shopName: string | null;
  rating: string | null;
  soldCount: number;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  viewCount: number;
  affiliateUrl: string | null;
  clickCount: number;
  createdAt: string;
}

const EMPTY: Partial<CuratedProduct> = {
  title: "", description: "", imageUrl: "", originalUrl: "", affiliateUrl: "",
  platform: "shopee", category: "", price: "", originalPrice: "", cashbackPercent: "12",
  badge: "", shopName: "", rating: "", soldCount: 0,
  isFeatured: false, isActive: true, sortOrder: 0,
};

const PLATFORMS = ["shopee", "lazada", "tiktok"];
const BADGES = ["", "HOT", "NEW", "SALE", "Hiếm có"];
const CATEGORIES = ["Làm đẹp", "Thể thao", "Thời trang", "Điện tử", "Nhà cửa", "Ẩm thực", "Mẹ & bé", "Khác"];

function authHeaders(): Record<string, string> {
  const t = localStorage.getItem("token");
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (t) h["Authorization"] = `Bearer ${t}`;
  return h;
}

function PlatformDot({ platform }: { platform: string }) {
  const map: Record<string, string> = { shopee: "bg-orange-500", lazada: "bg-blue-700", tiktok: "bg-gray-900" };
  return <span className={`inline-block w-2 h-2 rounded-full ${map[platform] ?? "bg-gray-300"}`} />;
}

function ProductForm({ initial, onSave, onCancel }: {
  initial: Partial<CuratedProduct>;
  onSave: (data: Partial<CuratedProduct>) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<Partial<CuratedProduct>>(initial);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof CuratedProduct>(k: K, v: any) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.originalUrl) return;
    setSaving(true);
    try { await onSave(form); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Tên sản phẩm *</label>
          <Input value={form.title ?? ""} onChange={e => set("title", e.target.value)} required data-testid="input-prod-title" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">URL sản phẩm gốc *</label>
          <Input value={form.originalUrl ?? ""} onChange={e => set("originalUrl", e.target.value)} placeholder="https://shopee.vn/..." required data-testid="input-prod-url" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Sàn</label>
          <select value={form.platform ?? "shopee"} onChange={e => set("platform", e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm">
            {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Danh mục</label>
          <select value={form.category ?? ""} onChange={e => set("category", e.target.value || null)}
            className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm">
            <option value="">— Không —</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Link Affiliate (tự động convert nếu bỏ trống)</label>
          <Input value={form.affiliateUrl ?? ""} onChange={e => set("affiliateUrl", e.target.value)} placeholder="https://s.shopee.vn/... (để trống = tự convert)" />
          {form.affiliateUrl && <p className="text-[10px] text-green-600 mt-0.5 font-semibold">Link affiliate đã có sẵn</p>}
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">URL ảnh</label>
          <Input value={form.imageUrl ?? ""} onChange={e => set("imageUrl", e.target.value)} placeholder="https://..." />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1">Mô tả ngắn</label>
          <textarea value={form.description ?? ""} onChange={e => set("description", e.target.value)}
            rows={2} className="w-full rounded-md border border-input bg-white px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Giá hiện tại (đ)</label>
          <Input type="number" value={form.price ?? ""} onChange={e => set("price", e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Giá gốc (đ)</label>
          <Input type="number" value={form.originalPrice ?? ""} onChange={e => set("originalPrice", e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">% hoàn tiền</label>
          <Input type="number" step="0.01" value={form.cashbackPercent ?? "12"} onChange={e => set("cashbackPercent", e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Badge</label>
          <select value={form.badge ?? ""} onChange={e => set("badge", e.target.value || null)}
            className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm">
            {BADGES.map(b => <option key={b} value={b}>{b || "— Không —"}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Tên shop</label>
          <Input value={form.shopName ?? ""} onChange={e => set("shopName", e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Rating (0-5)</label>
          <Input type="number" step="0.1" min="0" max="5" value={form.rating ?? ""} onChange={e => set("rating", e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Đã bán</label>
          <Input type="number" value={form.soldCount ?? 0} onChange={e => set("soldCount", parseInt(e.target.value) || 0)} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Thứ tự (lớn hơn = trên)</label>
          <Input type="number" value={form.sortOrder ?? 0} onChange={e => set("sortOrder", parseInt(e.target.value) || 0)} />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!form.isFeatured} onChange={e => set("isFeatured", e.target.checked)} />
          Nổi bật (HOT)
        </label>
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive !== false} onChange={e => set("isActive", e.target.checked)} />
          Đang hoạt động
        </label>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Huỷ</Button>
        <Button type="submit" disabled={saving} className="bg-orange-500 hover:bg-orange-600" data-testid="button-save-product">
          {saving ? "Đang lưu..." : "Lưu"}
        </Button>
      </div>
    </form>
  );
}

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<CuratedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<CuratedProduct> | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [q, setQ] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/admin/all`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setItems(data);
    } catch (e: any) {
      toast({ title: "Lỗi tải danh sách", description: e.message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const save = async (data: Partial<CuratedProduct>) => {
    try {
      const payload: Record<string, any> = {
        title: data.title,
        description: data.description || null,
        imageUrl: data.imageUrl || null,
        originalUrl: data.originalUrl,
        affiliateUrl: data.affiliateUrl || null,
        platform: data.platform,
        category: data.category || null,
        price: data.price ? Number(data.price) : null,
        originalPrice: data.originalPrice ? Number(data.originalPrice) : null,
        cashbackPercent: data.cashbackPercent ? Number(data.cashbackPercent) : 12,
        badge: data.badge || null,
        shopName: data.shopName || null,
        rating: data.rating ? Number(data.rating) : null,
        soldCount: data.soldCount ?? 0,
        isFeatured: !!data.isFeatured,
        isActive: data.isActive !== false,
        sortOrder: data.sortOrder ?? 0,
      };
      const isEdit = !!data.id;
      const res = await fetch(isEdit ? `${API}/admin/${data.id}` : `${API}/admin`, {
        method: isEdit ? "PUT" : "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.message ?? "Lỗi");
      toast({ title: isEdit ? "Đã cập nhật" : "Đã thêm sản phẩm" });
      setShowForm(false);
      setEditing(null);
      await load();
    } catch (e: any) {
      toast({ title: "Lưu thất bại", description: e.message, variant: "destructive" });
    }
  };

  const remove = async (id: number) => {
    if (!confirm("Xoá sản phẩm này?")) return;
    try {
      const res = await fetch(`${API}/admin/${id}`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) throw new Error((await res.json()).message);
      toast({ title: "Đã xoá" });
      await load();
    } catch (e: any) { toast({ title: "Xoá thất bại", description: e.message, variant: "destructive" }); }
  };

  const toggle = async (p: CuratedProduct, field: "isActive" | "isFeatured") => {
    try {
      const res = await fetch(`${API}/admin/${p.id}`, {
        method: "PUT", headers: authHeaders(),
        body: JSON.stringify({ [field]: !p[field] }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      await load();
    } catch (e: any) { toast({ title: "Lỗi", description: e.message, variant: "destructive" }); }
  };

  const filtered = items.filter(p => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return p.title.toLowerCase().includes(s)
      || (p.shopName ?? "").toLowerCase().includes(s)
      || (p.category ?? "").toLowerCase().includes(s);
  });

  return (
    <AdminLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2"><Package className="w-5 h-5" /> Sản phẩm hoàn tiền</h1>
            <p className="text-sm text-gray-500">Quản lý sản phẩm hiển thị tại trang /products để người dùng mua hoặc lấy link affiliate.</p>
          </div>
          <Button onClick={() => { setEditing(EMPTY); setShowForm(true); }} className="bg-orange-500 hover:bg-orange-600" data-testid="button-add-product">
            <Plus className="w-4 h-4 mr-1" /> Thêm sản phẩm
          </Button>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm theo tên / shop / danh mục" className="pl-9" />
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Đang tải...</p>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-gray-200 py-12 text-center">
            <Package className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">Chưa có sản phẩm nào. Bấm <b>Thêm sản phẩm</b> để bắt đầu.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Sản phẩm</th>
                    <th className="text-left px-3 py-2 font-semibold">Sàn / DM</th>
                    <th className="text-right px-3 py-2 font-semibold">Giá</th>
                    <th className="text-right px-3 py-2 font-semibold">Hoàn</th>
                    <th className="text-right px-3 py-2 font-semibold">Lượt</th>
                    <th className="text-center px-3 py-2 font-semibold">Trạng thái</th>
                    <th className="text-right px-3 py-2 font-semibold">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(p => (
                    <tr key={p.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt="" className="w-10 h-10 rounded object-cover bg-gray-100" />
                          ) : (
                            <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center"><ImageIcon className="w-4 h-4 text-gray-300" /></div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-800 line-clamp-1">{p.title}</p>
                            <p className="text-xs text-gray-400 line-clamp-1">{p.shopName ?? "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1 capitalize"><PlatformDot platform={p.platform} /> {p.platform}</div>
                        <div className="text-xs text-gray-400">{p.category ?? "—"}</div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="text-orange-600 font-bold">{p.price ? Number(p.price).toLocaleString("vi-VN") + "đ" : "—"}</div>
                        {p.originalPrice && <div className="text-[10px] text-gray-400 line-through">{Number(p.originalPrice).toLocaleString("vi-VN")}đ</div>}
                      </td>
                      <td className="px-3 py-2 text-right text-green-600 font-semibold">{Number(p.cashbackPercent)}%</td>
                      <td className="px-3 py-2 text-right text-xs text-gray-500">
                        <div className="inline-flex items-center gap-1"><Eye className="w-3 h-3" /> {p.viewCount}</div>
                        <div className="inline-flex items-center gap-1 ml-2"><MousePointerClick className="w-3 h-3" /> {p.clickCount}</div>
                        {p.affiliateUrl && <div className="text-[9px] text-green-600 font-bold mt-0.5">Aff</div>}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => toggle(p, "isActive")} title={p.isActive ? "Đang hiển thị" : "Đã ẩn"} className={`p-1 rounded ${p.isActive ? "text-green-600 hover:bg-green-50" : "text-gray-300 hover:bg-gray-100"}`}>
                            {p.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                          </button>
                          <button onClick={() => toggle(p, "isFeatured")} title={p.isFeatured ? "Đang nổi bật" : "Chưa nổi bật"} className={`p-1 rounded ${p.isFeatured ? "text-amber-500 hover:bg-amber-50" : "text-gray-300 hover:bg-gray-100"}`}>
                            {p.isFeatured ? <Star className="w-4 h-4 fill-amber-400" /> : <StarOff className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <a href={p.originalUrl} target="_blank" rel="noopener noreferrer" className="p-1 text-gray-400 hover:text-orange-500" title="Mở link gốc">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button onClick={() => { setEditing(p); setShowForm(true); }} className="p-1 text-gray-500 hover:text-orange-500"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => remove(p.id)} className="p-1 text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {showForm && editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => { setShowForm(false); setEditing(null); }}>
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b">
              <h2 className="font-bold">{editing.id ? "Sửa sản phẩm" : "Thêm sản phẩm mới"}</h2>
              <button onClick={() => { setShowForm(false); setEditing(null); }} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5">
              <ProductForm initial={editing} onSave={save} onCancel={() => { setShowForm(false); setEditing(null); }} />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
