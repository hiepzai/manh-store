# Cấu phần dùng chung giữa Mạnh store và Rạp Mây

**Tổng cộng 11 cấu phần được tái sử dụng** gồm 10 cấu phần giao diện React và 1 cấu phần nghiệp vụ thanh toán. Đây là thư mục chứa mã nguồn của cả hai gói dùng chung.

## 10 cấu phần giao diện trong `@cop-store/ui`

| STT | Cấu phần          | Vị trí sử dụng ở Rạp Mây                                                     | Mã nguồn                                          |
| --- | ----------------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| 1   | `HeaderBar`       | Khung đầu trang chứa logo, điều hướng và ô tìm phim                          | [HeaderBar.tsx](ui/src/HeaderBar.tsx)             |
| 2   | `NavMenu`         | Menu tài khoản và menu trên điện thoại                                       | [HeaderBar.tsx](ui/src/HeaderBar.tsx)             |
| 3   | `SkipLink`        | Liên kết đến nội dung chính khi dùng bàn phím                                | [SkipLink.tsx](ui/src/SkipLink.tsx)               |
| 4   | `SearchBar`       | Ô tìm phim và danh sách gợi ý                                                | [SearchBar.tsx](ui/src/SearchBar.tsx)             |
| 5   | `PaymentSelector` | Chọn phương thức thanh toán, xem số dư ví hoặc mã QR chuyển khoản thử nghiệm | [PaymentSelector.tsx](ui/src/PaymentSelector.tsx) |
| 6   | `OrderSummary`    | Tóm tắt phim, suất chiếu, ghế và giá vé trước khi xác nhận                   | [OrderSummary.tsx](ui/src/OrderSummary.tsx)       |
| 7   | `PriceBreakdown`  | Hiển thị các dòng tính tiền trong tóm tắt và chi tiết vé                     | [OrderSummary.tsx](ui/src/OrderSummary.tsx)       |
| 8   | `StatusBadge`     | Nhãn trạng thái vé trong trang khách hàng và quản trị                        | [StatusBadge.tsx](ui/src/StatusBadge.tsx)         |
| 9   | `Notification`    | Thông báo đặt vé, hủy vé hoặc lỗi xử lý                                      | [Notification.tsx](ui/src/Notification.tsx)       |
| 10  | `EmptyState`      | Hiển thị khi chưa có vé, cần đăng nhập hoặc không tìm thấy phim              | [EmptyState.tsx](ui/src/EmptyState.tsx)           |

Gói giao diện export các cấu phần tại [ui/src/index.ts](ui/src/index.ts). Rạp Mây import chúng trong `src/main.jsx`, `src/films.jsx`, `src/tickets.jsx`, `src/accounts.jsx` và `src/admin.jsx` của dự án Rạp Mây.

## 1 cấu phần nghiệp vụ trong `@cop-store/payment`

Mạnh store gọi trực tiếp gói TypeScript. Backend Python của Rạp Mây gọi chính gói này qua HTTP khi đặt vé, xác nhận thu tiền mặt hoặc hoàn tiền thử nghiệm.

- [payment/src/IPayment.ts](payment/src/IPayment.ts) định nghĩa hợp đồng của các phương thức thanh toán.
- [payment/src/paymentMethods.ts](payment/src/paymentMethods.ts) đăng ký bốn phương thức gồm tiền mặt, chuyển khoản, thẻ và ví điện tử. Các lớp này là bốn triển khai của cùng một cấu phần nghiệp vụ.
- [payment/src/transaction.ts](payment/src/transaction.ts) kiểm tra giao dịch, tính số dư ví và cập nhật trạng thái thu hoặc hoàn tiền.
- [payment/http.mjs](payment/http.mjs) cung cấp API cho Rạp Mây. Phía Python gọi API từ hàm `provider_request` trong `cinema.py`.
