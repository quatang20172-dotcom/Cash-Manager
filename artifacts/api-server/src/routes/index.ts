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
import otpRouter from "./otp";
import adminRouter from "./admin";
import couponsRouter from "./coupons";
import activityRouter from "./activity";
import gamificationRouter from "./gamification";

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
router.use("/user", userRouter);
router.use("/otp", otpRouter);
router.use("/admin", adminRouter);
router.use("/coupons", couponsRouter);
router.use("/activity", activityRouter);
router.use("/gamification", gamificationRouter);

export default router;
