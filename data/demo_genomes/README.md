# Dữ liệu tham chiếu cho demo

Các trình tự thật được tải từ NCBI bằng `backend/scripts/fetch_demo_genomes.py`.
`manifest.json` lưu accession có phiên bản, vị trí 1-based (bao gồm hai đầu), URL tải, ngày tải và SHA-256 của từng trình tự.

| Mẫu | Dữ liệu dùng trong demo | Nguồn |
| --- | --- | --- |
| Ty thể người | Toàn bộ 16.569 nt, ADN vòng | [NC_012920.1](https://www.ncbi.nlm.nih.gov/nuccore/NC_012920.1) |
| Phage Lambda | Toàn bộ 48.502 nt, ADN thẳng | [NC_001416.1](https://www.ncbi.nlm.nih.gov/nuccore/NC_001416.1) |
| E. coli K-12 MG1655 | Đoạn 1–50.000 hoặc 1–100.000 trên tham chiếu dài 4.639.675 nt | [NC_000913.3](https://www.ncbi.nlm.nih.gov/nuccore/NC_000913.3) |
| Người, NST 21 (GRCh38) | Đoạn 20.000.001–20.050.000 hoặc 20.000.001–20.100.000 trên NST dài 46.709.983 nt | [NC_000021.9](https://www.ncbi.nlm.nih.gov/nuccore/NC_000021.9) |

Các đoạn trích được mô phỏng như ADN thẳng: đoạn đọc không đi qua ranh giới hai đầu. Ty thể người có một base N trong tham chiếu; giữ nguyên N, không tạo đoạn đọc đi qua vị trí chưa xác định đó. Không thay N bằng base giả.

Đây là bộ gen ty thể đầy đủ và các đoạn của bộ gen nhân người, không phải toàn bộ bộ gen người. [GRCh38.p14](https://www.ncbi.nlm.nih.gov/datasets/genome/GCF_000001405.40/) dài khoảng 3,1 tỷ bp; demo lắp ráp trực tiếp trong trình duyệt giới hạn các mẫu tích hợp ở 100.000 nt.

`frontend/js/data/genomes.js` chứa 6 lựa chọn để tải cùng trang, không phụ thuộc truy vấn NCBI khi chạy mô phỏng. Khi số đoạn đọc vượt 4.000, thuật toán so từng cặp chồng lấp được bỏ qua và giao diện ghi rõ; De Bruijn vẫn chạy trên toàn bộ đoạn đã chọn. Không tự giảm mẫu hoặc độ phủ.
