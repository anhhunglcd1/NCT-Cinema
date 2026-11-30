# NCT Cinema

Hệ thống xem lịch chiếu, chọn ghế, giữ chỗ 5 phút, thanh toán và quản trị rạp phim. Một repo gồm:

| Thư mục | Nội dung |
| --- | --- |
| `frontend/` | Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form + Zod, Vitest |
| `backend/` | Spring Boot 4.1, Spring Security (session + CSRF), JPA, MySQL hoặc H2 local, VNPAY sandbox |

## Chạy local (Windows) — bấm 1 file

**Bấm đúp `CHAY_TAT_CA.bat`.** Script tự làm hết:

1. Tải công cụ còn thiếu vào thư mục `tools/` (JDK; Node nếu máy chưa có).
2. Tạo `backend/.env` với mật khẩu admin ngẫu nhiên.
3. Mở 2 cửa sổ *NCT Cinema - Backend* và *NCT Cinema - Frontend*.
4. Chờ hệ thống sẵn sàng rồi mở trình duyệt tại http://localhost:3000. Tài khoản admin được in ra màn hình.

Lần đầu cần Internet và mất vài phút (tải JDK, thư viện Maven, `npm ci`). Các lần sau chỉ khoảng 30 giây. Muốn tắt thì đóng 2 cửa sổ Backend/Frontend.

Lưu ý: đặt thư mục dự án ở đường dẫn ngắn (ví dụ `C:\NCT-Cinema` hoặc trên Desktop). Đường dẫn dài quá 110 ký tự sẽ vượt giới hạn 260 ký tự của Windows, script sẽ báo lỗi.

### Công cụ portable

**Không cài gì vào máy.** Mọi công cụ nằm trong thư mục `tools/` của dự án; xóa thư mục này là gỡ sạch, không đụng PATH hay registry. Muốn chỉ tải công cụ mà chưa chạy thì bấm `CAI_DAT.bat`.

| Thư mục | Nội dung |
| --- | --- |
| `tools/jdk` | Eclipse Temurin JDK 21 (~200 MB, kiểm tra SHA-256) |
| `tools/node` | Node.js 24 LTS — **chỉ tải khi máy chưa có** Node 22.22+/24.15+ (ép tải: `CAI_DAT.bat -Node`) |
| `tools/m2` | Maven và thư viện backend (tạo khi chạy backend lần đầu) |
| `tools/npm-cache` | Cache npm (tạo khi chạy frontend lần đầu) |

Không cần MySQL: profile `local` dùng H2, lưu dữ liệu thành file trong `backend/data/`.

Muốn chạy riêng từng phần thì dùng `CHAY_BACKEND.bat` và `CHAY_FRONTEND.bat`. Quản trị viên đăng nhập bằng `NCT_ADMIN_EMAIL` / `NCT_ADMIN_PASSWORD` trong `backend/.env`, rồi vào http://localhost:3000/admin.

Chạy thủ công (PowerShell, dùng JDK trong `tools/`):

```powershell
$env:JAVA_HOME = "$PWD\tools\jdk"; $env:MAVEN_USER_HOME = "$PWD\tools\m2"
cd backend
.\mvnw.cmd "-Dmaven.repo.local=$env:MAVEN_USER_HOME\repository" spring-boot:run "-Dspring-boot.run.profiles=local"
```

```powershell
cd frontend
npm ci
npm run dev
```

Muốn dùng MySQL: tạo database `cinema_booking` (xem `backend/README.md`), điền `DB_USER`/`DB_PASSWORD` trong `backend/.env` và chạy backend **không** kèm `-Dspring-boot.run.profiles=local`.

### Thanh toán khi chạy local

- Mặc định demo dùng **thanh toán mô phỏng** (`PAYMENT_PROVIDER=mock`, `MOCK_PAYMENTS_ENABLED=true`): bấm "Thanh toán mô phỏng" để xác nhận vé, không trừ tiền.
- Muốn thử VNPAY sandbox: điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, đổi `PAYMENT_PROVIDER=vnpay`, `MOCK_PAYMENTS_ENABLED=false`. VNPAY không gọi IPN về `localhost`, nên vé chỉ được xác nhận khi có địa chỉ HTTPS công khai nhận IPN (xem `backend/README.md`). Trang `/payment/return` chỉ đọc trạng thái vé từ backend, không tin tham số trên URL.

## Kiểm tra

```powershell
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

```powershell
$env:JAVA_HOME = "$PWD\tools\jdk"; $env:MAVEN_USER_HOME = "$PWD\tools\m2"
cd backend
.\mvnw.cmd "-Dmaven.repo.local=$env:MAVEN_USER_HOME\repository" test
```

## Chức năng

**Khách hàng:** danh sách phim (tìm theo tên/thể loại, lọc đang chiếu/sắp chiếu), chi tiết phim + trailer, chọn ngày/rạp/giờ, sơ đồ ghế cập nhật định kỳ, giữ ghế 5 phút có đồng hồ đếm ngược, thanh toán (VNPAY hoặc mô phỏng), trang kết quả thanh toán, vé của tôi (lọc theo trạng thái, xem chi tiết, hủy vé), đăng ký/đăng nhập/đăng xuất, giao diện sáng/tối.

**Quản trị:** doanh thu theo khoảng ngày (theo ngày, theo phim, xuất CSV), CRUD phim, rạp, phòng chiếu, khóa/mở từng ghế, CRUD suất chiếu (backend chặn trùng lịch), danh sách và hủy vé.
