"""Five-minute narration. Vietnamese voice, subtitles and on-screen text."""
DURATIONS = [39, 42, 31, 35, 35, 30, 30, 30, 30, 15]
TITLES = ["BỘ GEN ĐẦU TIÊN", "ĐẬP VỠ BỘ GEN", "ĐỒ THỊ CHỒNG LẤP", "ĐỒ THỊ DE BRUIJN",
          "CUỘC ĐUA THUẬT TOÁN", "TÌM THAM SỐ PHÙ HỢP", "KHI LỖI XUẤT HIỆN",
          "LÀM SẠCH ĐỒ THỊ", "TÁI TẠO BỘ GEN", "TỪ MẢNH GHÉP ĐẾN BỘ GEN"]

NARRATION = [
    "Dưới kính hiển vi quang học, nhà khoa học quan sát vi khuẩn E coli. "
    "Muốn thấy những gì nhỏ hơn khoảng hai trăm nanômét, phải chuyển sang kính hiển vi điện tử. "
    "Bám trên vi khuẩn là thực khuẩn thể Phi X một bảy bốn, rộng chỉ khoảng hai mươi lăm nanômét. "
    "Vỏ của nó gồm sáu mươi protein F và mười hai gai protein G. "
    "Bên trong là một vòng ADN mạch đơn, dài năm nghìn ba trăm tám mươi sáu nuclêôtit. "
    "Năm 1977, Frederick Sanger đọc trọn vẹn bộ gen này, bộ gen ADN đầu tiên trong lịch sử. "
    "Hôm nay, ta đọc lại nó bằng thuật toán đồ thị.",

    "Nhưng máy giải trình tự không đọc một mạch từ đầu đến cuối. "
    "Mẫu ADN được nạp vào máy, cắt thành những mảnh ngắn, rồi gắn lên một tấm kính gọi là flow cell. "
    "Mỗi mảnh được nhân bản tại chỗ thành một cụm. "
    "Ở mỗi chu kỳ, máy gắn thêm một nuclêôtit phát huỳnh quang và chụp ảnh; màu sắc cho biết base tiếp theo. "
    "Kết quả là hàng nghìn đoạn đọc ngắn, không kèm vị trí. "
    "Ta mô phỏng điều đó trên máy tính: một nghìn sáu trăm mười sáu đoạn đọc dài một trăm nuclêôtit, độ phủ ba mươi lần. "
    "Rồi xáo trộn tất cả, chỉ còn lại những chuỗi ký tự rời rạc. "
    "Vậy, làm sao ghép chúng lại thành bộ gen ban đầu?",

    "Thuật toán đầu tiên là đồ thị chồng lấp, hay Overlap Graph. "
    "Trong ví dụ nhỏ, phần cuối của đoạn này trùng với phần đầu của đoạn tiếp theo. "
    "Mỗi đoạn đọc tạo thành một đỉnh, còn vùng chồng lấp tạo thành cạnh có hướng. "
    "Chương trình thực nghiệm gộp các đoạn giống hệt nhau, xét mọi cặp đoạn khác nhau, rồi ưu tiên những cạnh có vùng chồng lấp dài nhất để ghép chuỗi. "
    "Đây là một chiến lược tham lam. Khi số đoạn đọc tăng lên, số cặp cần so sánh tăng theo bậc hai.",

    "Thuật toán thứ hai là đồ thị Đờ Brâu, hay De Bruijn Graph. "
    "Trước hết, một cửa sổ trượt tách mỗi đoạn đọc thành các chuỗi con có độ dài k. "
    "Những chuỗi giống nhau được gộp và đếm tần suất. "
    "Mỗi k mer trở thành một cạnh nối tiền tố và hậu tố, đều có độ dài k trừ một. "
    "Trong ví dụ nhỏ, k bằng ba. Còn với dữ liệu thật, k bằng ba mươi mốt. "
    "Chương trình trích xuất các đường đi không phân nhánh để tạo contig. "
    "Số lần quan sát là trọng số hỗ trợ; không có nghĩa là phải lặp lại đoạn gen nhiều lần trong kết quả.",

    "Bây giờ, hai thuật toán nhận cùng bộ dữ liệu và chạy trên cùng máy tính. "
    "Các con số trên màn hình được đo trực tiếp, không phải số liệu minh họa. "
    "Thời gian bao gồm xây dựng đồ thị và lắp ráp, lấy trung vị của ba lần chạy. "
    "Bộ nhớ được đo ở một lượt riêng bằng lượng cấp phát Python cao nhất, không phải toàn bộ bộ nhớ tiến trình. "
    "Khi tăng độ phủ từ năm lên ba mươi lần, đồ thị chồng lấp tăng chi phí rõ rệt. "
    "Ở cấu hình này, De Bruijn chạy nhanh hơn, nhưng kết quả chỉ phản ánh hai cách cài đặt đang được thử nghiệm.",

    "Ta giữ nguyên các đoạn đọc và thay đổi kích thước k. "
    "Với k bằng năm, nhiều trình tự bị gộp lại, tạo các điểm phân nhánh. "
    "K lớn hơn giúp phân biệt những vùng giống nhau. Tuy nhiên, k quá lớn có thể làm đứt đồ thị khi dữ liệu không đủ phủ. "
    "Bảng này cho thấy kết quả thực tế, với các contig dài ít nhất một trăm nuclêôtit. "
    "Tiếp theo, giữ k bằng ba mươi mốt và tăng độ phủ. "
    "Các khoảng trống dần được lấp đầy; tỷ lệ bộ gen khôi phục được thay đổi theo số đoạn đọc.",

    "Dữ liệu thực tế còn chứa lỗi giải trình tự. "
    "Chỉ một nuclêôtit bị thay thế cũng có thể làm sai nhiều k mer liên tiếp, tối đa k chuỗi trong một đoạn đọc. "
    "Các chuỗi sai tạo thêm đỉnh và cạnh, khiến đồ thị phình to. "
    "Ở đây, chương trình giữ nguyên các vị trí lấy mẫu và chỉ tăng tỷ lệ lỗi thay thế từ không, lên một, rồi ba phần trăm. "
    "Hình vẽ chỉ hiển thị một phần đồ thị thật; bộ đếm bên dưới được tính trên toàn bộ đồ thị.",

    "Để làm sạch, hãy đếm xem mỗi k mer xuất hiện bao nhiêu lần. "
    "K mer đúng được đọc lại khoảng mười lăm lần trở lên; k mer do lỗi thường chỉ xuất hiện một, hai lần. "
    "Ta đặt ngưỡng ở chỗ trũng giữa hai đỉnh, là năm lần, và bỏ các k mer hiếm hơn. "
    "Rồi cắt nốt nhánh cụt và bong bóng còn sót. "
    "Với một phần trăm lỗi, tỷ lệ khôi phục tăng từ chín lên một trăm phần trăm, trong một contig duy nhất.",

    "Cuối cùng, ta kiểm chứng hai kết quả lắp ráp ở cấu hình chuẩn không có lỗi đọc. "
    "Các contig được đối chiếu với bộ gen gốc theo cả hai chiều, đồng thời cho phép điểm bắt đầu khác nhau trên ADN dạng vòng. "
    "Tỷ lệ khôi phục là hợp của các vị trí được căn chỉnh; độ đồng nhất được tính trên các base đã căn chỉnh. "
    "Trong thí nghiệm này, cả hai thuật toán đều thu được một contig dài năm nghìn ba trăm tám mươi sáu nuclêôtit, khớp hoàn toàn với bộ gen gốc. "
    "Tốc độ chỉ có ý nghĩa khi đi kèm kiểm chứng chất lượng.",

    "Từ những mảnh ADN rời rạc, thuật toán đồ thị giúp tái tạo thông tin di truyền. "
    "Hiệu năng, độ chính xác, và khả năng xử lý lỗi cần được đánh giá cùng nhau. "
    "Từ những mảnh ghép, đến một bộ gen."
]
