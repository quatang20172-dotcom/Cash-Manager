import { Router } from "express";

const router = Router();
// Legacy OTPs were never delivered. They are no longer created, logged, or
// accepted as wallet authentication. Firebase verifies real SMS ownership.
router.post(["/request", "/verify"], (_req, res) => {
  res.status(503).json({
    code: "LEGACY_OTP_DISABLED",
    message: "Luồng OTP cũ chưa có dịch vụ gửi tin và đã ngừng sử dụng. Vui lòng đăng nhập tại trang Đăng nhập; OTP SMS chỉ khả dụng khi Firebase được cấu hình.",
  });
});
export default router;
