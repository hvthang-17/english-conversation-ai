# BR-12 — Chia kiểm thử MySQL theo nghiệp vụ

Ngày 28/11/2026. **BR-12 hoàn tất** sau khi chạy riêng từng nhóm, chạy gộp và clean verify, đối chiếu từng ca và guard.

Đã chuyển 51 ca từ PracticeMysqlTest sang 18 lớp/module; không đưa @Test vào lớp cha. FullSystemMysqlFixture giữ cấu hình app/clock/provider/reset/HTTP/PCM dùng chung, tái sử dụng fixture BR-01; các helper avatar/admin/plan/progress/recommendation nằm tại nhóm sở hữu. Annotation class PHASE1_MYSQL_TEST được ghi rõ ở từng lớp, các guard riêng mail/Azure/context giữ nguyên cùng nội dung method. Manifest ghi class/method/guard/hash, không chỉ số ca.

## Cách chạy

- `scripts/phase2/test-module-mysql.ps1 -Each -Seed 20261128`: chạy riêng 14 nhóm, mỗi lượt schema mới qua script phase2 hiện có; ghi log và JSON từng ca dưới .runtime/br12/groups.
- `scripts/phase2/test-module-mysql.ps1 -Group conversation` hoặc `-Group @('voice','feedback')`: chọn nhóm, selector lấy từ mysql-test-groups.json.
- Không truyền Group/Each: chạy gộp tất cả 18 lớp. Dùng Seed khác cho thứ tự class/method khác; class seed và method seed được truyền rõ ở script hiện tại. Lượt Each đầu dùng method seed 20261128 và class random seed được Surefire ghi trong từng log.
- `scripts/phase2/test-mysql.ps1`: chạy toàn bộ verify, gồm các test nền ngoài 51 ca. Lệnh cũ -Dtest=PracticeMysqlTest giờ chỉ chọn bảy ca conversation; không dùng nó đại diện toàn hệ thống.

verify-module-reports kiểm tra từng method đích đúng một lần, báo cáo mới và trạng thái execute/skip theo guard. Guard class PHASE1 được bật bởi test-mysql; các guard phương thức G8_MAILPIT_TEST, G6_AZURE_FIXTURE và G62_CONTEXT_FIXTURE vẫn cần điều kiện riêng. Khi không bật chúng dự kiến 44 ca chạy, 7 skip. Skip không phải bằng chứng provider thật đã chạy.

Các nhóm đã tách về package: conversation (4 lớp), voice, feedback, review, learning plan, recommendation, progress, support, admin, profile, reminder/mail; thêm ai, auth (2 lớp) và statistics theo sở hữu hiện tại. [Manifest](br12-regression-manifest.json) là danh sách đủ 51 ca; [bảng BR-01](regression-test-inventory.md) đã cập nhật đích.

## Kết quả

Môi trường: Windows PowerShell, Java 21.0.11, Spring Boot 4.1.2, MySQL portable 8.4 trên loopback 3307, Maven dùng cache `.runtime/m2` ở chế độ offline. Mỗi lượt do test-mysql.ps1 cấp schema/user riêng; giữ schema sau chạy, không reset database đang dùng. Gemini dùng FixtureProvider có kiểm tra transaction, pronunciation dùng Mockito, mail thật tắt. Không bật G6_AZURE_FIXTURE, G8_MAILPIT_TEST hoặc G62_CONTEXT_FIXTURE.

| Nhóm | Ca được phát hiện | Thực chạy | Skip đúng guard |
| --- | ---: | ---: | ---: |
| admin | 3 | 3 | 0 |
| ai | 2 | 2 | 0 |
| auth | 2 | 2 | 0 |
| conversation | 14 | 13 | 1 |
| feedback | 8 | 8 | 0 |
| learning_plan | 1 | 1 | 0 |
| profile | 1 | 1 | 0 |
| progress | 1 | 1 | 0 |
| recommendation | 2 | 2 | 0 |
| reminder | 2 | 1 | 1 |
| review | 3 | 3 | 0 |
| statistics | 1 | 1 | 0 |
| support | 1 | 1 | 0 |
| voice | 10 | 5 | 5 |
| **Tổng** | **51** | **44** | **7** |

Chạy riêng 14 nhóm và chạy gộp seed 20261129 đều BUILD SUCCESS, không failure/error. Đã đối chiếu JSON từng ca giữa hai lượt: cùng đủ 51 cặp class/method và cùng trạng thái skip; không chỉ so tổng. Toàn bộ 51 khối method gồm annotation giữ nguyên SHA-256 so với lúc tách. Lớp fixture không chứa @Test. PracticeMysqlTest còn bảy ca hội thoại, sáu thực chạy và một context fixture có guard.

Log lượt riêng: `.runtime/br12/groups/<group>.log`, JSON từng ca `<group>-cases.json`. Lượt gộp: `.runtime/br12/combined/combined.log` và `combined-cases.json`; bằng chứng hash: `.runtime/br12/hash-check.txt`. Các artifact runtime không đưa vào Git; manifest và selector được lưu trong repository để tái chạy.

Clean verify seed 20261130 đã BUILD SUCCESS: **163 ca được phát hiện, 111 thực chạy, 52 skip, 0 failure/error**, cùng tổng và số skip với baseline BR-11. Lệnh thực chạy tại gốc repository:

```powershell
$env:MAVEN_ARGS='-o clean -Dsurefire.runOrder=random -Dsurefire.runOrder.random.seed=20261130 -Djunit.jupiter.execution.order.random.seed=20261130'
.\scripts\phase2\test-mysql.ps1
```

Log `.runtime/br12/full.log`, JSON `.runtime/br12/full-cases.json`. verify-module-reports xác nhận đủ từng ca mới sau lượt clean; đối chiếu `.runtime/br12/cross-run-check.txt` cho thấy cả ba lượt riêng/gộp/toàn bộ có cùng 51 cặp class/method và trạng thái skip/failure. Hai seed class/method cố định khác nhau 20261129/20261130 và lượt riêng seed method 20261128 không phát hiện phụ thuộc thứ tự. Không suy rộng thành bảo đảm cho mọi hoán vị hoặc chạy test song song; fixture dùng provider/quota chung, không cấu hình thực thi song song.

Bảy ca tùy chọn được bảo toàn và xác minh đúng skip, chưa nghiệm thu lại đường chạy có bật guard. 45 skip còn lại thuộc các bộ điều kiện riêng ngoài phạm vi 51 ca; không dùng chúng làm bằng chứng nghiệp vụ đã chạy. Ca Azure giữ mock và guard riêng; ca Mailpit vẫn yêu cầu SMTP sink riêng. Không sửa production/dependency/migration, không gọi provider thật hoặc commit/push. MySQL test được dừng sạch sau kiểm thử.
