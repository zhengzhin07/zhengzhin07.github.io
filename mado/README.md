# Mado 3.5.2 · Zhengzhin

[Kéo thử trên web](https://zhengzhin07.github.io/mado/) · [Repo jinsb](https://zhengzhin07.github.io/mado/repo.json) · [Nguồn một tệp](https://zhengzhin07.github.io/mado/stable.json)

**Giữ thẻ cạnh, rê đến icon rồi thả để mở app.** Chạm ngoài cửa sổ để cất các tab. Chạm lại thẻ để tiếp tục. Cửa sổ theo hướng riêng của app. Khi mở app dọc trên màn hình ngang, bấm **CHAT** để phóng vùng nhập hoặc **FIT** để xem trọn.

## Thay đổi ở 3.5.2

- Tách kích thước khung hệ thống và kích thước game ngang để tránh nội dung bị ép dẹt ở nửa trên.
- Giữ nguyên vị trí của các lớp hiển thị do UIKit quản lý. Điểm chạm đi qua phép thu phóng của cửa sổ để tới tọa độ gốc của app.
- Các lớp phụ thiếu kích thước hợp lệ không được mở rộng ra toàn cửa sổ. Khi app xác nhận hướng mới, Mado cập nhật lớp hiển thị dự phòng.
- Nếu đang mở tab từ bản trước, bấm **×** để đóng tab rồi mở lại sau khi cập nhật.

## Thay đổi ở 3.5.1

- Khi mở Liên Quân trong Mado, tab yêu cầu hướng ngang và kích thước ngang ngay cả khi game đang báo hướng dọc lúc nạp. Các mục có tên Liên Quân hoặc FC Mobile cũng được nhận diện khi tên gói thay đổi giữa khu vực.
- Với game khác đang bị ép vào khung dọc, thêm Bundle ID vào **jinsb → Tweaks → Mado → Game luôn mở tab ngang**, rồi đóng và mở lại tab.
- Điều chỉnh chỉ áp dụng cho scene do Mado đang hiển thị. Khi chuyển sang toàn màn hình, Mado trả lại thiết lập nhận hướng của game nếu phiên bản iOS có cung cấp.

## Thay đổi ở 3.5.0

- App chỉ hỗ trợ ngang mở bằng khung ngang ngay cả khi Màn hình chính đang dọc. App dọc giữ khung dọc khi mở bên cạnh game ngang.
- Mado đọc các hướng khai báo của app khi khởi chạy và cập nhật khung khi app báo đổi hướng. Khung dùng cùng tỉ lệ với nội dung.
- App dọc mặc định hiện trọn. Bấm **CHAT** nếu muốn ưu tiên ô nhập và bàn phím khi cầm ngang. Mado nhớ cỡ và chế độ của từng tab trong phiên.

## Thay đổi ở 3.4.2

- Đọc góc thực của khung UIKit trước khi xoay cửa sổ. Máy tính, thanh kính và các biểu tượng tab dùng chung hướng với màn hình.
- Cả hai chiều ngang dùng chung cỡ cửa sổ. Khoảng chừa tai thỏ đổi bên khi lật máy. Mado giữ tab đang mở và hủy thao tác kéo đang dở khi đổi hướng.
- Hỗ trợ dọc ngược khi iOS cho phép. Tùy chọn **Tự động** theo hướng của màn hình, với các hướng cố định dùng khi cần.

## Thay đổi ở 3.4.1

- Dải chọn Liquid Glass rộng 42 pt với nền trung tính, icon 22 pt và điểm sáng khi rê. Thanh điều khiển khi xoay ngang rộng 36 pt, đặt giữa cạnh cửa sổ chat.
- Bỏ lớp gradient Core Animation từng dùng cho viền gaming. Mado dùng vật liệu kính hệ thống nếu được hỗ trợ, chuyển sang blur hoặc nền tĩnh khi cần.
- Bỏ qua các cập nhật lớp giao diện đã lên lịch nếu tab cũ bị đóng, bị thu gọn hoặc đổi phiên.

## Thay đổi ở 3.4.0

- Chế độ chat ngang mở app dọc với chiều rộng mặc định 320 pt và chuyển thanh điều khiển sang bên hông. Trong cài đặt Mado có thể chọn 240–420 pt, giới hạn thực tế tùy kích thước màn hình.
- Khi cửa sổ đang mở, Mado ẩn tay nắm. Khi thu gọn, vuốt tay nắm ra mép để giấu thành vạch sáng kể cả khi còn nhiều tab. Chạm vạch sáng để mở lại.

## Cài hoặc cập nhật

- **Đã có Mado** — Vào **jinsb → Sources**, làm mới nguồn Mado, cập nhật lên **3.5.2** khi nguồn hiển thị phiên bản này rồi bật Mado. Các mục ghim cũ vẫn được giữ lại.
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
| Kéo một trong hai đầu có vạch chéo trên thanh kính | Điều chỉnh chiều rộng cửa sổ |
| Kéo tên app giữa thanh kính | Di chuyển cửa sổ trong vùng màn hình còn trống |
| Kéo ⠿ khi xoay ngang | Kéo ngang để di chuyển, kéo dọc để xem phần app bị khuất trong chế độ chat |
| FIT hoặc CHAT với app dọc khi xoay ngang | Xem toàn bộ app hoặc trở về vùng nhập phía dưới |
| ⤢ hoặc ⤡ khi cầm dọc | Phóng lớn cửa sổ, ẩn dải tab hoặc trở về cỡ vừa dùng |
| − hoặc chạm ngoài cửa sổ | Cất cả cụm tab. Số trên thẻ cho biết còn bao nhiêu tab |
| Vuốt thẻ ra sát mép | Giấu icon và số tab, chỉ để lại một vạch sáng |
| Chạm thẻ hoặc vạch sáng | Mở lại tab vừa xem |
| × | Đóng tab đang xem và quay lại tab dùng trước đó |
| Thả icon vào ô tên lửa | Yêu cầu iOS mở app toàn màn hình |
| Chạm vùng tối ngoài dải chọn | Hủy chọn và trở về cửa sổ |

Mặc định mỗi trang có tối đa 6 app. Mũi tên chỉ hiện khi có nhiều trang. Danh sách phụ thuộc vào các app jinsb có thể hiển thị và loại trừ app đang ở toàn màn hình, app ẩn hoặc cần xác thực. Nhấn giữ icon ngoài màn hình chính và chọn **Mở trong Mado** nếu đã bật tùy chọn tương ứng.

### Thanh kính và xoay ngang

Thẻ cạnh, dải chọn app, thanh điều khiển và dải tab dùng hiệu ứng Liquid Glass nếu iOS và jinsb hỗ trợ. Khi rê qua icon, vùng kính sáng di chuyển theo lựa chọn. Nếu hiệu ứng gốc không khả dụng, Mado dùng lớp mờ hoặc nền có màu để giữ độ tương phản.

Mặc định Mado ưu tiên hướng thực của màn hình. Khi UIKit giữ khung dọc trong game ngang, Mado dùng hướng do game báo. Cỡ và vị trí cửa sổ được ghi nhớ riêng cho chiều dọc và ngang trong phiên. Khi xoay giữa chừng, thao tác kéo đang dở được hủy. Với app dọc, CHAT phóng theo chiều rộng và giữ sát đáy, nên phần đầu có thể bị khuất. Kéo ⠿ xuống để xem phần đầu. Kéo lên để quay lại phần cuối, hoặc bấm FIT rồi CHAT. Nếu bàn phím riêng của app cao và che ô nhập, hãy giảm chiều rộng bằng hai đầu thanh kính. Mado không đổi kích thước bàn phím hệ thống.

Chạm bên ngoài khi dải chọn đang mở sẽ đóng dải chọn trước. Khi cửa sổ đang hiện, lần chạm bên ngoài dùng để thu gọn, nên hãy chạm lần tiếp theo để thao tác với game. Nút × đóng tab hiện tại. Nút − và thao tác chạm bên ngoài giữ các tab.

Nếu thẻ vẫn nằm ở mép trên khi chơi game, vào **jinsb → Tweaks → Mado → Hướng Mado khi dùng app hoặc chơi game**. Chọn **Ngang · tai thỏ trái** hoặc **Ngang · tai thỏ phải** theo vị trí tai thỏ. Chọn lại **Tự động** khi dùng xong.

### Tiếng và rung

Trong **jinsb → Tweaks → Mado**, bật hoặc tắt riêng **Tiếng tách khi kéo và đổi tab** và **Rung nhẹ khi kéo và đổi tab**. Hai tùy chọn bật mặc định. Mado giới hạn số lần phản hồi khi rê nhanh. Mỗi lần sắp phát tiếng tách, Mado kiểm tra trạng thái âm thanh của iOS. Nếu có nhạc, có tín hiệu yêu cầu im lặng hoặc không đọc được trạng thái, Mado bỏ qua tiếng tách và giữ rung theo cài đặt. Ứng dụng vừa mở vẫn có thể tự phát âm thanh và tạm dừng nhạc. Âm báo và rung phụ thuộc vào chế độ âm thanh, cài đặt cảm ứng hệ thống và khả năng của bản jinsb đang dùng.

### Dữ liệu và giới hạn

Mado giữ danh sách tab trong phiên và chỉ hiển thị một app tại một thời điểm. iOS quản lý app nền nên có thể tải lại nội dung khi thiếu bộ nhớ. Khi phát hiện máy khóa hoặc khi tắt Mado, tiện ích xóa danh sách tab trong phiên. App đã ghim, vị trí thẻ và định danh app vừa chọn được lưu trên máy.

## Kiểm tra trên iPhone

Bấm **Thử app ngang** hoặc **Thử app dọc** trên web để so sánh khung. Chọn **CHAT** khi xoay ngang để dùng bàn phím mẫu. Tin nhắn mẫu chỉ tồn tại trong trang, không được gửi ra ngoài. Mã điều khiển đã được thử trong môi trường mô phỏng. Chưa kiểm tra trên iPhone thật. Việc hiển thị app, bàn phím và xoay màn hình còn tùy phiên bản jinsb, iOS và ứng dụng. Nên thử Ghi chú ở chế độ dọc trước. Nếu app chưa hiện, mở app bình thường, về màn hình chính rồi chọn lại trong Mado.

## Mã nguồn và giấy phép

Zhengzhin sửa ngày 01/01/2027 từ [PullOverX 2.1.0](https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341), của c1d3rDev, mlgm, akusio và ChiinL. Dự án liên quan gồm [jinsb của 34306](https://github.com/34306/jinsb) và [PullOver-X của mlgm66](https://github.com/mlgm66/PullOver-X). Bản 3.2 thêm nhiều tab, thanh điều khiển, lật trang và phản hồi bằng âm thanh, rung. Bản 3.3 thêm thanh kính, thay đổi kích thước bằng hai góc, xử lý xoay ngang và tự bỏ qua tiếng tách khi có nhạc. Đã bỏ bảng chọn ba mục và nút bốn ô của Mado. Mado không tích hợp AppData. Mã Mado 3 được cung cấp theo [GNU GPL v3](LICENSE), không kèm bảo hành.

Mã thiết bị có thể sửa trực tiếp ở [tweak.js](tweak.js), thông tin gói ở [package.json](package.json). Chạy `python3 build.py` trong thư mục này để dựng hai nguồn và mã SHA-256 của gói. Chạy `node --test gestures.test.cjs overlay.test.cjs orientation.test.cjs` để kiểm tra cử chỉ, trạng thái tab và tọa độ xoay trong môi trường mô phỏng. [Phiên bản cũ 1.0.0](v1.json) dành riêng cho MilkyWay, cùng định danh gói. Dùng một phiên bản mỗi lần.
