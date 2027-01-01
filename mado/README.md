# Mado 3.0.0 · Zhengzhin

[Kéo thử trên web](https://zhengzhin07.github.io/mado/) · [Repo jinsb](https://zhengzhin07.github.io/mado/repo.json) · [Nguồn một tệp](https://zhengzhin07.github.io/mado/stable.json)

**Kéo tay nắm vào trong → chọn một biểu tượng → ứng dụng trượt vào.** Mado chỉ mở một ứng dụng trong bảng. Kể cả khi vừa cất bảng, lần kéo tiếp theo vẫn hiện dải biểu tượng trước.

## Cài hoặc cập nhật

- **Đã có Mado** — Vào **jinsb → Sources**, làm mới nguồn Mado, cập nhật lên **3.0.0** rồi bật Mado. Bản 3 giữ định danh gói và danh sách đã ghim của bản 2.
- **Cài lần đầu** — Vào **jinsb → Sources → +**, dán `https://zhengzhin07.github.io/mado/repo.json` rồi chọn Mado. Nếu trình đọc nguồn cần gói nhúng sẵn, dùng `https://zhengzhin07.github.io/mado/stable.json`. Chỉ cần thêm một nguồn.
- Nếu đang bật một tiện ích cửa sổ nổi khác, nên tắt tiện ích đó trước khi thử để tránh trùng cử chỉ. Có thể dùng Mado độc lập trong jinsb.

## Cách dùng

| Thao tác | Kết quả |
|---|---|
| Kéo tay nắm từ cạnh vào hoặc chạm khi bảng đang đóng | Hiện dải app đã ghim và app gần đây |
| Chạm một icon | Mở app đã chọn trong bảng trượt |
| Chạm **•••** | Xem **Gần đây**, **Đã ghim** và **Tất cả** |
| Chạm **☆** hoặc **★** trong danh sách | Ghim app lên đầu dải hoặc bỏ ghim |
| Nhấn giữ tay nắm khi đang mở app | Chọn app khác để thay app hiện tại |
| Kéo tay nắm ra cạnh hoặc chạm một lần | Cất dải icon hoặc bảng đang hiện |
| Kéo tay nắm lên hoặc xuống | Đổi vị trí tay nắm |

Trong tùy chọn Mado, có thể chuyển tay nắm sang cạnh trái, điều chỉnh số icon, độ rộng bảng và độ dài thao tác kéo. Mado ghi nhớ vị trí tay nắm, app vừa chọn và các mục ghim trên thiết bị. Khi phát hiện màn hình khóa, Mado cất bảng và dải icon.

## Kiểm tra trên iPhone

Trang web dùng ứng dụng mẫu để minh họa cử chỉ. Mã điều khiển đã được thử trong môi trường mô phỏng. Chưa kiểm tra trên iPhone thật. Việc hiển thị app, bàn phím và xoay màn hình còn tùy phiên bản jinsb, iOS và ứng dụng. Nên thử Ghi chú ở chế độ dọc trước. Nếu app chưa hiện, mở app bình thường, về màn hình chính rồi chọn lại trong Mado.

## Mã nguồn và giấy phép

Zhengzhin sửa ngày 01/01/2027 từ [PullOverX 2.1.0](https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341), của c1d3rDev, mlgm, akusio và ChiinL. Dự án liên quan gồm [jinsb của 34306](https://github.com/34306/jinsb) và [PullOver-X của mlgm66](https://github.com/mlgm66/PullOver-X). Bản 3 dùng một bảng trượt duy nhất, thêm dải biểu tượng và thay đổi cử chỉ chọn ứng dụng. Mado không tích hợp AppData. Mã Mado 3 được cung cấp theo [GNU GPL v3](LICENSE), không kèm bảo hành.

Mã thiết bị có thể sửa trực tiếp ở [tweak.js](tweak.js), thông tin gói ở [package.json](package.json). Chạy `python3 build.py` trong thư mục này để dựng hai nguồn và mã SHA-256 của gói. [Phiên bản cũ 1.0.0](v1.json) dành riêng cho MilkyWay, cùng định danh gói. Dùng một phiên bản mỗi lần.
