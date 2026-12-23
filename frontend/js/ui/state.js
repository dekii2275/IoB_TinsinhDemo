// Trạng thái dùng chung giữa các màn. Trạng thái riêng nằm trong từng module.
export const state = {
  last: null,          // kết quả lắp ráp gần nhất
  lastSeq: null,       // kết quả giải trình tự gần nhất
  lastParams: null,    // tham số của lượt lắp ráp đang/đã chạy
  lastSeqSig: "",      // chữ ký tham số của lượt giải trình tự gần nhất
  lastAsmSig: "",      // chữ ký tham số của lượt lắp ráp gần nhất
  sweep: null,         // lượt quét tham số hiện tại
  fasta: null,         // bản ghi FASTA đang chọn
  fastaRecords: [],    // mọi bản ghi trong file vừa tải
  fastaFileName: "",
  scenarioId: null     // kịch bản học tập đang mở
};
