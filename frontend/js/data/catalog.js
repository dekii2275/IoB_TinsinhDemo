// Nội dung tĩnh của Màn 1 và hồ sơ sinh học của các bộ gen mẫu.
export const SAMPLE_CATALOG = [
  { key: "phix", name: "φX174 đầy đủ", len: "5.386 nt", topo: "ADN vòng", tag: "NC_001422.1 · Virus" },
  { key: "human_mt", name: "Ty thể người đầy đủ", len: "16.569 nt", topo: "ADN vòng", tag: "NC_012920.1 · Người" },
  { key: "lambda", name: "Phage Lambda đầy đủ", len: "48.502 nt", topo: "ADN thẳng", tag: "NC_001416.1 · Phage" },
  { key: "repeat", name: "Đoạn lặp 60 nt × 3", len: "2.000 nt", topo: "ADN vòng", tag: "Mô phỏng · Thử k" },
  { key: "phix1000", name: "φX174 (1.000 nt đầu)", len: "1.000 nt", topo: "ADN vòng", tag: "Thử nghiệm nhanh" },
  { key: "ecoli_50000", name: "E. coli K-12 · 50k", len: "50.000 nt", topo: "ADN thẳng", tag: "NC_000913.3 · Vi khuẩn" },
  { key: "ecoli_100000", name: "E. coli K-12 · 100k", len: "100.000 nt", topo: "ADN thẳng", tag: "NC_000913.3 · Vi khuẩn" },
  { key: "human_chr21_50000", name: "Người · NST 21 · 50k", len: "50.000 nt", topo: "ADN thẳng", tag: "NC_000021.9 · Người" },
  { key: "human_chr21_100000", name: "Người · NST 21 · 100k", len: "100.000 nt", topo: "ADN thẳng", tag: "NC_000021.9 · Người" }
];

export const GENOME_PROFILES = {
  phix: {
    species: "Enterobacteria phage φX174",
    group: "Virus thực khuẩn · Họ Microviridae",
    type: "ssDNA vòng dương (+)",
    host: "Vi khuẩn Escherichia coli",
    status: "Bộ gen ADN đầu tiên được giải trình tự (Fred Sanger, 1977)",
    traits: ["11 gen mã hóa", "Gen chồng lấp (B trong A, E trong D)", "Không có intron"],
    note: "Do kích thước vỏ capsid rất nhỏ, φX174 nén thông tin bằng cách để nhiều gen đọc chồng lên nhau ở các khung đọc khác nhau."
  },
  phix1000: {
    species: "Enterobacteria phage φX174 (đoạn trích)",
    group: "Virus thực khuẩn · 1.000 nt đầu",
    type: "ssDNA vòng (đoạn đầu)",
    host: "Escherichia coli",
    status: "Vùng khởi đầu chứa các gen C, K, D, E, J",
    traits: ["1.000 nt", "Chứa gen K & E chồng khung", "Phù hợp soi chi tiết"],
    note: "Đoạn 1.000 base đầu tiên của φX174, nơi tập trung dày đặc các vùng gen chồng lấp kinh điển."
  },
  human_mt: {
    species: "Homo sapiens (Ty thể người)",
    group: "Bào quan tế bào nhân thực · mtDNA",
    type: "dsDNA vòng kép",
    host: "Tế bào người (di truyền theo dòng mẹ)",
    status: "Chuẩn tham chiếu Cambridge (rCRS · NC_012920.1)",
    traits: ["37 gen (13 protein, 22 tRNA, 2 rRNA)", "Mật độ mã hóa ~93%", "Vùng D-loop siêu biến đổi"],
    note: "Bộ gen ty thể có tốc độ đột biến cao hơn ADN nhân và không tái tổ hợp, thường dùng trong nghiên cứu tiến hóa và pháp y."
  },
  lambda: {
    species: "Escherichia virus Lambda (Phage λ)",
    group: "Virus thực khuẩn · Họ Siphoviridae",
    type: "dsDNA thẳng có đầu dính cos (12 nt)",
    host: "Escherichia coli K-12",
    status: "Mô hình kinh điển về công tắc di truyền tan / tiềm tan",
    traits: ["~73 gen", "Phân cực GC rõ rệt (trái ~57% · phải ~42%)", "Đóng vòng khi vào tế bào chủ"],
    note: "Nhìn trên biểu đồ GC bên cạnh, nửa trái giàu GC mã hóa vỏ và đuôi phage, còn nửa phải giàu AT chứa vùng điều hòa và tái tổ hợp."
  },
  repeat: {
    species: "Trình tự tổng hợp (Benchmark đoạn lặp)",
    group: "Dữ liệu mô phỏng tin sinh học",
    type: "ADN vòng nhân tạo",
    host: "Kiểm thử thuật toán lắp ráp",
    status: "Cố ý chèn 3 bản sao giống hệt nhau dài 60 nt",
    traits: ["3 đoạn lặp 60 nt (@301, @901, @1501)", "Bẫy rẽ nhánh khi k < 60", "Lắp trọn khi k > 60"],
    note: "Minh họa lý do vì sao các đoạn lặp dài hơn k-mer làm đồ thị De Bruijn bị gập lại và đứt thành nhiều contig."
  },
  ecoli_50000: {
    species: "Escherichia coli str. K-12 substr. MG1655",
    group: "Vi khuẩn Gram âm · Enterobacteriaceae",
    type: "dsDNA vòng (đoạn trích 50 kb)",
    host: "Sinh vật mô hình chuẩn phòng thí nghiệm",
    status: "Đoạn trích 50.000 nt từ hệ gen 4,64 Mb",
    traits: ["Tổ chức theo operon", "GC trung bình ~50,8%", "Mật độ gen ~88%"],
    note: "Đoạn đầu nhiễm sắc thể E. coli K-12, bắt đầu từ vùng operon thrLABC điều hòa sinh tổng hợp threonine."
  },
  ecoli_100000: {
    species: "Escherichia coli str. K-12 substr. MG1655",
    group: "Vi khuẩn Gram âm · Enterobacteriaceae",
    type: "dsDNA vòng (đoạn trích 100 kb)",
    host: "Sinh vật mô hình chuẩn phòng thí nghiệm",
    status: "Đoạn trích 100.000 nt từ hệ gen 4,64 Mb",
    traits: ["~90 gen vi khuẩn", "GC trung bình ~50,8%", "Kiểm thử quy mô lớn"],
    note: "Quy mô 100 kb cho thấy ưu thế tốc độ tuyến tính của đồ thị De Bruijn so với đồ thị chồng lấp."
  },
  human_chr21_50000: {
    species: "Homo sapiens · Nhiễm sắc thể 21",
    group: "Hệ gen nhân người · GRCh38",
    type: "dsDNA thẳng (đoạn trích 50 kb)",
    host: "Tế bào người (NST thường nhỏ nhất)",
    status: "Đoạn trích 50.000 nt giàu vùng không mã hóa",
    traits: ["Intron dài", "Nhiều đoạn lặp Alu/LINE", "GC biến thiên mạnh"],
    note: "Hệ gen nhân người chứa tỷ lệ lớn trình tự lặp xen kẽ, tạo độ phức tạp cao hơn nhiều so với virus và vi khuẩn."
  },
  human_chr21_100000: {
    species: "Homo sapiens · Nhiễm sắc thể 21",
    group: "Hệ gen nhân người · GRCh38",
    type: "dsDNA thẳng (đoạn trích 100 kb)",
    host: "Tế bào người",
    status: "Đoạn trích 100.000 nt từ NST 21",
    traits: ["Mật độ lặp cao", "Vùng không mã hóa chiếm ưu thế", "Thử thách lắp ráp đọc ngắn"],
    note: "Minh họa giới hạn của giải trình tự đoạn đọc ngắn trước các vùng lặp dài trong hệ gen sinh vật bậc cao."
  }
};

export const GUIDED_SCENARIOS = [
  {
    id: "repeat_trap",
    badge: "Đoạn lặp",
    title: "Bẫy đoạn lặp (k = 31 vs 65)",
    desc: "3 đoạn lặp 60 nt; k = 31 làm đồ thị rẽ nhánh và đứt contig.",
    params: { genome: "repeat", len: 100, cov: 30, err: 0, k: 31, filter: "off", clean: false, overlap: true, minOv: 31, seed: 42 },
    nextLabel: "Tăng k = 65 →",
    nextParams: { k: 65 }
  },
  {
    id: "noise_rescue",
    badge: "Lỗi đọc",
    title: "Lọc nhiễu 1% lỗi đọc",
    desc: "1% lỗi tạo nhánh cụt & bong bóng; bật lọc tự động và làm sạch để khôi phục.",
    params: { genome: "phix", len: 100, cov: 30, err: 1, k: 31, filter: "off", clean: false, overlap: false, minOv: 31, seed: 42 },
    nextLabel: "Bật lọc + làm sạch →",
    nextParams: { filter: "auto", clean: true }
  },
  {
    id: "speed_race",
    badge: "Tốc độ",
    title: "So sánh O(N²) vs O(N·L)",
    desc: "Đối chiếu thời gian chạy giữa De Bruijn và đồ thị chồng lấp ở 30x.",
    params: { genome: "phix", len: 100, cov: 30, err: 0, k: 31, filter: "off", clean: false, overlap: true, minOv: 31, seed: 42 },
    nextLabel: "Thử lại ở 5x →",
    nextParams: { cov: 5 }
  },
  {
    id: "cov_gap",
    badge: "Thiếu phủ",
    title: "Độ phủ thấp (3x)",
    desc: "Độ phủ 3x tạo vùng 0x khiến bộ gen vỡ thành nhiều contig ngắn.",
    params: { genome: "phix", len: 100, cov: 3, err: 0, k: 31, filter: "off", clean: false, overlap: true, minOv: 31, seed: 42 },
    nextLabel: "Tăng độ phủ lên 20x →",
    nextParams: { cov: 20 }
  }
];
