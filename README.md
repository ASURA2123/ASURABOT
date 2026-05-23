# 🚀 Hướng Dẫn Cài Đặt & Chạy Bot Facebook NextGen

Tài liệu này hướng dẫn chi tiết cách cấu hình, sửa lỗi và vận hành hệ thống bot Facebook Messenger sử dụng framework thế hệ mới **Fca-Unofficial NextGen** tại thư mục `D:\bot`.

---

## 📌 1. Các thành phần hệ thống

Thư mục dự án `D:\bot` bao gồm các tệp tin quan trọng sau:
1. **`package.json`**: Cấu hình dự án Node.js và danh sách thư viện (dependencies).
2. **`.env`**: File lưu trữ các biến môi trường cấu hình khoá bảo mật (`ENCRYPTION_KEY` & `FCA_SESSION_KEY`).
3. **`appstate.json`**: Lưu trữ Cookie tài khoản Facebook dạng JSON để đăng nhập không cần mật khẩu.
4. **`index.js`**: File chạy chính điều phối vòng lặp hoạt động (Event Listener) của bot.
5. **`node_modules/`**: Thư mục chứa mã nguồn của các thư viện được cài đặt.

---

## ⚙️ 2. Các bước thiết lập từ đầu

Nếu bạn di chuyển dự án sang máy tính khác hoặc cài đặt lại, hãy thực hiện theo thứ tự các bước dưới đây:

### Bước 2.1: Cài đặt Node.js
Yêu cầu phiên bản Node.js từ **v22.5.0 trở lên** (khuyên dùng các bản mới như v24, v25) để hỗ trợ công nghệ cơ sở dữ liệu gốc `node:sqlite`.

### Bước 2.2: Khởi tạo dự án & cài đặt thư viện
Mở PowerShell/Command Prompt tại thư mục dự án và chạy các lệnh sau:

```bash
# 1. Khởi tạo dự án Node.js
npm init -y

# 2. Cài đặt framework cốt lõi
npm install @asura21232/fca-unofficial-nextgen@2.0.1

# 3. Cài đặt các thư viện bổ sung cần thiết
npm install dotenv sqlite

# 4. Hạ cấp thư viện MQTT xuống phiên bản tương thích cao (Bắt buộc)
npm install mqtt@4.3.7
```

> 💡 **Tại sao phải cài mqtt@4.3.7?**
> Mặc định framework cài bản `mqtt@5.x` có cơ chế kiểm tra chuẩn giao thức rất nghiêm ngặt, trong khi Facebook sử dụng giao thức tùy biến nhẹ. Điều này gây lỗi `"Invalid header flag bits"` dẫn đến mất kết nối liên tục. Hạ cấp xuống bản `4.3.7` giúp giữ kết nối cực kỳ ổn định.

---

## 🛡️ 3. Sửa lỗi tương thích của Thư viện (Hotfix)

Do bản phân phối của tác giả package trên npm có một số lỗi đóng gói, bạn cần áp dụng các bản vá nóng sau vào thư mục `node_modules` (Đã được áp dụng sẵn trên máy của bạn):

### Bản vá 1: Sửa import SQLite Native
Mở file `node_modules\@asura21232\fca-unofficial-nextgen\dist\index.js`, tìm kiếm cụm từ `require("sqlite")` và thay thế hoàn toàn bằng `require("node:sqlite")` tại hai dòng sau:
* Dòng 29994: `var { DatabaseSync } = require("node:sqlite");`
* Dòng 30317: `var { DatabaseSync: DatabaseSync2 } = require("node:sqlite");`

### Bản vá 2: Sửa lỗi thiếu thư mục `models` và `domains`
Bọc đoạn quét thư mục `modelsDir` trong `initDatabase` bằng điều kiện kiểm tra tồn tại để tránh crash khi chạy:
```javascript
const modelsDir = path6.join(__dirname, "models");
if (fsSync.existsSync(modelsDir)) {
  const modelFiles = fsSync.readdirSync(modelsDir);
  for (const file of modelFiles) {
    if (file.endsWith(".js") && file !== "index.js") {
      require(path6.join(modelsDir, file));
    }
  }
}
```
Đồng thời, tạo một thư mục trống tên là `domains` trong đường dẫn:
`D:\bot\node_modules\@asura21232\fca-unofficial-nextgen\domains` để tắt hoàn toàn cảnh báo quét thư mục.

---

## 🔑 4. Cấu hình tệp tin bảo mật

### Tệp cấu hình `.env`
Tạo tệp `.env` tại thư mục gốc dự án (`D:\bot\.env`) và dán cấu hình sau:
```env
ENCRYPTION_KEY=f0ae5024b1b9b495a010bfc149414489e02c098eacd850f0e8de4a5621027725
FCA_SESSION_KEY=603e05555ac82496baf8caa72c8210cee97d2aed81dc617a18dbd4d517299520
```
*(Bạn có thể tự tạo khoá ngẫu nhiên dài 64 ký tự bằng cách chạy: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)*

### Tệp Cookie `appstate.json`
Xuất danh sách Cookie từ Facebook tài khoản bot (định dạng mảng JSON), lưu vào file `appstate.json` tại thư mục gốc. Định dạng hợp lệ phải có cấu trúc như sau:
```json
[
  {
    "key": "c_user",
    "value": "1000xxxxxxxxx",
    "domain": "facebook.com",
    "path": "/"
  },
  {
    "key": "xs",
    "value": "xxxxxxxxx",
    "domain": "facebook.com",
    "path": "/"
  }
]
```

---

## 🚀 5. Khởi chạy Bot

Mở cửa sổ terminal tại thư mục `D:\bot` và gõ lệnh sau để chạy:
```bash
node index.js
```

### 📝 Kết quả chạy thành công mong đợi:
```text
Đã tìm thấy file appstate.json, đang tiến hành đăng nhập...
11:59:50 │  CORE      │ FCA-NG        │ [WorkerPool] Initialized with 4 persistent threads.
11:59:50 │  CORE      │ FCA-NG        │ Đã kết nối thành công tới SQLite Database.
11:59:55 │  SUCCESS   │ FCA-NG        │ NextGen Elite v2.0 is now ONLINE.
Đăng nhập thành công!
11:59:55 │  CORE      │ FCA-NG        │ Bắt đầu lắng nghe sự kiện MQTT...
```

---

## ⚠️ 6. Lưu ý quan trọng & Bảo mật

> [!CAUTION]
> **BẢO VỆ COOKIE CỦA BẠN:**
> Tuyệt đối không chia sẻ file `appstate.json` hay file `.env` cho bất kỳ ai. Người có được file này có quyền truy cập hoàn toàn vào tài khoản Facebook của bạn mà không cần qua xác thực 2FA.
> Hãy thêm tệp này vào `.gitignore` trước khi đẩy mã nguồn lên GitHub.

---

*Chúc các bạn xây dựng được một hệ thống Bot Messenger ổn định và nhiều tính năng vượt trội!*
