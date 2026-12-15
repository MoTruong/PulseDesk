# PulseDesk

Ứng dụng desktop chạy **ngoại tuyến 100%** dành cho **Windows, macOS và Linux**, giúp theo dõi thời gian tương tác thực tế trước máy tính (phân biệt hoạt động bàn phím/chuột với lúc máy mở nhàn rỗi), hiển thị bản đồ nhiệt hoạt động, thống kê đa chiều và ghi chú từng ngày lưu trực tiếp thành tệp `.txt` trên ổ cứng.

---

## 1. Tự động tạo bộ cài Windows, macOS và Linux bằng GitHub Actions

Dự án đã tích hợp sẵn workflow tại `.github/workflows/build-desktop.yml`. Bạn **không cần có đủ 3 máy tính** để đóng gói ứng dụng — chỉ cần đẩy mã nguồn lên GitHub là hệ thống tự động build đồng thời cho cả 3 hệ điều hành:

- **Windows:** tệp cài đặt `.exe` (NSIS Installer)
- **macOS:** tệp cài đặt `.dmg`
- **Linux:** tệp chạy trực tiếp `.AppImage` và gói cài `.deb`

### Bước 1: Đẩy mã nguồn lên GitHub

```bash
git init
git add .
git commit -m "Initial PulseDesk desktop release"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
git push -u origin main
```

Ngay sau khi đẩy code lên nhánh `main` (hoặc bấm **Run workflow** trong tab **Actions** trên GitHub), GitHub Actions sẽ chạy kiểm tra lỗi, chạy unit test và tự động đóng gói cho cả Windows, macOS và Linux.

- Để tải bản build thử sau mỗi lần push: mở tab **Actions** trên GitHub → chọn lượt chạy **Build Desktop Installers** mới nhất → cuộn xuống mục **Artifacts** để tải `PulseDesk-windows`, `PulseDesk-macos`, `PulseDesk-linux`.

### Bước 2: Phát hành bản tải công khai (GitHub Releases)

Khi sẵn sàng chia sẻ cho mọi người tải về với đường dẫn cố định:

1. Cập nhật số phiên bản trong `package.json` (ví dụ `"version": "1.0.0"`).
2. Tạo thẻ phiên bản bắt đầu bằng chữ `v` và đẩy lên GitHub:

```bash
git tag v1.0.0
git push origin v1.0.0
```

3. Sau khoảng 5–10 phút, mở mục **Releases** trên trang GitHub của dự án — bạn sẽ thấy trang phát hành **v1.0.0** đính kèm đầy đủ 4 tệp cài đặt (`.exe`, `.dmg`, `.AppImage`, `.deb`) sẵn sàng để mọi người bấm tải về dùng ngay.

*(Nếu lần đầu gặp lỗi quyền tạo Release, vào **Settings → Actions → General → Workflow permissions** trên GitHub và chọn **Read and write permissions**.)*

---

## 2. Chạy và đóng gói thủ công trên máy cá nhân

### Chạy môi trường phát triển (Web + máy chủ cục bộ)

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Chạy thử chế độ ứng dụng Desktop (Electron)

```bash
npm install
npm install -D electron electron-builder
npm run build
npm run desktop:dev
```

### Tự đóng gói bộ cài trên máy của bạn

```bash
# Linux (.AppImage & .deb)
npm run desktop:build:linux

# macOS (.dmg)
npm run desktop:build:mac

# Windows (.exe)
npm run desktop:build:win
```

Các tệp cài đặt sau khi build sẽ nằm trong thư mục `release/`.

---

## 3. Lưu ý khi phát hành rộng rãi

- **Biểu tượng ứng dụng tùy chỉnh (tuỳ chọn):** Bạn có thể đặt thêm tệp ảnh PNG kích thước `512×512` vào `build/icon.png` để `electron-builder` tự động dùng làm icon bộ cài trên cả 3 hệ điều hành.
- **Cảnh báo bảo mật hệ điều hành:** Các bản build mặc định chưa có chữ ký số (Code Signing), nên lần đầu mở trên Windows (SmartScreen) hoặc macOS (Gatekeeper) người dùng có thể cần chọn *More info → Run anyway* (Windows) hoặc chuột phải → *Open* (macOS). Khi phát hành quy mô lớn, bạn có thể thêm chứng chỉ ký số vào GitHub Secrets và bật `CSC_IDENTITY_AUTO_DISCOVERY: true`.
- **Dữ liệu cục bộ:** Toàn bộ nhật ký hoạt động (`activity-log.json`), cài đặt (`settings.json`) và các tệp ghi chú từng ngày (`notes/YYYY-MM-DD.txt`) đều được lưu hoàn toàn ngoại tuyến trong thư mục dữ liệu ứng dụng trên máy người dùng.
