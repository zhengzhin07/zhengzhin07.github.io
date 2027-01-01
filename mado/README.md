# Mado 3.1.0 · Zhengzhin

[Kéo thử trên web](https://zhengzhin07.github.io/mado/) · [Repo jinsb](https://zhengzhin07.github.io/mado/repo.json) · [Nguồn một tệp](https://zhengzhin07.github.io/mado/stable.json)

**Giữ thẻ cạnh → rê lên xuống để chọn → thả tay khi icon phóng to.** Ứng dụng trượt vào từ cạnh màn hình. Thẻ nhỏ mang icon của app vừa mở đi theo mép bảng khi kéo ra để cất.

## Cài hoặc cập nhật

- **Đã có Mado** — Vào **jinsb → Sources**, làm mới nguồn Mado, cập nhật lên **3.1.0** rồi bật Mado. Các mục ghim cũ vẫn được giữ lại.
- **Cài lần đầu** — Vào **jinsb → Sources → +**, dán `https://zhengzhin07.github.io/mado/repo.json` rồi chọn Mado. Nếu trình đọc nguồn cần gói nhúng sẵn, dùng `https://zhengzhin07.github.io/mado/stable.json`. Chỉ cần thêm một nguồn.
- Nếu đang bật một tiện ích cửa sổ nổi khác, nên tắt tiện ích đó trước khi thử để tránh trùng cử chỉ. Có thể dùng Mado độc lập trong jinsb.

## Cách dùng

Thử với Ghi chú khi đang ở màn hình chính. Giữ thẻ khoảng một phần tư giây để gọi dải icon rồi rê ngón tay đến Ghi chú. Thả tay để mở. Muốn cất, vuốt chính thẻ Ghi chú trở ra mép màn hình.

| Thao tác | Kết quả |
|---|---|
| Giữ thẻ, rê dọc dải rồi thả trên một icon | Mở app trong bảng trượt |
| Kéo thẻ vào trong rồi tiếp tục rê dọc | Chọn app trong cùng một lần chạm |
| Chạm thẻ khi bảng đang đóng, sau đó chạm icon | Mở app bằng hai lần chạm riêng |
| Kéo icon vào ô tên lửa giữa màn hình rồi thả | Yêu cầu iOS mở app toàn màn hình |
| Chạm vùng tối ngoài dải icon | Hủy chọn |
| Chạm nút bốn ô ở cạnh đối diện | Xem **Gần đây**, **Đã ghim** và **Tất cả** |
| Chạm **☆** hoặc **★** trong danh sách | Ghim app lên đầu dải hoặc bỏ ghim |
| Nhấn giữ thẻ khi đang mở app | Chọn app khác để thay app hiện tại |
| Vuốt thẻ ra cạnh hoặc chạm một lần khi bảng đang mở | Cất bảng, giữ icon app trên thẻ |
| Kéo thẻ lên xuống ngay khi vừa chạm | Đổi vị trí thẻ |

Mặc định dải có tối đa sáu icon. Mado ưu tiên app đã ghim, rồi thêm app vừa dùng và app gần đây. Có thể chuyển thẻ sang cạnh trái, điều chỉnh số icon, độ rộng bảng và độ dài thao tác kéo. Mado lưu vị trí thẻ, app vừa chọn và các mục ghim trên máy. Khi phát hiện màn hình khóa, Mado cất bảng và dải icon.

## Kiểm tra trên iPhone

Trang web dùng ứng dụng mẫu để minh họa cử chỉ. Mã điều khiển đã được thử trong môi trường mô phỏng. Chưa kiểm tra trên iPhone thật. Việc hiển thị app, bàn phím và xoay màn hình còn tùy phiên bản jinsb, iOS và ứng dụng. Nên thử Ghi chú ở chế độ dọc trước. Nếu app chưa hiện, mở app bình thường, về màn hình chính rồi chọn lại trong Mado.

## Mã nguồn và giấy phép

Zhengzhin sửa ngày 01/01/2027 từ [PullOverX 2.1.0](https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341), của c1d3rDev, mlgm, akusio và ChiinL. Dự án liên quan gồm [jinsb của 34306](https://github.com/34306/jinsb) và [PullOver-X của mlgm66](https://github.com/mlgm66/PullOver-X). Bản 3.1 thêm thẻ mang icon app, thao tác rê dọc để chọn và vùng thả để mở toàn màn hình. Mado không tích hợp AppData. Mã Mado 3 được cung cấp theo [GNU GPL v3](LICENSE), không kèm bảo hành.

Mã thiết bị có thể sửa trực tiếp ở [tweak.js](tweak.js), thông tin gói ở [package.json](package.json). Chạy `python3 build.py` trong thư mục này để dựng hai nguồn và mã SHA-256 của gói. [Phiên bản cũ 1.0.0](v1.json) dành riêng cho MilkyWay, cùng định danh gói. Dùng một phiên bản mỗi lần.
