# Mado 2.0.0 · Zhengzhin

[Thử giao diện](https://zhengzhin07.github.io/mado/) · [Nguồn mới](https://zhengzhin07.github.io/mado/repo.json) · [Nguồn một tệp](https://zhengzhin07.github.io/mado/stable.json)

Mado 2 mở cửa sổ từ nút cạnh hoặc menu biểu tượng trong jinsb. Phiên bản 2 chạy riêng, không cần bật MilkyWay. Nếu đã có nguồn Mado v1, làm mới nguồn ấy để nhận bản cập nhật. Chỉ thêm một trong hai địa chỉ.

1. Vào **Sources → +** trong jinsb, dán `https://zhengzhin07.github.io/mado/repo.json`.
2. Tắt PullOverX và MilkyWay nếu đang dùng để tránh hai bộ điều khiển trùng nhau. Cập nhật và bật **Mado 2.0.0**.
3. Chạm nút cạnh để chọn app hoặc nhấn giữ biểu tượng trên màn hình chính rồi chọn **Mở trong Mado**. Nên thử Ghi chú hoặc Máy tính trước.

| Thao tác | Kết quả |
|---|---|
| Nhấn giữ nút cạnh hoặc kéo vào trong | Mở bảng Gần đây, Đã ghim và Tất cả |
| Chạm nút cạnh khi có cửa sổ | Ẩn hoặc hiện lại cả nhóm |
| Kéo dọc nút cạnh | Đổi vị trí |
| ＋, ☆ | Mở thêm ứng dụng, ghim hoặc bỏ ghim |
| Kéo thanh tiêu đề | Di chuyển cửa sổ. Kéo qua mép để cất thành thẻ |
| Chạm thẻ hoặc kéo vào trong 30 pt | Khôi phục cửa sổ |
| Dấu trừ hoặc chạm hai lần tiêu đề | Thu gọn thành thanh nhỏ, chạm để mở lại |
| Kéo một trong hai góc dưới | Thay đổi kích thước |
| ⤢, × | Mở toàn màn hình, đóng cửa sổ |

Mặc định tối đa 4 cửa sổ, có thể chỉnh từ 1 đến 6. Khi đủ, hãy chọn một cửa sổ để đóng trước. Mado ghi nhớ ứng dụng đã ghim, ứng dụng vừa chọn, vị trí nút và tối đa 24 vị trí cửa sổ trên máy. Khi phát hiện màn hình khóa, Mado đóng các cửa sổ nổi. Script không gửi dữ liệu qua mạng. Không có AppData hay LiquidFlow trong gói này.

Trang web minh họa cử chỉ với dữ liệu mẫu. Đã thử mã điều khiển cửa sổ bằng mô phỏng. Chưa kiểm tra với iPhone thật. Việc hiển thị app, bàn phím và xoay màn hình phụ thuộc phiên bản jinsb, iOS và từng ứng dụng. Nếu ứng dụng không hiện, thử mở bình thường, về màn hình chính và chọn lại. Tắt Mado nếu cần ngừng sử dụng.

## Mã nguồn và giấy phép

Zhengzhin sửa ngày 01/01/2027 từ [PullOverX 2.1.0](https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341), của c1d3rDev, mlgm, akusio và ChiinL. Dự án liên quan gồm [jinsb của 34306](https://github.com/34306/jinsb) và [PullOver-X của mlgm66](https://github.com/mlgm66/PullOver-X). Bản sửa thay menu, thẻ cạnh, cách thu gọn, cách xử lý giới hạn cửa sổ, các tùy chọn và quản lý trạng thái. Gỡ tích hợp AppData. Mã Mado 2 được cung cấp theo [GNU GPL v3](LICENSE), không kèm bảo hành.

Mã thiết bị có thể sửa trực tiếp ở [tweak.js](tweak.js), thông tin gói ở [package.json](package.json). Chạy `python3 build.py` trong thư mục này để dựng hai nguồn và mã SHA-256 của gói. [Phiên bản cũ 1.0.0](v1.json) dành riêng cho MilkyWay, cùng định danh gói. Dùng một phiên bản mỗi lần.
