# BR-14 — Thu hẹp admission và ngân sách connection

Ngày 28/11/2026. **BR-14 hoàn tất** sau hai lượt đo mã cuối và clean verify. [ADR 0023](../../../decisions/0023-admission-transaction-connection.md) ghi thiết kế và ranh giới. [BR-13](br13-admission-measurements.md) là baseline trước thay đổi; không sửa số liệu lịch sử. BR-15 vẫn mở.

## Thay đổi

Giữ GET_LOCK toàn schema và monitor mỗi instance, timeout hai giây; chuyển named lock sang connection đã bind của transaction READ_COMMITTED. Reservation chỉ cần một connection. TransactionSynchronization.afterCompletion nhả khóa sau commit/rollback và trước connection trả vào pool. Không commit/close connection thủ công. Guard từ chối nested transaction hoặc transaction manager không bind đúng datasource. GET_LOCK timeout không gọi callback nghiệp vụ; provider vẫn ngoài transaction/khóa.

Lỗi mở transaction/lấy connection được chuẩn hóa 503 ADMISSION_UNAVAILABLE; commit không thành công vẫn giữ lỗi transaction thay vì báo thành công, không tự retry provider. RELEASE_LOCK lỗi thì abort connection trước khi manager cleanup; abort cũng lỗi sau commit trả ADMISSION_UNAVAILABLE, client phải dùng key chống trùng cũ khi thử lại. Không suy ra lỗi 503 luôn có nghĩa DB chưa commit. Ca lỗi commit/release hiện được fault injection mức transaction, chưa phải mô phỏng mất mạng MySQL thật.

HMAC chỉ phụ thuộc đầu vào được chuẩn bị trước reserve cho create/text/hint/explanation/feedback/upload WAV. Text dùng cùng fingerprint cho replay và accept; key chưa cấu hình giữ nhánh fallback để không làm mất replay create hoặc đảo lỗi owner/provider. Khóa owner → session, version/security, snapshot/catalog, replay/idempotency, quota và claim/attempt vẫn được kiểm tra trong vùng nguyên tử. Prompt từ transcript/snapshot và file stage giữ trong reserve; chuyển ra ngoài cần revalidation hoặc giao thức file riêng. Không lấy giảm số dòng làm bằng chứng cải thiện.

## Workload và kiểm tra

Lặp nguyên workload BR-13: Windows/Java 21.0.11, MySQL 8.4.13 cùng máy, hai JVM Spring Boot đầy đủ, Hikari max/min=10 mỗi app, connectionTimeout=1000 ms fixture; 12 owner/16 session, fake provider 100 ms, warm-up 8 rồi đo 48 mỗi cấu hình một/hai app × tuần tự/bốn client. Quota diagnostic 60 RPM và concurrent=4; trước batch chỉ age attempt hoàn tất trên schema test. Không thay quota mặc định. Ngưỡng đặt trước vẫn P95 tổng reservation ≤500 ms, burst throughput ≥1 tác vụ/s, không admission error và pool pending=0 trong baseline. Không phải benchmark HTTP auth hoặc provider thật.

Harness so CONNECTION_ID của truy vấn JDBC nghiệp vụ với IS_USED_LOCK trong callback để chứng minh cùng MySQL session, không log ID. Ca giữ chín connection assert số active tại thời điểm callback đúng 10; SQL thành công, khóa được giải phóng, pending=0. Ca giữ đủ mười trả 503 ADMISSION_UNAVAILABLE rồi app tự nhận tác vụ lại; pool cạn do tải ngoài vẫn là điều kiện từ chối, không cam kết pool luôn dư.

Quota global/user RPM, concurrency và total-attempt-limit qua hai app đối chiếu chính xác attempt/provider thực gọi; timeout/rollback/crash chạy lại. Rollback nay thử lại cùng owner/session để chứng minh row lock được giải phóng. Kill giữa claim chưa commit phải không có request/attempt/marker mồ côi và app sống tiếp tục nhận tác vụ. Không suy ra kill loopback bao phủ network partition hoặc mọi cửa sổ crash.

Unit dùng DataSourceTransactionManager thật với JDBC mock kiểm thứ tự commit/rollback → release → close, một lần lấy connection, commit lỗi, release lỗi/abort, abort lỗi, đóng acquisition result lỗi sau khi đã có khóa, nested transaction, binding sai và pool hết. MySQL application dùng JpaTransactionManager thực; probe hai JVM cũ dùng DataSourceTransactionManager thực được chạy trong full suite. Hai ca preparation kiểm replay create khi không cấu hình key và chuẩn bị HMAC text đã strip bên ngoài reserve trong khi owner/replay vẫn nằm trong reserve.

## Artifact và lệnh

`scripts/phase2/test-admission.ps1 -EvidenceDirectory '.runtime/br14/final-1'` và `final-2` dùng schema/user mới cho mỗi lượt, giữ nguyên biến guard cũ và phục hồi environment. Tham số evidence chỉ nhận thư mục dưới .runtime workspace, không ghi đè artifact BR-13. Log tổng ở `.runtime/br14/final-1.log`, `final-2.log`; JSON từng event/pool/safety/JFR trong thư mục tương ứng. Lượt đầu khảo sát `.runtime/br14/run-1` trước khi thêm preparation/guard cuối được giữ riêng, không dùng thay bằng chứng mã cuối.

Một lần test-compile lỗi ở unit mới do literal int cho AccountPrincipal(Long,...); đã sửa thành 1L và kiểm lại. Không có assertion bị bỏ để làm test qua. Chưa đổi migration/dependency/DTO, payload Session hoặc principal bridge, không gọi Gemini/Azure/SMTP thật. BR-15 tiếp tục mở.

## So sánh trước/sau

Số liệu đầy đủ: [JSON BR-14](br14-admission-results.json). BR-13 có bốn lượt/schema độc lập (768 reservation); BR-14 có hai lượt mã cuối (384 reservation), mỗi cấu hình 48 mẫu/lượt. Bảng dùng khoảng min–max của percentile từng lượt, không gộp hoặc lấy trung bình percentile.

| App | Client | P95 trước (ms) | P95 sau (ms) | Burst trước (tác vụ/s) | Burst sau (tác vụ/s) | Pool peak trước → sau |
| ---: | ---: | --- | --- | --- | --- | --- |
| 1 | 1 | 23.166–36.608 | 24.746–28.619 | 6.687–7.104 | 7.007–7.387 | 2 → 1 |
| 1 | 4 | 39.710–71.512 | 39.619–48.499 | 23.487–27.354 | 26.024–27.435 | 5 → 3 |
| 2 | 1 | 26.483–33.730 | 28.832–38.753 | 6.752–7.037 | 6.193–7.109 | 2 → 1 |
| 2 | 4 | 40.795–47.027 | 34.495–50.953 | 26.261–26.909 | 25.841–27.128 | 3 → 2 |

Hai lượt sau đều đạt tải đề xuất: P95 24,746–50,953 ms ≤500 ms, throughput burst ≥1 tác vụ/s, không lỗi baseline và pool pending=0. Không tuyên bố mọi cấu hình nhanh hơn: P95 hai app tuần tự có lượt cao hơn baseline; burst throughput hai app bốn client cũng có lượt thấp hơn. Chênh lệch là số đo cùng máy với mẫu nhỏ, chưa có confidence interval hoặc benchmark latency provider thật. Lợi ích xác minh là một connection/reservation, pool peak quan sát giảm và không còn thất bại do mô hình giữ hai connection khi còn một connection trống.

P95 connectionWait trước chủ yếu đo lấy connection/prepare; sau gồm cả bắt đầu transaction và lấy resource Spring. Vì ranh giới đo thay đổi, không dùng riêng trường này để kết luận pool chậm hơn. P95 reservation và GET_LOCK/hold có cùng ý nghĩa tổng thể; cả hai đều đã bật JFR và sampler 10 ms. Pool peak lấy mẫu có thể bỏ lỡ đỉnh ngắn; kiểm tra budget đồng bộ tại callback trong ca chín connection bổ sung bằng chứng trực tiếp.

Các ca quota mỗi lượt: global 3 success/5 reject, user 2/2, concurrency 2/6, total baseline+3 cho 3/5; attempt/provider khớp số success. GET_LOCK bị giữ ngoài trả hai ADMISSION_BUSY rồi cả hai app phục hồi. Rollback không còn row/marker, thử lại cùng owner/session thành công. Pool giữ chín: SUCCESS/pending=0, so với CannotCreateTransactionException ở BR-13; giữ đủ mười: ADMISSION_UNAVAILABLE rồi phục hồi. Kill giữa claim không tạo row mồ côi; từ kill đến tác vụ mới hoàn tất mất 169,064 / 190,914 ms, gồm fake provider 100 ms. Unit 10/10 và preparation 2/2 đạt; mỗi verify admission riêng gồm 11 JUnit case, không skip/failure/error.

Giới hạn vận hành đề xuất giữ Hikari pool 10/app trong phạm vi một/hai app, burst bốn client và workload đã đo; không giảm pool production xuống 1 chỉ vì reservation dùng một connection. Completion, HTTP Session và worker vẫn cần ngân sách. Timeout pool 1000 ms là fixture lỗi, chưa đổi cấu hình production. Đánh giá lại khi thêm workload nền, thay DB/mạng, tăng số app/người dùng hoặc quan sát P95 reservation >500 ms, pending pool hay lỗi admission bất ngờ. GET_LOCK toàn schema vẫn serialize reservation; chưa có cảnh báo tự động được triển khai từ ngưỡng này.

## Hồi quy mã cuối và kết luận

Lệnh tại gốc repository: đặt `MAVEN_ARGS='-o clean -Dsurefire.runOrder=random -Dsurefire.runOrder.random.seed=20261130 -Djunit.jupiter.execution.order.random.seed=20261130'` trong process kiểm thử, chạy `scripts/phase2/test-mysql.ps1`. `.runtime/br14/full.log`: **BUILD SUCCESS, 173 ca được phát hiện, 120 thực chạy, 53 skip, không failure/error**. Tăng chín ca so với BR-13: bảy ca admission transaction và hai preparation. Skip không đổi: harness admission chuyên biệt cần guard riêng, cùng các bộ mail/Azure/môi trường tùy chọn; không dùng skip làm bằng chứng chúng đã chạy.

`verify-module-reports.ps1` xác nhận từng method/class/guard trong manifest BR-12, report mới sau clean: đủ 51 ca, 7 skip, không trùng/mất ca. JSON `.runtime/br14/full-cases.json` có đúng cùng cặp method/class và trạng thái với BR-12. Các ca create/send/finish/replay/snapshot, hint/explanation/feedback/transcription, provider ngoài transaction, hai lượt cạnh tranh, owner, xóa buổi/late completion đều được giữ. Probe DataSourceTransactionManager hai JVM tăng đủ 24 reservation; ứng dụng benchmark dùng JpaTransactionManager thực cũng qua mọi ca an toàn. Unit commit/release là injection JDBC, không tuyên bố network partition thực đã được bao phủ.

Hai lượt chuyên biệt cuối `.runtime/br14/final-1.log`, `final-2.log` đều verify 11/11, không skip/failure/error, schema phase2_auth_20261128120118 và phase2_auth_20261128120450. Clean suite dùng phase2_auth_20261128120641 và schema catalog/upgrade riêng. Không reset database hiện có. Đã kiểm parser PowerShell, biên JAR không có test control server/harness, liên kết nội bộ mới và diff whitespace. MySQL workspace được dừng sạch sau kiểm thử.

Chốt giữ GET_LOCK với connection transaction chung và vùng nguyên tử đã rà soát. Không cần thêm migration/pool riêng hoặc thay khóa JVM để đạt tải mục tiêu. Số liệu chưa cho phép tuyên bố mọi độ trễ/throughput đều cải thiện; mục tiêu đạt và lỗi do yêu cầu hai connection khi pool còn một slot đã được giải quyết. Giữ điều kiện đánh giá lại/giới hạn tải tại ADR 0023. Không thêm dependency, đổi DTO/principal/Session, quota mặc định hoặc gọi provider thật; phân loại lỗi pool 503 được ghi trong API. Chưa nghiệm thu BR-15 hoặc tải production đa host/soak/provider thật.
