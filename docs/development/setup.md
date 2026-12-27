# Thiết lập môi trường

## Hiện trạng và công cụ

Lệnh Maven `spring-boot:run` mặc định chọn profile `g6`, chạy Flyway tới V37. Dùng profile `bootstrap` khi cần kiểm tra health độc lập với MySQL. [Bằng chứng P0](phase0/README.md)

- JDK 21 và JAVA_HOME tương ứng; không cần cài Maven global vì có wrapper.
- Node 24.19+ trong nhánh 24 và npm. frontend/.nvmrc ghi bản nền 24.19.0.
- Docker Compose để chạy MySQL hoặc MySQL 8.4 được quản lý riêng.

Máy thiết lập có Node 24.19.0 trong nvm nhưng chưa kích hoạt mặc định; cần chọn bản Node tương ứng bằng công cụ quản lý phiên bản của bạn trước khi dùng npm/VSCode tasks. Việc xác minh dùng PATH chỉ trong tiến trình, không đổi cấu hình global.

## Chạy scaffold không cần MySQL

Terminal 1, từ gốc repository:

```powershell
cd backend
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=bootstrap"
```

Terminal 2, từ gốc repository:

```powershell
cd frontend
npm ci
npm run dev
```

Mở http://127.0.0.1:5173. Vite proxy /api tới backend 8080. GET /api/v1/system/health công khai; mọi đường dẫn khác bị chặn. Profile bootstrap chỉ kiểm tra scaffold HTTP, không có database/AI và không dùng production.

## Chạy với MySQL

### Đích MySQL cho bản dựng sạch

Profile `p0-db` trỏ tới MySQL `127.0.0.1:3306/english_conversation`. Ngày 25/11/2026 đã xác nhận V1 chạy trên đích này và restart giữ đúng lịch sử Flyway. [Quyết định đích MySQL](../decisions/0012-system-database-scope.md#đích-mysql-phát-triển-cho-p02) · [Kết quả kiểm tra](phase0/mysql.md).

1. Kết nối đúng host và cổng. Kiểm tra `SELECT @@hostname, @@port, @@server_uuid, DATABASE();`, danh sách bảng và lịch sử Flyway.
2. Chỉ chạy dòng mới khi schema rỗng hoặc đã có đúng lịch sử migration mới. Nếu còn bảng và lịch sử cũ, xác nhận riêng đích, phạm vi và cách xử lý dữ liệu trước khi dọn. Flyway vẫn kiểm tra checksum và tắt `clean` cùng `baseline-on-migrate`.
3. Sau khi schema sẵn sàng, khởi động backend và kiểm tra `english_conversation.flyway_schema_history` ghi `V1__users_and_learner_profiles.sql`. Khởi động lại để xác nhận Flyway không áp lại V1.

Để chạy bản dựng P0 có MySQL, cấp `P0_DB_USERNAME` và `P0_DB_PASSWORD` cho tài khoản phát triển có quyền trên `english_conversation`. Tại `backend/`, chạy `./mvnw.cmd clean spring-boot:run "-Dspring-boot.run.profiles=bootstrap,p0-db"`. Hai profile theo thứ tự này chạy Flyway từ `db/migration` và phục vụ health. Khi schema đã sẵn sàng, kiểm thử từ thư mục gốc bằng `./scripts/phase0/test-clean-db.ps1`.

Có thể dùng Compose để cấp MySQL local. Kiểm tra biến cấu hình đích trước khi chạy và tránh khởi động trùng cổng với MySQL đang dùng.

## Cấu hình frontend và AI

### Chạy các tính năng với profile g6

Tạo schema MySQL phát triển rỗng lần đầu, hoặc dùng `english_conversation` đã áp V1 của dòng mới. Đặt `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` và `SPRING_DATASOURCE_PASSWORD` trong `.env` hoặc môi trường. Tại `backend/`, chạy:

```powershell
.\mvnw.cmd spring-boot:run
```

Profile `g6` áp các migration còn thiếu đến V37 theo lịch sử Flyway. Chạy `npm run dev` tại `frontend/`, mở URL Vite rồi vào chi tiết bài cho học liệu G3 và đề luyện nghe G4. Vào **Tình huống** để luyện hội thoại hoặc **Luyện phát âm** để đọc theo mẫu. Xem [cấu hình và nghiệm thu G5](acceptance/g5-pronunciation-acceptance.md). Dùng schema riêng khi tái lập `g1`, `g2` hoặc `g3`. Để thử liên kết khôi phục, dùng [cấu hình Mailpit](#smtp-thử-nghiệm-bằng-mailpit) và đặt `APP_PUBLIC_URL` trùng URL frontend đang mở. Nhắc trong ứng dụng chạy với profile g6. Để thử email nhắc với Mailpit, bật MAIL_REMINDERS_ENABLED=true và MAIL_ENABLED=true rồi bật nhắc email trong lịch học. [API học liệu và sổ tay](../api/lesson-materials.md).

### Nhắc luyện tập qua email

Với profile `g6`, đặt `MAIL_ENABLED=true` và `MAIL_REMINDERS_ENABLED=true` rồi khởi động lại backend. Cờ đầu bật SMTP dùng chung. Cờ thứ hai bật riêng nhắc học qua email.

Để thử an toàn, dùng [Mailpit](#smtp-thử-nghiệm-bằng-mailpit). Trong **Hồ sơ học tập → Lịch luyện tập**, chọn ngày hôm nay, giờ ở vài phút tới và múi giờ đúng. Bật lịch, chọn **Nhắc tôi qua email tài khoản khi đến giờ** và bấm **Lưu lịch dự kiến**. Trang hiển thị lần tiếp theo và tình trạng bật nhắc. Giữ backend chạy và kiểm tra hộp thư Mailpit sau mốc đã chọn. Worker mặc định quét khoảng mỗi 60 giây. Thời gian thử chỉ áp dụng cho lịch của tài khoản dùng thử.

Trong checkout, backend mặc định lưu tệp PNG tại `backend/.runtime/avatars` dù khởi động từ thư mục gốc hoặc từ `backend`. Với cấu hình mặc định, backend vẫn đọc được tệp cũ còn ở `.runtime/avatars` của thư mục gốc. Khi triển khai, đặt `AVATAR_DIRECTORY` bằng đường dẫn tuyệt đối tới thư mục riêng có quyền ghi và được giữ qua các lần chạy. MySQL lưu URL vào `learner_profiles.avatar_url` từ V33. Nếu ảnh đã mất trên ổ đĩa, người học có thể tải ảnh mới lên từ Hồ sơ.

Đề nghe mới ở trạng thái nháp. Để gọi Azure F0 khi công khai, điền `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, bật `LISTENING_AZURE_ENABLED=true` rồi chạy lại backend. Đăng nhập bằng ADMIN, mở **Luyện nghe → Công khai đề nghe** và xác nhận từng đề. Giữ `LISTENING_AUDIO_DIRECTORY` ở ổ lưu trữ riêng của backend. [API luyện nghe và công khai đề](../api/listening.md).

Frontend mặc định VITE_API_BASE_URL=/api/v1 và DEV_API_TARGET=http://localhost:8080; có thể dùng frontend/.env.local từ [mẫu](../../frontend/.env.example). VITE_* là công khai; không chứa key. Preview 4173 không có dev proxy; production cần reverse proxy hoặc URL API cùng chính sách CORS phù hợp.

### Gemini, Azure và kiểm thử giọng nói

- Hội thoại và chép lời dùng `GEMINI_CHAT_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL` và `CHAT_FINGERPRINT_SECRET` dài tối thiểu 32 ký tự. Khi có phạm vi thử API thật, dùng `CHAT_TOTAL_ATTEMPT_LIMIT` để đặt trần số lượt gọi. Backend dùng cùng model cấu hình cho hội thoại và chép lời.
- Góp ý từng câu có thể dùng model riêng qua `GEMINI_COACH_MODEL`. Nhập ID như `gemini-3.1-flash-lite`, bỏ tiền tố `models/`. Để trống hoặc bỏ biến này để dùng lại `GEMINI_CHAT_MODEL`. Khởi động lại backend sau khi đổi. Kiểm tra [vòng đời model](https://ai.google.dev/gemini-api/docs/deprecations) và hạn mức của dự án trước khi chọn.
- Chấm nói tự do dùng `PRONUNCIATION_PROVIDER=azure`, `PRONUNCIATION_AZURE_ENABLED=true`, `CONVERSATION_PRONUNCIATION_ENABLED=true`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` và `PRONUNCIATION_FINGERPRINT_KEY`. Chấm bắt đầu sau khi xác nhận bản chép lời, nếu âm thanh gốc còn hạn.
- Cấu hình `PRONUNCIATION_DAILY_REQUEST_LIMIT` theo số yêu cầu mỗi người và `PRONUNCIATION_PROVIDER_DAILY_LIMIT` theo số lần gọi toàn hệ thống, gồm thử lại. Mặc định mỗi giới hạn là 6 mỗi ngày UTC. Giữ `PRONUNCIATION_FINGERPRINT_KEY` ổn định trên các tiến trình dùng chung MySQL để [bộ đếm chấm phát âm](../api/pronunciation.md#hạn-mức-chấm-phát-âm) nhất quán.
- Đặt khóa ở môi trường backend theo [mẫu cấu hình](../../.env.example). Kiểm thử mặc định dùng provider giả. Dùng [hướng dẫn kiểm thử](testing.md) và [bằng chứng Chrome](acceptance/g6-live-chrome.md) để chọn ca. [Trang kiểm tra micro offline](phase0/audio.md) kiểm tra quyền và thu âm tại trình duyệt.

Backend ứng dụng dùng MySQL theo `SPRING_DATASOURCE_URL` (mặc định cổng 3306). Các script test MySQL của dự án dùng instance portable trên cổng 3307 và tạo schema riêng. [Hướng dẫn MySQL portable](phase0/mysql.md).

## SMTP thử nghiệm bằng Mailpit

Khi backend và Mailpit chạy trên cùng máy, dùng `MAIL_ENABLED=true`, `MAIL_HOST=127.0.0.1`, `MAIL_PORT=1025` và `MAIL_STARTTLS=false` cho kết nối loopback local mặc định. Đặt `MAIL_FROM` bằng địa chỉ thử, `APP_PUBLIC_URL` bằng URL frontend local và cấp `MAIL_OUTBOX_KEY` qua môi trường. Mở `http://127.0.0.1:8025` để xem thư thử. Nếu chạy trong container hoặc staging, dùng tên máy của Mailpit trong mạng nội bộ và cấu hình TLS phù hợp. Tắt chuyển tiếp và relay ở môi trường thử. [Cấu hình Mailpit](https://mailpit.axllent.org/docs/configuration/)

Production mặc định tắt gửi thư. Chỉ bật SMTP thật khi môi trường được cấp quyền, cấu hình sender, secret và TLS đã được xác minh.

## Kiểm tra và VS Code

Từ backend: `.\mvnw.cmd verify`. Từ frontend: `npm run typecheck`, `npm run lint`, `npm run build`. macOS/Linux dùng `./mvnw` hoặc `sh ./mvnw`.

VSCode có tasks cho backend verify/bootstrap và frontend dev/build, cùng danh sách extension gợi ý. Các tasks dùng Java/Node trong PATH của terminal VSCode; không tự cài extension hoặc đổi môi trường máy.

Xem [backend](../../backend/README.md), [frontend](../../frontend/README.md), [ADR 0002](../decisions/0002-application-scaffold.md) và [testing](testing.md).

## Skill repo-local

Nội dung chính tại agents/skills/. Máy hiện tại có junction .agents/skills tới đó, gitignore để tránh commit đường dẫn tuyệt đối.

Sau khi clone trên Windows, chạy từ gốc repository nếu đường dẫn khám phá chưa tồn tại:

```powershell
$skillTarget = (Resolve-Path -LiteralPath 'agents/skills').Path
New-Item -ItemType Directory -Path '.agents' -Force | Out-Null
if (-not (Test-Path -LiteralPath '.agents/skills')) {
    New-Item -ItemType Junction -Path '.agents/skills' -Target $skillTarget
}
```

Nếu đã tồn tại, kiểm tra trước; không ghi đè hoặc xóa skill có sẵn. Có thể yêu cầu agent đọc trực tiếp agents/skills/<skill-name>/SKILL.md thay vì tạo junction. Không cần cài global.
