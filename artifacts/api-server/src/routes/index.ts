import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dealsRouter from "./deals";
import ordersRouter from "./orders";
import walletRouter from "./wallet";
import transactionsRouter from "./transactions";
import withdrawalsRouter from "./withdrawals";
import sellerRouter from "./seller";
import affiliateRouter from "./affiliate";
import statsRouter from "./stats";
import userRouter from "./user";
import userSecurityRouter from "./user-security";
import otpRouter from "./otp";
import adminRouter from "./admin";
import adminSecurityRouter from "./admin-security";
import adminPayoutRouter from "./admin-payout";
import couponsRouter from "./coupons";
import activityRouter from "./activity";
import gamificationRouter from "./gamification";
import blogRouter from "./blog";
import guidesRouter from "./guides";
import wishlistRouter from "./wishlist";
import supportRouter from "./support";
import sellerLinksRouter from "./seller-links";
import priceWatchRouter from "./price-watch";
import groupBuyRouter from "./group-buy";
import contentToolsRouter from "./content-tools";
import productsRouter from "./products";
import accountingRouter from "./accounting";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/deals", dealsRouter);
router.use("/orders", ordersRouter);
router.use("/wallet", walletRouter);
router.use("/transactions", transactionsRouter);
router.use("/withdrawals", withdrawalsRouter);
router.use("/seller", sellerRouter);
router.use("/affiliate", affiliateRouter);
router.use("/stats", statsRouter);
router.use("/user/security", userSecurityRouter);
router.use("/user", userRouter);
router.use("/otp", otpRouter);
router.use("/admin/security", adminSecurityRouter);
router.use("/admin/payout", adminPayoutRouter);
router.use("/admin", adminRouter);
router.use("/coupons", couponsRouter);
router.use("/activity", activityRouter);
router.use("/gamification", gamificationRouter);
router.use("/blog", blogRouter);
router.use("/guides", guidesRouter);
router.use("/wishlist", wishlistRouter);
router.use("/support", supportRouter);
router.use("/seller-links", sellerLinksRouter);
router.use("/price-watch", priceWatchRouter);
router.use("/group-buy", groupBuyRouter);
router.use("/content", contentToolsRouter);
// AI modules validate their configuration when imported. Load them only when
// requested so an unconfigured AI provider cannot take login/admin offline.
for (const [path, load] of [
  ["/ai-agent", () => import("./ai-agent")],
  ["/seller-ai", () => import("./seller-ai")],
] as const) {
  router.use(path, async (req, res, next) => {
    if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
      res.status(503).json({
        code: "AI_NOT_CONFIGURED",
        message: "Tính năng AI chưa được cấu hình. Các chức năng khác vẫn hoạt động bình thường.",
      });
      return;
    }
    const { default: aiRouter } = await load();
    aiRouter(req, res, next);
  });
}
router.use("/products", productsRouter);
router.use("/accounting", accountingRouter);

export default router;
