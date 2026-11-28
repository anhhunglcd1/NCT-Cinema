# NCT Cinema

Hệ thống xem lịch chiếu, chọn ghế, giữ chỗ 5 phút, thanh toán và quản trị rạp phim.

| Thư mục | Nội dung |
| --- | --- |
| `frontend/` | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, shadcn/ui |
| `backend/` | Spring Boot 4.1, Spring Security (session + CSRF), JPA, MySQL hoặc H2 local, VNPAY sandbox |

## Chạy local (Windows) — bấm 1 file

**Bấm đúp `CHAY_TAT_CA.bat`** để tải công cụ còn thiếu, tạo `backend/.env` và khởi động cả backend lẫn frontend.

### Thanh toán khi chạy local

- Mặc định demo dùng **thanh toán mô phỏng** (`PAYMENT_PROVIDER=mock`, `MOCK_PAYMENTS_ENABLED=true`).
- Muốn thử VNPAY sandbox: điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` và đặt `PAYMENT_PROVIDER=vnpay`.

## Kiểm tra

```powershell
cd frontend
npm run typecheck
npm run lint
npm test
```

```powershell
cd backend
.\mvnw.cmd test
```
