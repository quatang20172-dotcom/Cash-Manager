# Thiết lập đăng nhập ShopeeCash

Ứng dụng giữ đăng nhập email/mật khẩu hiện tại. Google, Facebook, SMS và
Zalo chỉ dùng được khi nhà cung cấp đã được cấu hình. Không có OTP giả, mã
SMS cố định hoặc tài khoản mạng xã hội giả trong bản chạy thật.

Hướng dẫn trực tiếp trong ứng dụng: `/auth/setup`.

## Firebase: Google, Facebook và SMS

1. Tạo dự án tại https://console.firebase.google.com/ bằng tài khoản của chủ ứng dụng.
2. Thêm một ứng dụng Web, sao chép cấu hình công khai:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_WEB_API_KEY` (Firebase Web API key, không phải khóa riêng service account)
   - `FIREBASE_AUTH_DOMAIN`
3. Trong Project settings → Service accounts, tạo khóa riêng và đặt **toàn bộ
   JSON** vào Replit Secret `FIREBASE_SERVICE_ACCOUNT`. Không đưa file này vào
   Git, frontend, ảnh chụp hay chat. Project ID trong JSON phải khớp dự án trên.
4. Bật Google trong Authentication → Sign-in method rồi đặt
   `AUTH_GOOGLE_ENABLED=true` khi đã sẵn sàng.
5. Với Facebook, tạo ứng dụng Meta hỗ trợ Facebook Login. Nhập App ID/App
   Secret vào **Firebase Console**, không nhập App Secret vào mã frontend.
   Khai báo redirect URI do Firebase cung cấp trong Meta, đáp ứng các điều
   kiện mở ứng dụng cho người dùng thật, rồi đặt `AUTH_FACEBOOK_ENABLED=true`.
6. Với số điện thoại, bật Phone, cấu hình SMS region policy chỉ cho các quốc
   gia cần phục vụ (bao gồm Việt Nam), thêm tên miền vào Authorized domains,
   đặt hạn mức/cảnh báo ngân sách. Firebase yêu cầu thanh toán cho SMS thật;
   người sở hữu tài khoản phải tự chấp thuận trước khi đặt `AUTH_PHONE_ENABLED=true`.
7. Thêm tên miền đang dùng vào Authorized domains cho từng môi trường.
   Không dùng chế độ bỏ qua reCAPTCHA hoặc Firebase Auth Emulator trên bản chạy thật.

Khóa riêng chỉ dùng trên máy chủ để xác minh ID token và tình trạng thu hồi.
Các cờ bật tính năng là khai báo vận hành, không thay thế cấu hình thực tế
ở Firebase/Meta. Chỉ bật sau khi kiểm tra với tài khoản thật của chủ ứng dụng.

Tài liệu:
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/auth/web/facebook-login
- https://firebase.google.com/docs/auth/web/phone-auth

## Zalo Login OAuth v4

1. Tạo ứng dụng Zalo Social tại https://developers.zalo.me/ và hoàn tất các
   yêu cầu/quyền của Zalo cho ứng dụng đó.
2. Đặt `ZALO_APP_ID` và Secret `ZALO_APP_SECRET`.
3. Đặt `AUTH_PUBLIC_ORIGIN` bằng origin HTTPS chính xác của ứng dụng, không
   có đường dẫn, query hay dấu `/` ở cuối.
4. Đăng ký callback đúng **`{AUTH_PUBLIC_ORIGIN}/api/auth/zalo/callback`**.
5. Sau khi cấu hình, khởi động lại máy chủ và tải lại trang đăng nhập.

Zalo Login là đăng nhập bằng tài khoản Zalo, **không phải** gửi OTP qua ZNS.
Ứng dụng dùng state gắn với trình duyệt, PKCE, mã đổi phiên một lần; không
đưa access token của Zalo hay session token ứng dụng vào URL.

Tài liệu:
https://docs.zaloplatforms.com/docs/Social/social-api/tham-khao/user-access-token-v4

## Bảo toàn tài khoản cũ

- Tài khoản, ví, đơn hàng, mã giới thiệu và quyền vẫn gắn với user ID cũ.
- Người dùng cần đăng nhập lại sau nâng cấp vì token cũ không an toàn.
- Mật khẩu cũ còn dùng được; sau lần đăng nhập đúng, mã băm được nâng cấp
  tự động mà không đổi mật khẩu.
- Không tự gộp tài khoản chỉ vì trùng email hoặc số điện thoại cũ. Đăng nhập
  tài khoản cũ, vào `/account/security`, xác minh lại với nhà cung cấp và
  liên kết trong vòng 10 phút sau đăng nhập.
- Đăng xuất thu hồi phiên trên máy chủ. Các phiên độc lập trên thiết bị
  khác không bị đăng xuất theo.
- OTP cũ chưa có dịch vụ gửi tin đã ngừng cấp và ngừng được chấp nhận cho ví.

## Cơ sở dữ liệu và kiểm tra

`pnpm --filter @workspace/db run migrate:auth` chỉ thêm bảng xác thực trong
**development**, không xóa hay đổi tên bảng cũ. Script sau khi merge gọi
lệnh này để tránh schema push yêu cầu xóa các bảng legacy ngoài Drizzle.
Khi Publish, dùng luồng cập nhật schema production của nền tảng; không chạy
migration từ mã khởi động hoặc build production.

Kiểm tra tích hợp cục bộ (máy chủ phải đang chạy):

```sh
pnpm --filter @workspace/api-server run test:auth
```

Kiểm tra dùng tài khoản ngẫu nhiên, xóa đúng dữ liệu thử do chính nó tạo,
không gửi SMS hay gọi nhà cung cấp thật. Đăng nhập OAuth/SMS thật cần tài khoản
dịch vụ của chủ ứng dụng; chưa thể xác nhận khi thiếu các cấu hình trên.
