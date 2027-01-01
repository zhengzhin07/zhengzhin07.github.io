# Mado 3.3.0 · Zhengzhin

[Kéo thử trên web](https://zhengzhin07.github.io/mado/) · [Repo jinsb](https://zhengzhin07.github.io/mado/repo.json) · [Nguồn một tệp](https://zhengzhin07.github.io/mado/stable.json)

**Giữ thẻ cạnh, rê đến icon rồi thả tay để mở app.** Bấm **＋** ở cuối dải tab để thêm app. Chạm một icon trong dải để chuyển tab. Thanh điều khiển nằm dưới cửa sổ.

## Cài hoặc cập nhật

- **Đã có Mado** — Vào **jinsb → Sources**, làm mới nguồn Mado, cập nhật lên **3.3.0** rồi bật Mado. Các mục ghim cũ vẫn được giữ lại.
- **Cài lần đầu** — Vào **jinsb → Sources → +**, dán `https://zhengzhin07.github.io/mado/repo.json` rồi chọn Mado. Nếu trình đọc nguồn cần gói nhúng sẵn, dùng `https://zhengzhin07.github.io/mado/stable.json`. Chỉ cần thêm một nguồn.
- Nếu đang bật một tiện ích cửa sổ nổi khác, nên tắt tiện ích đó trước khi thử để tránh trùng cử chỉ. Có thể dùng Mado độc lập trong jinsb.

## Cách dùng

Mở Ghi chú, bấm **＋** rồi chọn app thứ hai. Chạm icon Ghi chú trong dải tab để quay lại. Khi có nhiều tab, vuốt dọc dải này để xem các tab còn lại. Mỗi app có một tab. Nếu chuyển thẻ sang bên trái, dải tab cũng đổi bên.

| Thao tác | Kết quả |
|---|---|
| Giữ thẻ cạnh và rê qua dải icon | Phóng to icon dưới ngón tay, thả để mở app |
| ▲ hoặc ▼ | Xem trang trước hoặc trang sau. Số phía trên cho biết trang hiện tại |
| ＋ | Thêm tab từ dải icon, ưu tiên app chưa mở |
| ☆ hoặc ★ | Ghim lên đầu dải hoặc bỏ ghim |
| Kéo một trong hai đầu có vạch chéo trên thanh kính | Phóng to hoặc thu nhỏ liên tục theo tỉ lệ của app |
| Kéo tên app giữa thanh kính | Di chuyển cửa sổ trong vùng màn hình còn trống |
| ⤢ hoặc ⤡ | Phóng lớn cửa sổ, ẩn dải tab hoặc trở về cỡ vừa dùng |
| − hoặc vuốt thẻ ra mép | Cất cả cụm tab. Số trên thẻ cho biết còn bao nhiêu tab |
| Chạm thẻ đang thu gọn | Mở lại tab vừa xem |
| × | Đóng tab đang xem và quay lại tab dùng trước đó |
| Thả icon vào ô tên lửa | Yêu cầu iOS mở app toàn màn hình |
| Chạm vùng tối ngoài dải chọn | Hủy chọn và trở về cửa sổ |

Mặc định mỗi trang có tối đa 6 app. Mũi tên chỉ hiện khi có nhiều trang. Danh sách phụ thuộc vào các app jinsb có thể hiển thị và loại trừ app đang ở toàn màn hình, app ẩn hoặc cần xác thực. Nhấn giữ icon ngoài màn hình chính và chọn **Mở trong Mado** nếu đã bật tùy chọn tương ứng.

### Thanh kính và xoay ngang

Thẻ cạnh, dải chọn app, thanh kéo dưới cửa sổ và dải tab dùng hiệu ứng Liquid Glass nếu iOS và jinsb hỗ trợ. Khi rê qua icon, vùng kính sáng di chuyển theo lựa chọn. Nếu hiệu ứng gốc không khả dụng, Mado dùng lớp mờ hoặc nền có màu để giữ độ tương phản.

Mặc định Mado tự xoay theo app đang mở. Cỡ và vị trí cửa sổ được ghi nhớ riêng cho chiều dọc và ngang trong phiên. Khi xoay giữa chừng, thao tác kéo đang dở được hủy. App chỉ hỗ trợ chiều dọc có thể hiển thị hẹp hơn khi chơi game ngang.

Nếu thẻ vẫn nằm ở mép trên khi chơi game, vào **jinsb → Tweaks → Mado → Hướng Mado khi dùng app hoặc chơi game**. Chọn **Ngang · tai thỏ trái** hoặc **Ngang · tai thỏ phải** theo vị trí tai thỏ. Chọn lại **Tự động** khi dùng xong.

### Tiếng và rung

Trong **jinsb → Tweaks → Mado**, bật hoặc tắt riêng **Tiếng tách khi kéo và đổi tab** và **Rung nhẹ khi kéo và đổi tab**. Hai tùy chọn bật mặc định. Mado giới hạn số lần phản hồi khi rê nhanh. Mỗi lần sắp phát tiếng tách, Mado kiểm tra trạng thái âm thanh của iOS. Nếu có nhạc, có tín hiệu yêu cầu im lặng hoặc không đọc được trạng thái, Mado bỏ qua tiếng tách và giữ rung theo cài đặt. Ứng dụng vừa mở vẫn có thể tự phát âm thanh và tạm dừng nhạc. Âm báo và rung phụ thuộc vào chế độ âm thanh, cài đặt cảm ứng hệ thống và khả năng của bản jinsb đang dùng.

### Dữ liệu và giới hạn

Mado giữ danh sách tab trong phiên và chỉ hiển thị một app tại một thời điểm. iOS quản lý app nền nên có thể tải lại nội dung khi thiếu bộ nhớ. Khi phát hiện máy khóa hoặc khi tắt Mado, tiện ích xóa danh sách tab trong phiên. App đã ghim, vị trí thẻ và định danh app vừa chọn được lưu trên máy.

## Kiểm tra trên iPhone

Trang web dùng ứng dụng mẫu để minh họa cử chỉ. Mã điều khiển đã được thử trong môi trường mô phỏng. Chưa kiểm tra trên iPhone thật. Việc hiển thị app, bàn phím và xoay màn hình còn tùy phiên bản jinsb, iOS và ứng dụng. Nên thử Ghi chú ở chế độ dọc trước. Nếu app chưa hiện, mở app bình thường, về màn hình chính rồi chọn lại trong Mado.

## Mã nguồn và giấy phép

Zhengzhin sửa ngày 01/01/2027 từ [PullOverX 2.1.0](https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341), của c1d3rDev, mlgm, akusio và ChiinL. Dự án liên quan gồm [jinsb của 34306](https://github.com/34306/jinsb) và [PullOver-X của mlgm66](https://github.com/mlgm66/PullOver-X). Bản 3.2 thêm nhiều tab, thanh điều khiển, lật trang và phản hồi bằng âm thanh, rung. Bản 3.3 thêm thanh kính, thay đổi kích thước bằng hai góc, xử lý xoay ngang và tự bỏ qua tiếng tách khi có nhạc. Đã bỏ bảng chọn ba mục và nút bốn ô của Mado. Mado không tích hợp AppData. Mã Mado 3 được cung cấp theo [GNU GPL v3](LICENSE), không kèm bảo hành.

Mã thiết bị có thể sửa trực tiếp ở [tweak.js](tweak.js), thông tin gói ở [package.json](package.json). Chạy `python3 build.py` trong thư mục này để dựng hai nguồn và mã SHA-256 của gói. [Phiên bản cũ 1.0.0](v1.json) dành riêng cho MilkyWay, cùng định danh gói. Dùng một phiên bản mỗi lần.
