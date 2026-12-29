# Mạnh store

Cửa hàng công nghệ có hai khu vực. Khách hàng tạo tài khoản, mua sắm và theo dõi đơn của mình. Quản trị viên theo dõi doanh thu, quản lý sản phẩm, tồn kho, đơn hàng và tài khoản.

## Chạy dự án

Dùng Node.js 22.13 trở lên. Nếu máy đã có Node.js 24 qua nvm, chạy `nvm use 24` trước.

```sh
npm ci
npm run dev
```

| Khu vực | Đường dẫn |
| --- | --- |
| Cửa hàng | `http://localhost:5173/` |
| Đăng ký khách hàng | `http://localhost:5173/#/dang-ky` |
| Quản trị | `http://localhost:5173/#/quan-tri` |

Máy chủ tạo tài khoản quản trị ở lần chạy đầu. Email và mật khẩu nằm trong `.store-data/admin-access.txt` với quyền đọc của chủ tệp. Không đưa tệp này vào mã nguồn hoặc chia sẻ nó. Nếu đã đăng nhập bằng tài khoản khách, đăng xuất trước khi chuyển sang quản trị hoặc dùng một phiên trình duyệt riêng.

`npm test` chạy kiểm thử thanh toán, phân quyền, tồn kho và vòng đời đơn. `npm run build` tạo bản giao diện trong `dist`. Dùng `npm run preview` để thử bản build cùng API và dữ liệu SQLite.

## Tài khoản demo

Chạy `npm ci` sau khi clone dự án, rồi chạy `npm run dev:demo`. Mở địa chỉ Vite hiện trong terminal, thường là `http://localhost:5173`.

| Vai trò | Trang đăng nhập | Tên đăng nhập | Mật khẩu |
| --- | --- | --- | --- |
| Quản trị viên | `/#/quan-tri` | `admin` | `12345678` |
| Khách hàng | `/#/dang-nhap` | `user` | `12345678` |

Chế độ demo tự tạo hai tài khoản khi khởi động và lưu dữ liệu riêng trong `.store-data/demo`. Dùng các tài khoản này để thử ứng dụng cục bộ.

## Kịch bản trình diễn

1. Đăng ký tài khoản khách hàng, tìm sản phẩm bằng ô gợi ý, xem thư viện ảnh và thêm sản phẩm vào giỏ. Chọn một trong bốn phương thức thanh toán mô phỏng để đặt hàng.
2. Mở quản trị bằng tài khoản riêng. Xác nhận đơn, sau đó chuyển sang đang giao và đã giao, hoặc hủy khi còn chờ xác nhận hay đã xác nhận. Khi hủy, số lượng được trả về kho.
3. Quay lại tài khoản khách hàng để thấy trạng thái mới. Thử đăng nhập bằng tài khoản khách khác để kiểm tra lịch sử riêng.
4. Tại trang Sản phẩm của quản trị, thêm hoặc chỉnh sửa sản phẩm, giá, tồn kho, ảnh chính, ảnh thư viện, thông số và trạng thái hiển thị. Kiểm tra thay đổi tại cửa hàng.
5. Xem biểu đồ tại trang Tổng quan, tải Excel tại trang Đơn hàng và chỉnh sửa tài khoản tại trang Người dùng. Đơn được lưu trữ vẫn có trong lịch sử của khách hàng.

Sản phẩm, ảnh tải lên, tài khoản, phiên đăng nhập, giỏ đã đăng nhập và đơn hàng lưu trong SQLite ở `.store-data`. Giỏ của khách chưa đăng nhập lưu theo trình duyệt và được nhập vào giỏ tài khoản sau khi đăng nhập. Các đơn từ phiên bản chỉ lưu trong trình duyệt vẫn nằm trong bộ nhớ trình duyệt.

## Cấu trúc

| Thành phần | Vai trò |
| --- | --- |
| `src/features/catalog`, `cart`, `checkout`, `orders`, `content` | Giao diện mua sắm, đơn hàng và bài viết |
| `src/features/account` | Giao diện đăng ký, đăng nhập và tài khoản |
| `src/features/admin` | Biểu đồ doanh thu, kho, đơn hàng và tài khoản |
| `server` | API, phiên đăng nhập, phân quyền, giỏ hàng, đặt đơn, cập nhật kho và xuất Excel |
| `shared` | Danh mục, phí giao hàng, trạng thái, phương thức và dữ liệu khởi tạo |
| `packages/payment` | Các phương thức dùng chung giao diện `IPayment` |

Thanh toán chạy mô phỏng. Có thể chạy riêng `npm run demo:payment -- wallet 500000`. Dự án hiện dành cho chạy cục bộ.
