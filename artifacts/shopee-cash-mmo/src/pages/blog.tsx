import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Search, BookOpen, Eye, Calendar, Tag, ChevronRight } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Post {
  id: number; title: string; slug: string; excerpt: string | null;
  coverImageUrl: string | null; publishedAt: string | null;
  viewCount: number; categoryId: number | null; authorName: string | null;
}
interface Category { id: number; name: string; slug: string; color: string; }

function fmtDate(d: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function PostCard({ post, categories }: { post: Post; categories: Category[] }) {
  const cat = categories.find(c => c.id === post.categoryId);
  return (
    <Link href={`/blog/${post.slug}`}>
      <div className="group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer h-full flex flex-col">
        {/* Cover image */}
        <div className="h-44 bg-gradient-to-br from-orange-100 to-amber-50 overflow-hidden relative">
          {post.coverImageUrl ? (
            <img src={post.coverImageUrl} alt={post.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BookOpen className="w-12 h-12 text-orange-200" />
            </div>
          )}
          {cat && (
            <span className="absolute top-3 left-3 text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-sm"
              style={{ background: cat.color }}>
              {cat.name}
            </span>
          )}
        </div>
        {/* Content */}
        <div className="p-4 flex flex-col flex-1">
          <h3 className="font-bold text-gray-900 text-sm leading-snug mb-2 line-clamp-2 group-hover:text-orange-600 transition-colors">
            {post.title}
          </h3>
          {post.excerpt && (
            <p className="text-xs text-gray-500 line-clamp-2 flex-1">{post.excerpt}</p>
          )}
          <div className="flex items-center gap-3 mt-3 text-[10px] text-gray-400">
            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{fmtDate(post.publishedAt)}</span>
            <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{post.viewCount} lượt xem</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function Blog() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/blog/categories`).then(r => r.json()).then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "12" });
    if (activeCategory !== "all") params.set("category", activeCategory);
    fetch(`${BASE}/api/blog/posts?${params}`)
      .then(r => r.json())
      .then(d => { setPosts(d.posts ?? []); setTotal(d.total ?? 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeCategory]);

  const filtered = search
    ? posts.filter(p => p.title.toLowerCase().includes(search.toLowerCase()) || (p.excerpt ?? "").toLowerCase().includes(search.toLowerCase()))
    : posts;

  const featured = filtered[0];
  const rest = filtered.slice(1);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Header */}
      <div className="text-center py-8 bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl">
        <div className="text-4xl mb-3">📝</div>
        <h1 className="text-3xl font-black text-gray-900">Blog ShopeeCash MMO</h1>
        <p className="text-gray-500 mt-2 text-sm">Mẹo kiếm tiền, chia sẻ kinh nghiệm hoàn tiền & MMO</p>
        {/* Search */}
        <div className="relative max-w-sm mx-auto mt-5">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Tìm bài viết..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 bg-white"
          />
        </div>
      </div>

      {/* Category filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => setActiveCategory("all")}
          className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-all ${activeCategory === "all" ? "bg-orange-500 text-white shadow-md shadow-orange-200" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
        >
          Tất cả
        </button>
        {categories.map(cat => (
          <button key={cat.id}
            onClick={() => setActiveCategory(cat.slug)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-all ${activeCategory === cat.slug ? "text-white shadow-md" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            style={activeCategory === cat.slug ? { background: cat.color } : {}}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => <div key={i} className="h-64 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Chưa có bài viết nào. Hãy quay lại sau!</p>
        </div>
      )}

      {/* Featured post */}
      {!loading && featured && (
        <Link href={`/blog/${featured.slug}`}>
          <div className="group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg transition-all cursor-pointer">
            <div className="flex flex-col md:flex-row">
              <div className="md:w-2/5 h-52 md:h-auto bg-gradient-to-br from-orange-100 to-amber-50 relative overflow-hidden">
                {featured.coverImageUrl ? (
                  <img src={featured.coverImageUrl} alt={featured.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <BookOpen className="w-16 h-16 text-orange-200" />
                  </div>
                )}
                <span className="absolute top-3 left-3 text-xs font-bold bg-orange-500 text-white px-3 py-1 rounded-full">Nổi bật</span>
              </div>
              <div className="flex-1 p-6 flex flex-col justify-center">
                {featured.categoryId && categories.find(c => c.id === featured.categoryId) && (
                  <span className="text-xs font-bold mb-2 inline-block" style={{ color: categories.find(c => c.id === featured.categoryId)!.color }}>
                    {categories.find(c => c.id === featured.categoryId)!.name}
                  </span>
                )}
                <h2 className="text-xl font-black text-gray-900 mb-3 group-hover:text-orange-600 transition-colors leading-snug">
                  {featured.title}
                </h2>
                {featured.excerpt && <p className="text-gray-500 text-sm mb-4 line-clamp-3">{featured.excerpt}</p>}
                <div className="flex items-center gap-4 text-xs text-gray-400 mb-4">
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{fmtDate(featured.publishedAt)}</span>
                  <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{featured.viewCount} lượt xem</span>
                </div>
                <span className="text-orange-500 font-semibold text-sm flex items-center gap-1 group-hover:gap-2 transition-all">
                  Đọc tiếp <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* Rest of posts grid */}
      {!loading && rest.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
          {rest.map(post => <PostCard key={post.id} post={post} categories={categories} />)}
        </div>
      )}

      <div className="text-center text-sm text-gray-400">{total} bài viết tổng cộng</div>
    </div>
  );
}
