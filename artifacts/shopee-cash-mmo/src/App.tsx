import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/use-auth";
import { Loader } from "@/components/ui/loader";

// Pages
import Login from "@/pages/login";
import Register from "@/pages/register";
import AuthSetup from "@/pages/auth-setup";
import Home from "@/pages/home";
import DealDetail from "@/pages/deal-detail";
import Orders from "@/pages/orders";
import Wallet from "@/pages/wallet";
import Profile from "@/pages/profile";
import SellerDashboard from "@/pages/seller-dashboard";
import SellerCampaigns from "@/pages/seller-campaigns";
import SellerOrders from "@/pages/seller-orders";
import Affiliate from "@/pages/affiliate";
import Coupons from "@/pages/coupons";
import NotFound from "@/pages/not-found";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminUsers from "@/pages/admin/users";
import AdminWithdrawals from "@/pages/admin/withdrawals";
import AdminOrders from "@/pages/admin/orders";
import AdminSettings from "@/pages/admin/settings";
import AdminCoupons from "@/pages/admin/coupons";
import AdminActivity from "@/pages/admin/activity";
import AdminGamification from "@/pages/admin/gamification";
import GamificationPage from "@/pages/gamification";
import AdminBlog from "@/pages/admin/blog";
import AdminGuides from "@/pages/admin/guides";
import AdminFaqs from "@/pages/admin/faqs";
import BlogList from "@/pages/blog";
import BlogPost from "@/pages/blog-post";
import GuidesPage from "@/pages/guides";
import GuideDetail from "@/pages/guide-detail";
import FaqPage from "@/pages/faq";
import WishlistPage from "@/pages/wishlist";
import SupportPage from "@/pages/support";
import AdminSupportPage from "@/pages/admin/support";
import AdminSecurity from "@/pages/admin/security";
import AdminRewards from "@/pages/admin/rewards";
import RewardsPage from "@/pages/rewards";
import UserSecurity from "@/pages/account/security";
import SellerTools from "@/pages/seller/tools";
import SellerLinks from "@/pages/seller/links";
import SellerContent from "@/pages/seller/content";
import SellerSeo from "@/pages/seller/seo";
import SellerVideoScript from "@/pages/seller/video-script";
import SellerContentIdeas from "@/pages/seller/content-ideas";
import SellerKnowledge from "@/pages/seller/knowledge";
import SellerAnalytics from "@/pages/seller/analytics";
import SellerWithdrawals from "@/pages/seller/withdrawals";
import SellerNotifications from "@/pages/seller/notifications";
import ShopPage from "@/pages/shop";
import AdminContentTemplates from "@/pages/admin/content-templates";
import AdminContentEvents from "@/pages/admin/content-events";
import AdminContentKeywords from "@/pages/admin/content-keywords";
import AdminAiAgent from "@/pages/admin/ai-agent";
import SellerPricing from "@/pages/seller/pricing";
import SellerGrowth from "@/pages/seller/growth";
import SellerAIContent from "@/pages/seller/ai-content";
import SellerAIImage from "@/pages/seller/ai-image";
import SellerPriceWatch from "@/pages/seller/price-watch";
import SellerGroupBuy from "@/pages/seller/group-buy";
import PriceWatchPage from "@/pages/price-watch";
import GroupBuyPage from "@/pages/group-buy";
import ProductsPage from "@/pages/products";
import AdminProducts from "@/pages/admin/products";
import AccountingWorkspace from "@/pages/accounting";
import { roleHome } from "@/lib/auth-errors";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, allowedRoles }: { component: any; allowedRoles?: string[] }) {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return <div className="h-[100dvh] flex items-center justify-center"><Loader size="lg" /></div>;
  }

  if (!isAuthenticated) {
    window.location.href = "/login";
    return null;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    window.location.href = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${roleHome(user.role)}`;
    return null;
  }

  return <Component />;
}

function AppRoutes() {
  return (
    <Switch>
      {/* Auth pages — no layout */}
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/auth/setup" component={AuthSetup} />

      {/* Admin pages — own full-screen layout (sidebar) */}
      <Route path="/admin" component={() => <ProtectedRoute component={AdminDashboard} allowedRoles={["admin"]} />} />
      <Route path="/admin/accounting" component={() => <ProtectedRoute component={AccountingWorkspace} allowedRoles={["admin"]} />} />
      <Route path="/admin/users" component={() => <ProtectedRoute component={AdminUsers} allowedRoles={["admin"]} />} />
      <Route path="/admin/withdrawals" component={() => <ProtectedRoute component={AdminWithdrawals} allowedRoles={["admin"]} />} />
      <Route path="/admin/orders" component={() => <ProtectedRoute component={AdminOrders} allowedRoles={["admin"]} />} />
      <Route path="/admin/settings" component={() => <ProtectedRoute component={AdminSettings} allowedRoles={["admin"]} />} />
      <Route path="/admin/coupons" component={() => <ProtectedRoute component={AdminCoupons} allowedRoles={["admin"]} />} />
      <Route path="/admin/activity" component={() => <ProtectedRoute component={AdminActivity} allowedRoles={["admin"]} />} />
      <Route path="/admin/gamification" component={() => <ProtectedRoute component={AdminGamification} allowedRoles={["admin"]} />} />
      <Route path="/admin/blog" component={() => <ProtectedRoute component={AdminBlog} allowedRoles={["admin"]} />} />
      <Route path="/admin/guides" component={() => <ProtectedRoute component={AdminGuides} allowedRoles={["admin"]} />} />
      <Route path="/admin/faqs" component={() => <ProtectedRoute component={AdminFaqs} allowedRoles={["admin"]} />} />
      <Route path="/admin/support" component={() => <ProtectedRoute component={AdminSupportPage} allowedRoles={["admin"]} />} />
      <Route path="/admin/security" component={() => <ProtectedRoute component={AdminSecurity} allowedRoles={["admin"]} />} />
      <Route path="/admin/rewards" component={() => <ProtectedRoute component={AdminRewards} allowedRoles={["admin"]} />} />
      <Route path="/admin/content" component={() => <ProtectedRoute component={AdminContentTemplates} allowedRoles={["admin"]} />} />
      <Route path="/admin/content-events" component={() => <ProtectedRoute component={AdminContentEvents} allowedRoles={["admin"]} />} />
      <Route path="/admin/content-keywords" component={() => <ProtectedRoute component={AdminContentKeywords} allowedRoles={["admin"]} />} />
      <Route path="/admin/ai-agent" component={() => <ProtectedRoute component={AdminAiAgent} allowedRoles={["admin"]} />} />
      <Route path="/admin/products" component={() => <ProtectedRoute component={AdminProducts} allowedRoles={["admin"]} />} />

      {/* All other pages — inside AppLayout */}
      <Route>
        <AppLayout>
          <Switch>
            {/* Public routes */}
            <Route path="/" component={Home} />
            <Route path="/accounting" component={() => <ProtectedRoute component={AccountingWorkspace} allowedRoles={["accountant"]} />} />
            <Route path="/deals/:id" component={DealDetail} />
            <Route path="/affiliate" component={Affiliate} />
            <Route path="/products" component={ProductsPage} />
            <Route path="/coupons" component={Coupons} />
            <Route path="/gamification" component={GamificationPage} />
            <Route path="/rewards" component={() => <ProtectedRoute component={RewardsPage} />} />
            <Route path="/account/security" component={() => <ProtectedRoute component={UserSecurity} />} />
            <Route path="/blog/:slug" component={BlogPost} />
            <Route path="/blog" component={BlogList} />
            <Route path="/huong-dan/:slug" component={GuideDetail} />
            <Route path="/huong-dan" component={GuidesPage} />
            <Route path="/faq" component={FaqPage} />
            <Route path="/wishlist" component={() => <ProtectedRoute component={WishlistPage} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/ho-tro" component={SupportPage} />

            {/* Public-ish: Price Watch & Group Buy — open to any logged-in user (shopper or seller) */}
            <Route path="/price-watch" component={() => <ProtectedRoute component={PriceWatchPage} />} />
            <Route path="/group-buy" component={() => <ProtectedRoute component={GroupBuyPage} />} />

            {/* Protected shopper routes */}
            <Route path="/orders" component={() => <ProtectedRoute component={Orders} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/wallet" component={Wallet} />
            <Route path="/profile" component={() => <ProtectedRoute component={Profile} allowedRoles={["shopper", "admin"]} />} />

            {/* Public shop page */}
            <Route path="/shop/:username" component={ShopPage} />

            {/* Protected seller routes */}
            <Route path="/seller" component={() => <ProtectedRoute component={SellerDashboard} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/campaigns" component={() => <ProtectedRoute component={SellerCampaigns} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/orders" component={() => <ProtectedRoute component={SellerOrders} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/tools" component={() => <ProtectedRoute component={SellerTools} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/pricing" component={() => <ProtectedRoute component={SellerPricing} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/growth" component={() => <ProtectedRoute component={SellerGrowth} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/ai-content" component={() => <ProtectedRoute component={SellerAIContent} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/ai-image" component={() => <ProtectedRoute component={SellerAIImage} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/links" component={() => <ProtectedRoute component={SellerLinks} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/price-watch" component={() => <ProtectedRoute component={SellerPriceWatch} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/group-buy" component={() => <ProtectedRoute component={SellerGroupBuy} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/content" component={() => <ProtectedRoute component={SellerContent} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/seo" component={() => <ProtectedRoute component={SellerSeo} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/video-script" component={() => <ProtectedRoute component={SellerVideoScript} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/content-ideas" component={() => <ProtectedRoute component={SellerContentIdeas} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/knowledge" component={() => <ProtectedRoute component={SellerKnowledge} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/analytics" component={() => <ProtectedRoute component={SellerAnalytics} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/withdrawals" component={() => <ProtectedRoute component={SellerWithdrawals} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/notifications" component={() => <ProtectedRoute component={SellerNotifications} allowedRoles={["seller", "admin"]} />} />

            <Route component={NotFound} />
          </Switch>
        </AppLayout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AppRoutes />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
