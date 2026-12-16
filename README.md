# PulseDesk

Ứng dụng desktop chạy **ngoại tuyến 100%** dành cho **Linux, macOS và Windows**, giúp theo dõi thời gian làm việc thực tế trước máy tính (phân biệt tương tác bàn phím/chuột với lúc máy mở nhàn rỗi), trực quan hóa bằng bản đồ nhiệt hoạt động, phân tích thống kê đa chiều và lưu ghi chú từng ngày dưới dạng tệp `.txt` ngay trên ổ cứng của bạn.

---

## Tính năng nổi bật

- **Theo dõi hoạt động thực tế ở cấp hệ điều hành:** Sử dụng `powerMonitor` của hệ điều hành để đo chính xác thời gian tương tác bàn phím/chuột, tự động phân biệt lúc nhàn rỗi (idle) và tạm dừng khi khóa màn hình hoặc đưa máy vào chế độ ngủ.
- **Bản đồ nhiệt hoạt động (Activity Heatmap):** Hiển thị trực quan cường độ làm việc theo từng ngày (12 tháng gần nhất hoặc theo năm), bấm vào bất kỳ ngày nào để xem chi tiết thống kê và ghi chú của ngày đó.
- **Thống kê đa chiều (Analytics):** Theo dõi tiến độ mục tiêu hàng ngày, chuỗi ngày duy trì (streak), phân bố thời gian tập trung theo 24 khung giờ trong ngày và số liệu thao tác phím/chuột.
- **Ghi chú hàng ngày lưu tệp `.txt` cục bộ:** Ghi chú được lưu trực tiếp thành tệp văn bản thuần UTF-8 (`YYYY-MM-DD.txt`) trên máy tính — dễ sao lưu, không bị khóa định dạng, hỗ trợ tạo nhiều ghi chú trong ngày và tìm kiếm lại trong kho lưu trữ.
- **Giao diện Glassmorphism & Hình nền tùy chỉnh:** Hỗ trợ chọn bộ hình nền cài sẵn hoặc tải ảnh nền cá nhân, tinh chỉnh độ tối nền, độ trong suốt và độ mờ kính ngay trong ứng dụng.
- **Tích hợp hệ điều hành gọn nhẹ:** Thu gọn xuống khay hệ thống (System Tray / Menu Bar), tùy chọn tự khởi động cùng máy, hỗ trợ song ngữ **Tiếng Việt / English**, và kiểm tra bản cập nhật mới từ GitHub Releases khi người dùng bấm nút.
- **Riêng tư tuyệt đối:** Toàn bộ dữ liệu được lưu cục bộ trên máy cá nhân, không tài khoản, không đám mây, không thu thập dữ liệu người dùng.

---

## Cài đặt nhanh qua dòng lệnh (CLI)

Bạn có thể cài đặt trực tiếp bản phát hành mới nhất từ GitHub Releases chỉ bằng một lệnh duy nhất:

### Linux (Debian / Ubuntu) & macOS

```bash
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.sh | bash
```

**Tùy chọn bổ sung:**

```bash
# Cài đặt một phiên bản cụ thể (ví dụ v1.1.0)
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.sh | bash -s -- --version v1.1.0

# Xem trước thao tác cài đặt mà không thay đổi hệ thống
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.sh | bash -s -- --dry-run
```

> **Lưu ý:**
> - Trên **Linux**, script sẽ tự tải gói `.deb` phù hợp kiến trúc CPU và cài qua `apt-get`/`dpkg` (có thể yêu cầu mật khẩu `sudo`).
> - Trên **macOS**, script sẽ tải tệp `.dmg`, sao chép `PulseDesk.app` vào `/Applications` và tự gỡ thuộc tính `com.apple.quarantine` để bạn mở ứng dụng ngay lập tức.

### Windows (PowerShell)

Mở **PowerShell** và chạy:

```powershell
irm https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.ps1 | iex
```

**Tùy chọn bổ sung:**

```powershell
# Cài đặt một phiên bản cụ thể (ví dụ v1.1.0)
$env:PULSEDESK_VERSION="v1.1.0"; irm https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/install.ps1 | iex
```

### Tải bộ cài thủ công (GUI)

Nếu bạn muốn tự tải tệp cài đặt (`.exe`, `.dmg`, `.deb`), truy cập trực tiếp trang **[GitHub Releases](https://github.com/MoTruong/PulseDesk/releases/latest)**.

---

## Hướng dẫn sử dụng

### 1. Theo dõi hoạt động hàng ngày (Tổng quan)
- Khi mở PulseDesk, ứng dụng tự động bắt đầu đếm thời gian hoạt động thực tế dựa trên tín hiệu bàn phím/chuột của hệ điều hành.
- Khi bạn ngừng tương tác vượt quá ngưỡng nhàn rỗi (mặc định **3 phút**) hoặc khóa màn hình, trạng thái tự chuyển sang **Nhàn rỗi / Tạm dừng** để số liệu không bị tính thừa.
- Bạn có thể bấm nút **Tạm dừng / Tiếp tục** trên thanh điều khiển bất cứ lúc nào.
- Đóng cửa sổ chính sẽ thu gọn ứng dụng xuống **System Tray / Menu Bar** để tiếp tục ghi nhận nền; nhấp vào biểu tượng khay hệ thống để mở lại hoặc chọn **Thoát hoàn toàn**.

### 2. Bản đồ nhiệt & Xem chi tiết ngày
- Bấm vào bất kỳ ô ngày nào trên **Bản đồ nhiệt** để xem thời gian hoạt động, thời gian nhàn rỗi, số phím gõ, số lần nhấp chuột và ghi chú của ngày đó trong bảng **Chi tiết ngày**.
- Có thể chuyển đổi phạm vi hiển thị giữa **12 tháng gần nhất** hoặc từng **năm cụ thể**.

### 3. Ghi chú hàng ngày (`.txt`) & Kho lưu trữ
- Ngay tại màn hình chính, viết ghi chú công việc cho ngày đang chọn — ứng dụng tự động lưu thành tệp `YYYY-MM-DD.txt` (hoặc tạo thêm ghi chú phụ trong cùng ngày).
- Chuyển sang mục **Ghi chú** để duyệt lại toàn bộ các ghi chú cũ hoặc tìm kiếm nhanh.
- Bấm **Mở thư mục ghi chú** trong mục Cài đặt để truy cập trực tiếp các tệp `.txt` bằng trình quản lý tệp của hệ điều hành.

### 4. Thống kê & Phân tích (Analytics)
- Xem tổng thời gian hoạt động, mức độ hoàn thành mục tiêu hàng ngày, chuỗi ngày làm việc liên tiếp và biểu đồ phân bố hiệu suất theo 24 giờ trong ngày.

### 5. Tùy chỉnh Cài đặt & Giao diện
Trong mục **Cài đặt** (hoặc biểu tượng bảng màu trên thanh tiêu đề), bạn có thể cấu hình:
- **Ngôn ngữ:** Tiếng Việt / English.
- **Ngưỡng nhàn rỗi:** 15 giây, 1 phút, 3 phút, 5 phút hoặc 10 phút.
- **Mục tiêu hàng ngày:** 2 giờ, 4 giờ, 6 giờ hoặc 8 giờ.
- **Hành vi ứng dụng:** Tự khởi động cùng hệ điều hành, thu gọn xuống khay hệ thống khi đóng cửa sổ, tự tạm dừng khi khóa màn hình.
- **Giao diện (Appearance):** Chọn nền tối mặc định, hình nền cài sẵn hoặc tải ảnh nền cá nhân (PNG/JPG/WebP/GIF), kèm thanh trượt điều chỉnh độ tối nền, độ mờ kính (glass blur) và độ trong suốt.
- **Kiểm tra cập nhật:** Bấm **Kiểm tra cập nhật** để đối chiếu phiên bản mới nhất trên GitHub Releases (chỉ kết nối mạng khi bạn chủ động bấm).

### Vị trí lưu dữ liệu cục bộ

| Hệ điều hành | Thư mục dữ liệu (`activity-log.json`, `settings.json`, `notes/*.txt`, ảnh nền) |
| :--- | :--- |
| **Linux** | `~/.config/pulsedesk-activity-tracker/pulsedesk-data/` *(hoặc `~/.config/PulseDesk/pulsedesk-data/`)* |
| **macOS** | `~/Library/Application Support/PulseDesk/pulsedesk-data/` |
| **Windows** | `%APPDATA%\PulseDesk\pulsedesk-data\` |

---

## Gỡ cài đặt hoàn toàn

PulseDesk cung cấp script gỡ cài đặt sạch sẽ cho cả 3 hệ điều hành — tự động đóng tiến trình đang chạy, gỡ gói cài đặt/ứng dụng, xóa mục tự khởi động cùng hệ điều hành, xóa bộ nhớ đệm (cache), tệp cấu hình, registry và toàn bộ dữ liệu cục bộ.

### Linux & macOS

**Gỡ cài đặt hoàn toàn** *(xóa cả dữ liệu hoạt động và ghi chú `.txt` — có hỏi xác nhận trước khi xóa)*:

```bash
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.sh | bash
```

**Gỡ ứng dụng nhưng giữ lại dữ liệu & ghi chú `.txt`:**

```bash
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.sh | bash -s -- --keep-data
```

**Xem trước các mục sẽ bị xóa (`--dry-run`) hoặc gỡ không hỏi xác nhận (`--yes`):**

```bash
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.sh | bash -s -- --dry-run
curl -fsSL https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.sh | bash -s -- --yes
```

### Windows (PowerShell)

**Gỡ cài đặt hoàn toàn** *(xóa cả dữ liệu hoạt động và ghi chú `.txt` — có hỏi xác nhận)*:

```powershell
irm https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.ps1 | iex
```

**Gỡ ứng dụng nhưng giữ lại dữ liệu & ghi chú `.txt`:**

```powershell
$env:PULSEDESK_KEEP_DATA="1"; irm https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.ps1 | iex
```

**Gỡ không cần hỏi xác nhận:**

```powershell
$env:PULSEDESK_YES="1"; irm https://raw.githubusercontent.com/MoTruong/PulseDesk/main/scripts/uninstall.ps1 | iex
```

### Những thành phần được dọn sạch khi gỡ cài đặt

- **Linux:** Gỡ gói Debian `pulsedesk-activity-tracker` (`apt-get purge` / `dpkg --purge`), xóa `/opt/PulseDesk`, tệp `.desktop`, mục tự khởi động `~/.config/autostart/pulsedesk.desktop`, bộ nhớ đệm `~/.cache/PulseDesk` và toàn bộ thư mục dữ liệu trong `~/.config/` *(trừ khi dùng `--keep-data`)*.
- **macOS:** Thoát `PulseDesk`, xóa Login Item, xóa `/Applications/PulseDesk.app`, xóa cache/preferences/logs/savedState trong `~/Library/` và thư mục dữ liệu trong `~/Library/Application Support/` *(trừ khi dùng `--keep-data`)*.
- **Windows:** Dừng tiến trình `PulseDesk`, chạy trình gỡ cài đặt NSIS ở chế độ im lặng (`/S`), xóa khóa khởi động trong `HKCU\...\Run`, xóa lối tắt Start Menu/Desktop, thư mục cài đặt/cache trong `%LOCALAPPDATA%` và dữ liệu người dùng trong `%APPDATA%` *(trừ khi dùng `-KeepData` / `PULSEDESK_KEEP_DATA=1`)*.

---

## Dành cho nhà phát triển (Build & Phát hành)

### 1. Chạy môi trường phát triển cục bộ

```bash
# Chế độ Web + máy chủ cục bộ (http://localhost:3000)
npm install
npm run dev

# Kiểm tra kiểu dữ liệu & chạy unit test
npm run lint
npm test

# Chạy thử chế độ ứng dụng Desktop (Electron)
npm install -D electron electron-builder
npm run build
npm run desktop:dev
```

### 2. Tự đóng gói bộ cài trên máy cá nhân

```bash
npm run desktop:build:linux   # Linux (.deb)
npm run desktop:build:mac     # macOS (.dmg)
npm run desktop:build:win     # Windows (.exe)
```

Các tệp cài đặt sau khi build nằm trong thư mục `release/`.

### 3. Tự động build & phát hành bằng GitHub Actions

Dự án tích hợp sẵn workflow tại [`.github/workflows/build-desktop.yml`](.github/workflows/build-desktop.yml), tự động kiểm tra lỗi, chạy unit test và đóng gói đồng thời cho **Windows (`.exe`)**, **macOS (`.dmg`)** và **Linux (`.deb`)**:

1. Cập nhật phiên bản trong `package.json` (ví dụ `"version": "1.2.0"`).
2. Tạo tag bắt đầu bằng `v` và đẩy lên GitHub:

```bash
git tag v1.2.0
git push origin v1.2.0
```

3. Sau khoảng 5–10 phút, mục **Releases** trên GitHub sẽ tự động được tạo kèm đủ 3 tệp cài đặt, và các lệnh cài đặt CLI ở trên sẽ tự động nhận phiên bản mới nhất.
