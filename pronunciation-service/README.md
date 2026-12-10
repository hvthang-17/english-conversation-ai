# Dịch vụ chấm phát âm local

`app.py` dùng model phoneme và heuristic để chấm so với câu mẫu. Không coi điểm là chứng nhận trình độ. Chất lượng model chưa được xác minh bằng các test giả lập.

Backend bật qua `PRONUNCIATION_PROVIDER=local`, `PRONUNCIATION_LOCAL_ENABLED=true`; URL mặc định `http://127.0.0.1:8090/assess`. Chỉ bind dịch vụ vào loopback khi chạy cùng máy; endpoint Python không tự xác thực người dùng. Tạo môi trường Python riêng, cài `requirements.txt`, rồi chạy `python -m uvicorn app:app --host 127.0.0.1 --port 8090` từ thư mục này. Các model phải được chuẩn bị riêng; không tải model hoặc gọi AI thật trong kiểm thử mặc định.

Dịch vụ dùng câu mẫu để đối chiếu âm vị và để trống `recognizedText`. `GET /health` trả `unscriptedAvailable: false`. Dùng Azure Speech để chấm nói tự do trong hội thoại.

Kiểm thử offline không cần tải model: `python -m unittest -v test_regressions`. HTTP/model được mock; không dùng audio cá nhân. [Quyết định an toàn](../docs/decisions/0024-practice-coach-safety.md).
