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
import Home from "@/pages/home";
import DealDetail from "@/pages/deal-detail";
import Orders from "@/pages/orders";
import Wallet from "@/pages/wallet";
import Profile from "@/pages/profile";
import SellerDashboard from "@/pages/seller-dashboard";
import SellerCampaigns from "@/pages/seller-campaigns";
import SellerOrders from "@/pages/seller-orders";
import Affiliate from "@/pages/affiliate";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

// Protected route wrapper
function ProtectedRoute({ component: Component, allowedRoles }: { component: any, allowedRoles?: string[] }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  
  if (isLoading) {
    return <div className="h-[100dvh] flex items-center justify-center"><Loader size="lg" /></div>;
  }
  
  if (!isAuthenticated) {
    window.location.href = "/login";
    return null;
  }
  
  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // If shopper tries to access seller pages, redirect to home
    if (user.role === "shopper") window.location.href = "/";
    // If seller tries to access shopper pages, redirect to dashboard
    else if (user.role === "seller") window.location.href = "/seller";
    return null;
  }
  
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      
      <Route path="/">
        <AppLayout>
          <Switch>
            <Route path="/" component={() => <ProtectedRoute component={Home} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/deals/:id" component={() => <ProtectedRoute component={DealDetail} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/orders" component={() => <ProtectedRoute component={Orders} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/wallet" component={() => <ProtectedRoute component={Wallet} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/profile" component={() => <ProtectedRoute component={Profile} allowedRoles={["shopper", "admin"]} />} />
            <Route path="/affiliate" component={() => <ProtectedRoute component={Affiliate} />} />
            
            <Route path="/seller" component={() => <ProtectedRoute component={SellerDashboard} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/campaigns" component={() => <ProtectedRoute component={SellerCampaigns} allowedRoles={["seller", "admin"]} />} />
            <Route path="/seller/orders" component={() => <ProtectedRoute component={SellerOrders} allowedRoles={["seller", "admin"]} />} />
            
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
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
