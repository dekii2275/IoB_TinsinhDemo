// Điểm vào của Web Worker: tính toán nặng chạy ngoài luồng giao diện.
import { handleMessage } from "./messages.js";

self.onmessage = e => handleMessage(e.data, message => self.postMessage(message));
