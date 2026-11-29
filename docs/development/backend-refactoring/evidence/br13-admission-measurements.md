# BR-13 — Đo và đánh giá khóa admission

Ngày 28/11/2026. **BR-13 hoàn tất**: bốn lượt đo và hồi quy đạt; BR-14/BR-15 vẫn mở. [Workload/ngưỡng đặt trước](br13-workload.md), [số liệu máy đọc](br13-admission-results.json), [ADR 0022](../../../decisions/0022-admission-lock-evaluation.md).

## Cấu hình và phạm vi

Windows, 16 logical processor, Java 21.0.11, Spring Boot 4.1.2, MySQL 8.4.13 cùng máy. Maven/Surefire chạy harness; mỗi child là JVM Spring Boot đầy đủ, Tomcat loopback port ngẫu nhiên, Flyway V33, datasource/Hikari riêng, chung schema. Heap mỗi child 64–256 MiB; parent 64–384 MiB. Hikari max/min=10, connectionTimeout=1000 ms trong phép đo. Không suy ra timeout này là cấu hình production mặc định; khi không đặt, Hikari có thể chờ lâu hơn, làm connection giữ advisory lock lâu hơn.

12 tài khoản synthetic, 16 buổi tạo qua PracticeService thật. Mỗi cấu hình warm-up 8 tác vụ rồi đo 48 CHAT send qua PracticeService, tuần tự hoặc bốn client. Bốn lượt độc lập tạo schema/user mới: phase2_auth_20261128112830, phase2_auth_20261128113038, phase2_auth_20261128113539 và phase2_auth_20261128114010; tổng **768 reservation baseline**, 192/cấu hình, không gộp/đánh trung bình các percentile. Provider fake trễ 100 ms và assert không có transaction khi gọi. Các ca concurrency quota dùng trễ 3000 ms để giữ tác vụ chồng lấn. Main app và probe chỉ bind loopback; control driver chỉ tồn tại trên test classpath, không đóng gói vào JAR.

Baseline đặt quota diagnostic 60 RPM/user và global, concurrent=4, total=0. Age attempt hoàn tất khỏi cửa sổ RPM trước batch trên schema test; không xóa lịch sử. **Throughput trong bảng là burst ngắn có provider fake, không phải throughput duy trì khi quota reset mỗi phút**, không phải HTTP auth/CSRF benchmark hoặc năng lực Gemini thật. Quota mặc định 10 RPM global/6 RPM mỗi user/concurrent=2 vẫn giữ nguyên. Đo hai app cùng máy không thay thế môi trường nhiều host/DB từ xa.

## Số liệu baseline

Tất cả thời gian là ms; percentile nearest-rank trên 48 mẫu/cấu hình/lượt. Reservation gồm chờ monitor, lấy connection/chuẩn bị câu lệnh, GET_LOCK, transaction/commit, release và close; provider nằm ngoài. Pool peak liệt kê từng instance, mẫu mỗi 10 ms.

| Lượt | Instance | Client | N | Reservation P50 | Reservation P95 | Monitor P95 | GET_LOCK P95 | Giữ khóa P95 | Tác vụ/s burst | Pool peak /10 mỗi app |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| run-1 | 1 | 1 | 48 | 19.668 | 36.608 | 0.003 | 0.803 | 36.058 | 6.69 | 2 |
| run-1 | 1 | 4 | 48 | 19.936 | 71.512 | 48.535 | 0.537 | 25.143 | 23.49 | 5 |
| run-1 | 2 | 1 | 48 | 17.396 | 29.646 | 0.003 | 0.872 | 28.582 | 7.04 | 2/2 |
| run-1 | 2 | 4 | 48 | 18.743 | 47.007 | 6.771 | 18.661 | 23.133 | 26.91 | 2/3 |
| run-2 | 1 | 1 | 48 | 18.583 | 23.166 | 0.003 | 0.928 | 22.567 | 7.10 | 2 |
| run-2 | 1 | 4 | 48 | 16.553 | 50.549 | 31.135 | 0.766 | 22.285 | 27.35 | 3 |
| run-2 | 2 | 1 | 48 | 19.396 | 33.730 | 0.005 | 1.277 | 32.885 | 6.75 | 2/2 |
| run-2 | 2 | 4 | 48 | 18.896 | 40.795 | 0.016 | 17.026 | 24.660 | 26.28 | 2/3 |
| run-3 | 1 | 1 | 48 | 19.043 | 26.384 | 0.004 | 0.651 | 25.812 | 6.97 | 2 |
| run-3 | 1 | 4 | 48 | 18.548 | 39.710 | 25.948 | 0.560 | 19.737 | 27.10 | 4 |
| run-3 | 2 | 1 | 48 | 17.230 | 26.483 | 0.004 | 0.817 | 25.856 | 6.96 | 2/2 |
| run-3 | 2 | 4 | 48 | 19.878 | 47.027 | 0.004 | 19.662 | 27.215 | 26.30 | 2/3 |
| run-4 | 1 | 1 | 48 | 18.948 | 30.574 | 0.004 | 0.927 | 29.438 | 6.70 | 2 |
| run-4 | 1 | 4 | 48 | 20.261 | 50.863 | 34.447 | 0.516 | 24.055 | 26.84 | 3 |
| run-4 | 2 | 1 | 48 | 17.033 | 27.444 | 0.004 | 0.636 | 26.369 | 6.86 | 2/2 |
| run-4 | 2 | 4 | 48 | 22.487 | 40.957 | 0.588 | 18.053 | 26.212 | 26.26 | 3/3 |

Tất cả 16 lượt cấu hình đạt ngưỡng đề xuất P95 ≤500 ms, throughput ≥1 tác vụ/s, không admission error ngoài dự kiến, pool pending peak=0. P95 lấy connection/prepare lớn nhất 0,530 ms; pool active peak lớn nhất 5/10. Mean active quan sát khoảng 0,087–1,459 connection/app, tương đương 0,87–14,59% pool, gồm cả khoảng chờ provider/driver trong cửa sổ lấy mẫu; số mẫu và giá trị từng app nằm trong JSON. Sampling có thể bỏ lỡ đỉnh ngắn. Với hai app cạnh tranh, thời gian chờ GET_LOCK tăng; monitor của cùng app cũng tạo hàng đợi. Không kết luận tăng instance luôn cải thiện throughput từ số mẫu nhỏ này, không suy ra khóa không còn là nút thắt ở tải lớn.

## Ca an toàn và lỗi chủ động

Bốn lượt đều BUILD SUCCESS: mỗi lượt bốn JUnit case (một harness tích hợp chứa các scenario dưới đây và ba unit admission), không skip/failure/error. Quota/fault fixture gọi AiRequestCoordinator, AiWorkRepository, AiAdmissionService và transaction manager thật; chỉ thay provider/config fixture. Callback khóa owner → session trên các buổi hợp lệ, không dùng busy-session để giả lập quota. Không đo chi phí phân quyền HTTP trong fixture này.

| Ca | Bằng chứng mỗi lượt |
| --- | --- |
| Global RPM=3, 8 request qua hai app | 3 success/attempt/provider call, 5 AI_QUOTA 429; không vượt cap |
| User RPM=2, 4 session cùng owner qua hai app | 2 success/attempt/provider call, 2 AI_QUOTA 429 |
| Concurrent=2, 8 owner/session, fake delay 3 s | 2 success/attempt/provider call, 6 AI_QUOTA 429; cuối không còn RUNNING |
| Total cap=baseline+3, 8 request | Chỉ thêm 3 attempt/provider call; 5 AI_QUOTA 429 |
| GET_LOCK bị giữ bởi connection ngoài | Cả hai app ADMISSION_BUSY, không provider; lượt cuối tổng reservation 2004.699 / 2009.054 ms; sau release cả hai reserve lại thành công |
| Rollback giữa claim | Request/attempt và marker đều không commit, named lock tự do; app kia claim thành công |
| Pool pressure: giữ 9 connection | A lấy connection thứ 10; transaction B chờ pool, lỗi mở transaction sau khoảng 1035 ms ở lượt cuối; peak active=10, pending=1. Sau lỗi active/pending=0 và named lock được nhả; app kia reserve thành công |
| Kill app giữa claim chưa commit | Signal chỉ phát sau INSERT request/attempt và UPDATE marker trong transaction đang mở. Trước kill MySQL thấy lock bị giữ nhưng không thấy các ghi chưa commit; sau kill không có row mồ côi/marker, named lock tự do; app sống tiếp tục claim. Tổng từ kill đến claim hoàn tất 186.805 / 176.273 / 250.656 / 248.762 ms, gồm provider fake 100 ms |

Không coi lỗi 500 chủ động ở rollback/pool pressure là thành công nghiệp vụ: đây là xác minh rollback/release/recovery. Lượt cuối còn assert đúng SyntheticRollback tại điểm onClaim và CannotCreateTransactionException khi pool cạn, thay vì chấp nhận mọi lỗi 500. Mã hiện chưa chuẩn hóa lỗi không lấy được connection transaction thành ADMISSION_UNAVAILABLE; ghi rõ ở ADR để BR-14 xem xét, không tự đổi hợp đồng lỗi trong BR-13. Kill probe bao phủ cửa sổ claim chưa commit; network partition, kill sau commit, tải soak dài, quota theo nhiều DB tenant và nhiều workload nền cùng lúc chưa được đo tại đây. Lease/fencing và provider muộn có bộ hồi quy riêng BR-05/BR-12.

## Tái chạy và artifact

Từ gốc repository, khi MySQL portable chưa chạy, dùng `.\scripts\phase0\start-mysql.ps1`, sau đó `.\scripts\phase2\test-admission.ps1`. Script tạo schema/user test riêng qua test-mysql.ps1; chỉ bật PHASE1_MYSQL_TEST và BR13_ADMISSION_TEST trong process, khôi phục environment sau chạy. JFR event `vn.englishconversation.Admission` mặc định tắt, harness opt-in, không thêm dependency. Không có prompt/transcript/owner/request ID/SQL/credential trong event. Raw JFR/log nằm trong .runtime, không commit; JSON tổng hợp đã loại thông tin môi trường riêng được lưu cùng tài liệu.

Lượt đầu `.runtime/br13/run-1/run.log`; lượt hai `.runtime/br13/run-2/run.log`; lượt ba `.runtime/br13/run-3/run.log`; lượt cuối `.runtime/br13/run.log`. baseline-<instance>-<client>.json chứa từng event và pool snapshot; summary-*.json chứa ngưỡng/throughput; quota-*.json, lock-timeout.json, rollback.json, pool-pressure.json, crash-survivor.json và safety.json chứa bằng chứng lỗi. Đã giữ ba lượt đầu dưới run-1/run-2/run-3 trước chạy lại, vì driver ghi đè file cùng tên. Không dùng một log thành công để suy ra các lần chạy khác.

Clean verify phần production cuối đạt **164 ca được phát hiện, 111 thực chạy, 53 skip, 0 failure/error** tại `.runtime/br13/full.log`, seed class/method 20261129. Một skip mới là harness BR-13 khi guard riêng tắt; 52 skip cũ giữ nguyên điều kiện, không suy ra provider/mail tùy chọn đã chạy. Sau khi cô lập storage fixture, lượt verify riêng cuối đạt 4/4, không skip. Đã xác minh JAR chứa AdmissionEvent và không chứa control server/harness; PowerShell parser, liên kết tài liệu và whitespace đạt. MySQL workspace được dừng sạch sau kiểm thử. Không đổi thuật toán khóa, quota mặc định, schema/migration, Session/principal hoặc provider thật. Chưa đóng BR-14/BR-15.
