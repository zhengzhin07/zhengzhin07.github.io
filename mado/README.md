# Mado 1.0.0 · Zhengzhin

[Trang thử trên điện thoại](https://zhengzhin07.github.io/mado/) · [Nguồn cho jinsb](https://zhengzhin07.github.io/mado/stable.json)

Mado bổ sung thẻ cạnh cho cửa sổ đã mở bằng MilkyWay trong jinsb. Mỗi thẻ thuộc về một cửa sổ. Mado không tự mở ứng dụng hay giữ ứng dụng chạy nền.

1. Vào **Sources → +** trong jinsb và dán `https://zhengzhin07.github.io/mado/stable.json`.
2. Chọn **Mado**. Bật cả **MilkyWay** và **Mado**.
3. Mở trình đa nhiệm rồi nhấn giữ thẻ ứng dụng. Khi cửa sổ nổi xuất hiện, kéo thanh tiêu đề qua mép trái hoặc phải và thả tay. Bấm nút thu nhỏ cũng cất được cửa sổ.
4. Chạm thẻ cạnh để mở hoặc kéo vào trong ít nhất 30 pt theo thiết lập mặc định. Kéo dọc cạnh để đổi vị trí.

Mặc định, nút thu nhỏ cất sang phải. Trong Mado có thể đổi bên ưu tiên, độ rộng, màu, chữ cái và ngưỡng kéo. Khi hai cạnh hết chỗ, cửa sổ tiếp theo giữ kiểu thu nhỏ gốc. Tắt Mado để trả lại thanh thu nhỏ của MilkyWay.

Nếu chưa thấy thẻ, hãy kiểm tra xem MilkyWay đã mở được cửa sổ nổi hay chưa. Mado cần phiên bản MilkyWay có giao diện MWWindowView với nút thu nhỏ. Mado chỉ sắp xếp khung và trang trí thanh thu nhỏ. Mã tiện ích không gửi yêu cầu mạng, không lưu tên ứng dụng, không đọc nội dung cửa sổ.

Đã thử tương tác bằng mô phỏng, chưa kiểm tra trực tiếp trên iPhone. Trang xem thử dùng cùng tệp [tweak.js](tweak.js) với một cửa sổ mô phỏng. Xem [định dạng nguồn](https://github.com/34306/jinsb/tree/main/source_template) và [tài liệu MilkyWay](https://github.com/34306/jinsb#tweaks-included) của jinsb.
