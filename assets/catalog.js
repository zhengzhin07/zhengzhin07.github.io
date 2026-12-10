// ===== CẤU HÌNH TRANG — chỉ cần sửa ở đây =====
// Mọi mục để trống sẽ tự ẩn hoặc hiện thông báo mặc định. Không có số liệu giả.
window.ZZ_SITE = {
  newDays: 7,   // ứng dụng có "date" trong vòng 7 ngày sẽ có nhãn MỚI
  urgent: '',   // dòng chạy ngang đầu trang (thông báo khẩn); để trống = ẩn
  socials: [
    { label: 'Telegram @Zhengzhinn', url: 'https://t.me/Zhengzhinn', icon: 'telegram' }
    // , { label: 'YouTube', url: 'https://youtube.com/@tenkenh' }
    // , { label: 'TikTok', url: 'https://tiktok.com/@tenkenh' }
  ],
  announcements: [
    // { title: 'Cập nhật 24/10', text: 'Nội dung thông báo...', date: '24/10/2026', copy: 'CHUOI-CAN-SAO-CHEP' }
  ],
  // Trợ lý AI hỗ trợ khách hàng. endpoint để trống = trả lời nhanh bằng dữ liệu trong web (không cần server).
  // Điền URL Cloudflare Worker (xem ai-worker/AI_HUONG_DAN.txt) để dùng AI thật. enabled:false = tắt hẳn.
  ai: {
    enabled: true,
    endpoint: '',   // vd: 'https://zhengzhin-ai.TENBAN.workers.dev'
    name: 'Trợ lý Zhengzhin',
    telegram: 'https://t.me/zhengzhin'
  }
};

// Danh mục tải xuống. Giữ ID cũ để giữ các mục đã lưu.
window.IPA_APPS = [
  {
    "id": "ens-101",
    "publicPage": true,
    "name": "Ens",
    "category": "IPA Apps",
    "version": "1.0.1",
    "description": "Ứng dụng cài hình nền động cực bắt mắt.",
    "icon": "icons/ens.jpg",
    "url": "https://www.mediafire.com/file/5k4ausf5nhoxjoe/ens-v1.0.1.ipa/file",
    "filename": "ens-v1.0.1.ipa",
    "typeLabel": "Hình nền động",
    "credit": "Yangjiii",
    "date": "2026-12-08"
  },
  {
    "id": "messenger-589",
    "name": "Messenger",
    "category": "IPA Apps",
    "version": "IPA",
    "description": "Đây là bản Messenger đã được mod thêm nhiều chức năng không có trên app.",
    "icon": "icons/messenger.jpg",
    "url": "https://drive.google.com/file/d/1tPZ_Octcot97D8Q2LTZFkVKTmL5-wjkO/view?usp=drivesdk",
    "typeLabel": "Mạng xã hội",
    "date": "2026-12-06"
  },
  {
    "id": "youtube-music-ipa",
    "name": "YouTube Music",
    "category": "IPA Apps",
    "version": "IPA",
    "description": "Ứng dụng nghe nhạc đã được crack, không quảng cáo…",
    "icon": "icons/youtube-music.jpg",
    "url": "https://drive.google.com/file/d/1HDB-tCmx_pf-L4zEb5BhGqTIPAUYsd9Q/view?usp=drivesdk",
    "typeLabel": "Âm nhạc",
    "date": "2026-12-06"
  },
  {
    "id": "3105-v23-beta1",
    "publicPage": true,
    "releaseFamily": "3105",
    "name": "3105 Beta 2.3",
    "category": "IPA Apps",
    "version": "2.3 beta 1",
    "description": "Phiên bản 3105 beta 2.3",
    "icon": "icons/3105-fox.png",
    "url": "https://www.mediafire.com/file/j9ir3s1rvse3ky9/3105-2.3-beta1-build17-20261126-unsigned.ipa/file",
    "filename": "3105-2.3-beta1-build17-20261126-unsigned.ipa",
    "typeLabel": "Ứng dụng iOS",
    "date": "2026-12-04",
    "credit": "Yangjiii"
  },
  {
    "id": "gester-241",
    "publicPage": true,
    "name": "Gester",
    "category": "IPA Apps",
    "version": "2.4.1",
    "description": "Mở khóa các tính năng không có sẵn trên các mẫu iPhone đời cũ. Chỉ hỗ trợ iOS 27 trở lên.",
    "icon": "icons/gester.jpg",
    "url": "https://www.mediafire.com/file/h7kd5b3punfwdrl/Gester_2.4.1_1794305645.ipa/file",
    "filename": "Gester_2.4.1_1794305645.ipa",
    "typeLabel": "Tùy chỉnh iOS",
    "date": "2026-12-04"
  },
  {
    "id": "gta-v-141",
    "name": "GTA V",
    "category": "Games",
    "version": "14.1",
    "description": "Đây là GTA V dành riêng cho thiết bị iOS.",
    "icon": "icons/gta-v.webp",
    "url": "https://www.mediafire.com/file/ojsj97co34vndwu/GTAV-v14.1.ipa/file",
    "gameDataUrl": "https://vik1ngf1le.online/f/BEJclLxqiM",
    "filename": "GTAV-v14.1.ipa",
    "typeLabel": "Trò chơi",
    "date": "2026-12-04"
  },
  {
    "id": "3012-mobile-ide",
    "name": "3102",
    "category": "IPA Apps",
    "version": "IPA",
    "description": "Đây là ứng dụng giúp bạn lập trình ngay trên điện thoại.",
    "icon": "icons/3012.webp",
    "url": "https://www.mediafire.com/file/acq579emwcwv8g5/3012-Unsigned.ipa/file",
    "filename": "3012-Unsigned.ipa",
    "typeLabel": "Ứng dụng lập trình",
    "credit": "IOS VN",
    "date": "2026-12-04"
  },
  {
    "id": "whitegram-ipa",
    "publicPage": true,
    "name": "Whitegram",
    "category": "IPA Apps",
    "version": "IPA",
    "description": "Đây là mod Telegram chức năng rất nhiều nên bạn hãy tự trải nghiệm nhé.",
    "icon": "icons/whitegram.webp",
    "url": "https://drive.google.com/file/d/1LDgm_m0EehNeNizs08Y9dD93W4hDv--j/view?usp=drivesdk",
    "languagePackUrl": "https://drive.google.com/file/d/1fKrJbueazuHTOr9kNBWzBh7RbIc3_2yw/view?usp=drivesdk",
    "typeLabel": "Mạng xã hội",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "photobook-ipa",
    "name": "PhotoBooth",
    "category": "IPA Apps",
    "version": "IPA",
    "description": "Tải về để có trải nghiệm tốt hơn.",
    "icon": "icons/photobook.webp",
    "url": "https://drive.google.com/file/d/1JK4CdyD0t64mZ9Dhn5LNuId3v5wMn47x/view?usp=drivesdk",
    "typeLabel": "Ứng dụng ảnh",
    "date": "2026-12-04",
    "credit": "Huy Nguyen"
  },
  {
    "id": "xiaophim-855",
    "name": "XiaoPhim",
    "category": "IPA Apps",
    "version": "8.5.5",
    "url": "https://drive.google.com/file/d/18PaJ5l94KaLDnj8Ps7XtyI49pxBVEoMC/view?usp=drivesdk",
    "typeLabel": "Xem phim",
    "date": "2026-12-10"
  },
  {
    "id": "instagram-plus",
    "name": "Instagram Plus",
    "category": "IPA Apps",
    "version": "Pro",
    "description": "Bổ sung các chức năng Pro, nổi bật là xem story, chống thu hồi tin nhắn và nhiều tính năng khác.",
    "icon": "icons/instagram-plus.webp",
    "url": "https://mega.nz/file/lR41iSRS#jCbxHYZ12kQ-00dW_7Xc4V9RLe43owBQowj8O25cQHI",
    "filename": "Instagram_Plus.ipa",
    "typeLabel": "Mạng xã hội",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "facebook-plus",
    "name": "Facebook Plus",
    "category": "IPA Apps",
    "version": "Plus",
    "description": "Bổ sung chức năng Plus, nổi bật là xem story ẩn danh cùng nhiều tính năng khác.",
    "icon": "icons/facebook-plus.webp",
    "url": "https://mega.nz/file/oBpwRJqb#8xEhvsZDAWr-4Pd5wF_e8VmEDruaqdJJ4LmeHshpXko",
    "filename": "Facebook_Plus.ipa",
    "typeLabel": "Mạng xã hội",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "3105-v2-mediafire",
    "publicPage": true,
    "releaseFamily": "3105",
    "name": "3105",
    "category": "IPA Apps",
    "version": "2.0",
    "description": "Đa chức năng: chỉnh sửa tệp, tùy chỉnh giao diện, mod skin game và các tiện ích chỉnh sửa trò chơi.",
    "icon": "icons/3105-fox.png",
    "url": "https://mega.nz/file/BBZl1K4B#eejFyhi54MzFaOZeDMel-tdpudB1VuIyCVm8BaZz-CE",
    "filename": "3105-2.0-unsigned.ipa",
    "typeLabel": "Ứng dụng iOS",
    "date": "2026-12-04",
    "credit": "Yangjiii"
  },
  {
    "id": "aircard-ios-131",
    "name": "AirCard iOS",
    "category": "IPA Apps",
    "version": "1.3.1",
    "description": "Thay hình nền động, tùy chỉnh theme và mật mã trên màn hình khóa; tùy chỉnh hình ảnh thẻ trong Apple Pay.",
    "icon": "icons/aircard.png",
    "url": "https://drive.google.com/file/d/1wn0q26q-cuHeQ_PJTbpVpOYDIwhCJT5s/view?usp=drivesdk",
    "filename": "AirCard-iOS_1.3.1.ipa",
    "typeLabel": "Tùy chỉnh iOS",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "gtok-25",
    "name": "TikTok (gtok)",
    "category": "IPA Apps",
    "version": "2.6",
    "description": "TikTok VIP ProMax với nhiều tiện ích; nổi bật là xem hồ sơ và story ở chế độ ẩn danh.",
    "icon": "icons/gtok.webp",
    "url": "https://mega.nz/file/AYAVBQzZ#k6VOOyTKnqqgb59GIT_H1crS11yU6hv3R-9GRSA3jeg",
    "filename": "gtok 2.6.1.ipa",
    "typeLabel": "Mạng xã hội",
    "date": "2026-12-04",
    "credit": ""
  },
  {
    "id": "lcsign-ipa",
    "name": "LCSign",
    "category": "IPA Apps",
    "version": "1.4-2",
    "description": "Ký các ứng dụng iOS từ bên thứ ba không được phân phối qua App Store.",
    "icon": "icons/lcsign.png",
    "url": "https://drive.google.com/file/d/1VPJSMA48_uY_2mLsMzA6YwcP7B75OxOi/view?usp=drivesdk",
    "typeLabel": "Công cụ ký IPA",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "locket-full-khung-caption",
    "name": "Locket Full Khung",
    "category": "IPA Apps",
    "version": "Full Khung · Caption",
    "description": "Quay video 60 giây, hỗ trợ hiển thị full khung và khung viền đẹp mắt.",
    "icon": "icons/locket.webp",
    "url": "https://mega.nz/file/FNQQQDDI#bEZfRFCFBRH4zkVmbCQK7F8yAE_CQaTh2C8xyMoYXO8",
    "filename": "Locket_Full_Khung_Caption_Khung2.ipa",
    "typeLabel": "Mạng xã hội",
    "date": "2026-12-04",
    "credit": "Zhengzhin"
  },
  {
    "id": "spotify-vitrine-beta13",
    "name": "Spotify Evee",
    "category": "IPA Apps",
    "version": "IPA",
    "description": "Phiên bản được giới thiệu với các tính năng Premium và nhiều tiện ích bổ sung so với ứng dụng gốc.",
    "icon": "icons/spotify.png",
    "url": "https://drive.google.com/file/d/14JCJ6R-6tmoi6yr1Ki8GcEcx79GqQ8IS/view?usp=drivesdk",
    "typeLabel": "Âm nhạc",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "youtube-21394",
    "name": "YouTube",
    "category": "IPA Apps",
    "version": "21.39.4",
    "description": "Phiên bản được giới thiệu với các tính năng tương tự YouTube Premium.",
    "icon": "icons/youtube.webp",
    "url": "https://mega.nz/file/sMYBRQza#pR3I5iktzsqwb8CLkPqE3RNkw-pvj90G3T2b_MXULNw",
    "filename": "YouTube_21.39.4_1791007099.ipa",
    "typeLabel": "Video",
    "date": "2026-12-04",
    "credit": "IOS VN"
  },
  {
    "id": "tool-remoteconfig",
    "name": "RemoteConfig",
    "category": "Công cụ",
    "version": "3105",
    "description": "Tệp patch dành cho ứng dụng 3105, được giới thiệu để hỗ trợ sử dụng các tính năng Pro của ứng dụng tương ứng.",
    "credit": "Yangjiii",
    "icon": "icons/tool-patch.webp",
    "url": "tools/RemoteConfig.3105",
    "filename": "RemoteConfig.3105",
    "typeLabel": "Tệp .3105",
    "date": "2026-12-04"
  },
  {
    "id": "tool-hypic-pro",
    "name": "Hypic Pro",
    "category": "Công cụ",
    "version": "3105",
    "description": "Tệp patch dành cho ứng dụng 3105, được giới thiệu để hỗ trợ sử dụng các tính năng Pro của ứng dụng tương ứng.",
    "credit": "Yangjiii",
    "icon": "icons/tool-patch.webp",
    "url": "tools/Hypic Pro.3105",
    "filename": "Hypic Pro.3105",
    "typeLabel": "Tệp .3105",
    "date": "2026-12-04"
  },
  {
    "id": "tool-capcut-pro",
    "name": "CapCut Pro",
    "category": "Công cụ",
    "version": "3105",
    "description": "Tệp patch dành cho ứng dụng 3105, được giới thiệu để hỗ trợ sử dụng các tính năng Pro của ứng dụng tương ứng.",
    "credit": "Yangjiii",
    "icon": "icons/tool-patch.webp",
    "url": "tools/CapcutPro.3105",
    "filename": "CapcutPro.3105",
    "typeLabel": "Tệp .3105",
    "date": "2026-12-04"
  },
  {
    "id": "wallpaper-lin-chuxue",
    "publicPage": true,
    "name": "Lin Chuxue",
    "category": "Hình nền (Tendies)",
    "version": "Tendies",
    "description": "Bộ hình nền tùy chỉnh màn hình khóa và màn hình chính. Ảnh xem trước được ghép theo đúng bộ.",
    "icon": "wallpapers/Lin_Chuxue.webp",
    "preview": "wallpapers/Lin_Chuxue.webp",
    "url": "https://www.mediafire.com/file/f28j6ci5fgso7ig/Lin_Chuxue.tendies/file",
    "filename": "Lin_Chuxue.tendies",
    "typeLabel": "Hình nền .tendies",
    "date": "2026-12-04",
    "credit": "Denrindz"
  },
  {
    "id": "wallpaper-soy-milk-2",
    "name": "Soy Milk 2",
    "category": "Hình nền (Tendies)",
    "version": "Tendies",
    "description": "Bộ hình nền tùy chỉnh màn hình khóa và màn hình chính. Ảnh xem trước được ghép theo đúng bộ.",
    "icon": "wallpapers/soy_milk_2.webp",
    "preview": "wallpapers/soy_milk_2.webp",
    "url": "https://www.mediafire.com/file/tkgryxyi015vxdi/soy_milk_2.tendies/file",
    "filename": "soy_milk_2.tendies",
    "typeLabel": "Hình nền .tendies",
    "date": "2026-12-04",
    "credit": "Denrindz"
  },
  {
    "id": "wallpaper-black-notgyro",
    "name": "Black NotGyro",
    "category": "Hình nền (Tendies)",
    "version": "Tendies",
    "description": "Bộ hình nền tùy chỉnh màn hình khóa và màn hình chính. Ảnh xem trước được ghép theo đúng bộ.",
    "icon": "wallpapers/Black_NotGyro.webp",
    "preview": "wallpapers/Black_NotGyro.webp",
    "url": "https://www.mediafire.com/file/6xdwb157lwb7gag/Black_NotGyro.tendies/file",
    "filename": "Black_NotGyro.tendies",
    "typeLabel": "Hình nền .tendies",
    "date": "2026-12-04",
    "credit": "Denrindz"
  },
  {
    "id": "wallpaper-blue-sky-couple-with-roses",
    "name": "Blue Sky Couple with Roses",
    "category": "Hình nền (Tendies)",
    "version": "Tendies",
    "description": "Bộ hình nền tùy chỉnh màn hình khóa và màn hình chính. Ảnh xem trước được ghép theo đúng bộ.",
    "icon": "wallpapers/Blue-Sky-Couple-with-Roses.webp",
    "preview": "wallpapers/Blue-Sky-Couple-with-Roses.webp",
    "url": "https://www.mediafire.com/file/26xxl2y75qoq4lj/Blue-Sky-Couple-with-Roses.tendies/file",
    "filename": "Blue-Sky-Couple-with-Roses.tendies",
    "typeLabel": "Hình nền .tendies",
    "date": "2026-12-04",
    "credit": "Denrindz"
  }
];
