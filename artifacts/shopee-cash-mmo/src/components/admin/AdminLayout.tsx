import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Loader } from "@/components/ui/loader";
import {
  LayoutDashboard, Users, CreditCard, ShoppingBag, Tag,
  Settings, LogOut, ChevronRight, Shield, BarChart3, Bell, Trophy, BookOpen,
  GraduationCap, HelpCircle, Headphones, Gift, FileText, Calendar, Search, Bot, Package
} from "lucide-react";

const NAV = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Người dùng", icon: Users },
  { href: "/admin/withdrawals", label: "Thanh toán", icon: CreditCard },
  { href: "/admin/accounting", label: "Đề nghị kế toán", icon: FileText },
  { href: "/admin/orders", label: "Đơn hàng & Link", icon: ShoppingBag },
  { href: "/admin/coupons", label: "Mã giảm giá", icon: Tag },
  { href: "/admin/products", label: "Sản phẩm hoàn tiền", icon: Package },
  { href: "/admin/activity", label: "Thông báo ảo", icon: Bell },
  { href: "/admin/gamification", label: "Nhiệm vụ & XP", icon: Trophy },
  { href: "/admin/rewards", label: "Cửa hàng thưởng", icon: Gift },
  { href: "/admin/blog", label: "Blog", icon: BookOpen },
  { href: "/admin/guides", label: "Hướng dẫn", icon: GraduationCap },
  { href: "/admin/faqs", label: "FAQ", icon: HelpCircle },
  { href: "/admin/support", label: "Hỗ trợ & Khiếu nại", icon: Headphones },
  { href: "/admin/content", label: "Template Nội dung", icon: FileText },
  { href: "/admin/content-events", label: "Lịch Marketing", icon: Calendar },
  { href: "/admin/content-keywords", label: "Từ khóa SEO", icon: Search },
  { href: "/admin/ai-agent", label: "AI Tư vấn Luật", icon: Bot },
  { href: "/admin/security", label: "Bảo mật 2FA", icon: Shield },
  { href: "/admin/settings", label: "Cài đặt", icon: Settings },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return <div className="h-screen flex items-center justify-center"><Loader size="lg" /></div>;
  }

  if (!isAuthenticated || user?.role !== "admin") {
    window.location.href = "/login";
    return null;
  }

  const isActive = (href: string, exact?: boolean) =>
    exact ? location === href : location.startsWith(href);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-gray-900 flex flex-col shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-sm leading-none">ShopCash</p>
              <p className="text-gray-400 text-[10px] mt-0.5">Admin Panel</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 overflow-y-auto">
          <div className="px-3 space-y-0.5">
            {NAV.map(item => {
              const active = isActive(item.href, item.exact);
              return (
                <Link key={item.href} href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    active
                      ? "bg-orange-500 text-white"
                      : "text-gray-400 hover:text-white hover:bg-gray-800"
                  }`}>
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                  {active && <ChevronRight className="w-3 h-3 ml-auto" />}
                </Link>
              );
            })}
          </div>

          <div className="px-3 mt-6">
            <p className="text-[10px] text-gray-600 uppercase tracking-wider px-3 mb-2">Nhanh</p>
            <Link href="/" className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-all">
              <BarChart3 className="w-4 h-4" /> Xem trang chính
            </Link>
          </div>
        </nav>

        {/* User footer */}
        <div className="px-3 py-4 border-t border-gray-800">
          <div className="flex items-center gap-3 px-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
              {user?.name?.[0] ?? "A"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-semibold truncate">{user?.name}</p>
              <p className="text-gray-500 text-[10px] truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg transition-all"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-14 bg-white border-b flex items-center px-6 shrink-0">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            {NAV.find(n => isActive(n.href, n.exact))?.label ?? "Admin"}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-gray-400">Hệ thống đang hoạt động</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
