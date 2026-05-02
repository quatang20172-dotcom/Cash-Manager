import { useState, useEffect, useCallback } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, Edit2, ExternalLink, RefreshCw, Search,
  ShoppingBag, TrendingUp, CheckCircle, XCircle, Star, X, Save, Link2,
} from "lucide-react";

const API_BASE = "/api";

function getToken() { return localStorage.getItem("token") ?? ""; }

interface Deal {
  id: number;
  title: string;
  description?: string;
  imageUrl?: string;
  shopName: string;
  originalPrice: number;
  discountedPrice?: number;
  cashbackPercent: number;
  cashbackAmount: number;
  category: string;
  shopeeUrl: string;
  isTrending: boolean;
  totalOrders: number;
  rating?: number;
  isActive?: boolean;
  createdAt: string;
}

interface FetchedMeta {
  title: string | null;
  image: string | null;
  price: number | null;
  shopName: string | null;
  rating: number | null;
  sold: number | null;
}

const CATEGORIES = [
  "Thời trang", "Điện tử", "Nhà cửa", "Làm đẹp", "Thể thao",
  "Sách", "Đồ chơi", "Thực phẩm", "Sức khỏe", "Khác",
];

function formatCurrency(n: number) {
  return n.toLocaleString("vi-VN") + "đ";
}

async function adminFetch(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}`, ...(opts.headers ?? {}) },
  });
  return res;
}

async function fetchShopeePreview(url: string): Promise<FetchedMeta> {
  const res = await fetch(`${API_BASE}/affiliate/preview?url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error("Không thể fetch metadata");
  const d = await res.json();
  return {
    title: d.productTitle,
    image: d.productImage,
    price: d.productPrice,
    shopName: d.shopName,
    rating: d.rating,
    sold: d.totalSold,
  };
}

function DealFormModal({
  deal,
  onClose,
  onSaved,
}: {
  deal?: Deal;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const isEdit = !!deal;

  const [shopeeUrl, setShopeeUrl] = useState(deal?.shopeeUrl ?? "");
  const [title, setTitle] = useState(deal?.title ?? "");
  const [shopName, setShopName] = useState(deal?.shopName ?? "");
  const [imageUrl, setImageUrl] = useState(deal?.imageUrl ?? "");
  const [originalPrice, setOriginalPrice] = useState(deal?.originalPrice ? String(deal.originalPrice) : "");
  const [discountedPrice, setDiscountedPrice] = useState(deal?.discountedPrice ? String(deal.discountedPrice) : "");
  const [cashbackPercent, setCashbackPercent] = useState(deal?.cashbackPercent ? String(deal.cashbackPercent) : "12");
  const [category, setCategory] = useState(deal?.category ?? "Khác");
  const [isTrending, setIsTrending] = useState(deal?.isTrending ?? false);
  const [totalOrders, setTotalOrders] = useState(deal?.totalOrders ? String(deal.totalOrders) : "0");
  const [rating, setRating] = useState(deal?.rating ? String(deal.rating) : "");
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFetchMeta = async () => {
    if (!shopeeUrl.trim()) return;
    setFetching(true);
    try {
      const meta = await fetchShopeePreview(shopeeUrl.trim());
      if (meta.title) setTitle(meta.title);
      if (meta.image) setImageUrl(meta.image);
      if (meta.price) setOriginalPrice(String(meta.price));
      if (meta.shopName) setShopName(meta.shopName);
      if (meta.rating) setRating(String(meta.rating));
      if (meta.sold) setTotalOrders(String(meta.sold));
      toast({ title: "Đã tải thông tin sản phẩm!" });
    } catch {
      toast({ title: "Không thể tải metadata Shopee", description: "Kiểm tra lại link", variant: "destructive" });
    } finally {
      setFetching(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim() || !shopName.trim() || !shopeeUrl.trim() || !originalPrice) {
      toast({ title: "Vui lòng điền đầy đủ thông tin bắt buộc", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        shopName: shopName.trim(),
        imageUrl: imageUrl.trim() || null,
        originalPrice: Number(originalPrice),
        discountedPrice: discountedPrice ? Number(discountedPrice) : null,
        cashbackPercent: Number(cashbackPercent),
        category,
        shopeeUrl: shopeeUrl.trim(),
        isTrending,
        totalOrders: Number(totalOrders) || 0,
        rating: rating ? Number(rating) : null,
      };
      const res = await adminFetch(isEdit ? `/admin/deals/${deal!.id}` : "/admin/deals", {
        method: isEdit ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: "Lỗi", description: err.message, variant: "destructive" });
        return;
      }
      toast({ title: isEdit ? "Đã cập nhật sản phẩm!" : "Đã thêm sản phẩm!" });
      onSaved();
      onClose();
    } catch {
      toast({ title: "Lỗi kết nối", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-bold text-gray-900 text-lg">
            {isEdit ? "Sửa sản phẩm" : "Thêm sản phẩm affiliate"}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Shopee URL + auto-fetch */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Link Shopee Affiliate <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <input
                value={shopeeUrl}
                onChange={e => setShopeeUrl(e.target.value)}
                placeholder="https://s.shopee.vn/... hoặc link sản phẩm shopee.vn"
                className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
              <button
                onClick={handleFetchMeta}
                disabled={fetching || !shopeeUrl.trim()}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {fetching ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                Tải thông tin
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-1">Dán link affiliate từ affiliate.shopee.vn rồi bấm "Tải thông tin" để tự điền</p>
          </div>

          {/* Preview image */}
          {imageUrl && (
            <div className="flex items-center gap-3 bg-orange-50 rounded-xl p-3">
              <img src={imageUrl} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0 border" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-700 line-clamp-2">{title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{shopName}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* Title */}
            <div className="col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Tên sản phẩm <span className="text-red-500">*</span>
              </label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Tên sản phẩm"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Shop name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Tên shop <span className="text-red-500">*</span>
              </label>
              <input
                value={shopName}
                onChange={e => setShopName(e.target.value)}
                placeholder="Tên shop"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Danh mục</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Original price */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Giá gốc (VNĐ) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={originalPrice}
                onChange={e => setOriginalPrice(e.target.value)}
                placeholder="e.g. 150000"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Discounted price */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Giá khuyến mãi (VNĐ)</label>
              <input
                type="number"
                value={discountedPrice}
                onChange={e => setDiscountedPrice(e.target.value)}
                placeholder="Để trống nếu không có"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Cashback % */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Tỉ lệ hoàn tiền (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={cashbackPercent}
                onChange={e => setCashbackPercent(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Total orders */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Số lượng đã bán</label>
              <input
                type="number"
                value={totalOrders}
                onChange={e => setTotalOrders(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Rating */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Đánh giá (0–5)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={rating}
                onChange={e => setRating(e.target.value)}
                placeholder="VD: 4.8"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Image URL */}
            <div className="col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">URL ảnh sản phẩm</label>
              <input
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                placeholder="Tự động điền khi tải thông tin từ Shopee"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>

            {/* Trending toggle */}
            <div className="col-span-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsTrending(!isTrending)}
                className={`relative w-11 h-6 rounded-full transition-colors ${isTrending ? "bg-orange-500" : "bg-gray-200"}`}
              >
                <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${isTrending ? "translate-x-6" : "translate-x-1"}`} />
              </button>
              <label className="text-sm font-medium text-gray-700">Đánh dấu trending</label>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t flex gap-3 justify-end">
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
            Huỷ
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
            {isEdit ? "Lưu thay đổi" : "Thêm sản phẩm"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminDeals() {
  const { toast } = useToast();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editDeal, setEditDeal] = useState<Deal | undefined>();
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const limit = 12;

  const loadDeals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set("search", search);
      const res = await adminFetch(`/admin/deals?${params}`);
      if (!res.ok) return;
      const data = await res.json();
      setDeals(data.deals ?? []);
      setTotal(data.total ?? 0);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { loadDeals(); }, [loadDeals]);

  const handleDelete = async (id: number) => {
    if (!confirm("Xoá sản phẩm này?")) return;
    setDeletingId(id);
    try {
      const res = await adminFetch(`/admin/deals/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast({ title: "Đã xoá sản phẩm" });
        loadDeals();
      }
    } catch { /* silent */ } finally { setDeletingId(null); }
  };

  const handleToggleActive = async (deal: Deal) => {
    setTogglingId(deal.id);
    try {
      const res = await adminFetch(`/admin/deals/${deal.id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !(deal.isActive ?? true) }),
      });
      if (res.ok) {
        toast({ title: deal.isActive ? "Đã ẩn sản phẩm" : "Đã hiện sản phẩm" });
        loadDeals();
      }
    } catch { /* silent */ } finally { setTogglingId(null); }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Sản phẩm Affiliate</h1>
            <p className="text-sm text-gray-500 mt-1">Quản lý sản phẩm hiển thị trên trang Hoàn tiền</p>
          </div>
          <button
            onClick={() => { setEditDeal(undefined); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" /> Thêm sản phẩm
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Tổng sản phẩm</p>
              <p className="text-xl font-bold text-gray-900">{total}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Trending</p>
              <p className="text-xl font-bold text-gray-900">{deals.filter(d => d.isTrending).length}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <Link2 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Đang hiển thị</p>
              <p className="text-xl font-bold text-gray-900">{deals.filter(d => d.isActive !== false).length}</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Tìm sản phẩm..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border overflow-hidden">
          {loading ? (
            <div className="py-20 flex items-center justify-center">
              <span className="w-8 h-8 border-2 border-orange-300 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : deals.length === 0 ? (
            <div className="py-20 text-center">
              <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">Chưa có sản phẩm nào</p>
              <p className="text-gray-400 text-sm mt-1">Bấm "Thêm sản phẩm" để bắt đầu</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Sản phẩm</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Giá</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Hoàn</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Trạng thái</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {deals.map(deal => (
                    <tr key={deal.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {deal.imageUrl ? (
                            <img src={deal.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover border shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                              <ShoppingBag className="w-4 h-4 text-gray-300" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 line-clamp-1">{deal.title}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-xs text-gray-400">{deal.shopName}</p>
                              {deal.isTrending && (
                                <span className="text-[10px] bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded-full font-semibold">Trending</span>
                              )}
                              {deal.rating && (
                                <span className="text-[10px] text-yellow-500 flex items-center gap-0.5">
                                  <Star className="w-2.5 h-2.5 fill-current" />{deal.rating}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-gray-900">{formatCurrency(deal.discountedPrice ?? deal.originalPrice)}</p>
                        {deal.discountedPrice && (
                          <p className="text-xs text-gray-400 line-through">{formatCurrency(deal.originalPrice)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-bold text-orange-600">{deal.cashbackPercent}%</span>
                        <p className="text-xs text-green-600">~{formatCurrency(deal.cashbackAmount)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleToggleActive(deal)}
                          disabled={togglingId === deal.id}
                          className="flex items-center gap-1.5 text-xs font-medium"
                        >
                          {deal.isActive !== false ? (
                            <><CheckCircle className="w-4 h-4 text-green-500" /><span className="text-green-600">Hiển thị</span></>
                          ) : (
                            <><XCircle className="w-4 h-4 text-gray-400" /><span className="text-gray-400">Đã ẩn</span></>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 justify-end">
                          <a href={deal.shopeeUrl} target="_blank" rel="noopener noreferrer"
                            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-gray-600">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => { setEditDeal(deal); setShowModal(true); }}
                            className="p-1.5 hover:bg-blue-50 rounded-lg transition-colors text-gray-400 hover:text-blue-600"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(deal.id)}
                            disabled={deletingId === deal.id}
                            className="p-1.5 hover:bg-red-50 rounded-lg transition-colors text-gray-400 hover:text-red-500 disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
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

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Trang {page}/{totalPages} · {total} sản phẩm
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50">← Trước</button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50">Sau →</button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <DealFormModal
          deal={editDeal}
          onClose={() => { setShowModal(false); setEditDeal(undefined); }}
          onSaved={loadDeals}
        />
      )}
    </AdminLayout>
  );
}
