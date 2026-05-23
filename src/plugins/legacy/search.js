// Plugin: Lệnh "!search" — Tìm kiếm web thông minh bằng AI (DuckDuckGo + Local AI)
//
// ═══════════════════════════════════════════════════════════════════
//  HƯỚNG DẪN SỬ DỤNG:
//    !search [câu hỏi/từ khóa]
//
//  Ví dụ:
//    !search tin tức Việt Nam hôm nay
//    !search Gemini AI là gì
//    !search thời tiết Hà Nội ngày mai
//
//  Cách hoạt động:
//    1. Bot tìm kiếm DuckDuckGo để lấy kết quả thực từ internet
//    2. Đưa kết quả vào Local AI (Ollama) để tổng hợp thành câu trả lời
//    3. Hiển thị câu trả lời + danh sách nguồn tham khảo
// ═══════════════════════════════════════════════════════════════════

const axios = require('axios');
const apikey = require('../../../../apikey');

module.exports = {
    name: "search",
    description: "Tìm kiếm web thông minh — AI đọc internet và tổng hợp câu trả lời",
    usage: "!search [câu hỏi hoặc từ khóa]",
    author: "ASURA2123",

    async onMessage({ api, event }) {
        const { threadID, messageID, body, senderID } = event;
        if (!body) return;

        // ── 1. Kiểm tra trigger ───────────────────────────────────────────
        const trigger = "!search";
        if (!body.trim().toLowerCase().startsWith(trigger)) return;

        const query = body.slice(trigger.length).trim();
        if (!query) {
            return api.sendMessage(
                "🔎 Hướng dẫn sử dụng lệnh tìm kiếm AI:\n" +
                "─────────────────────\n" +
                "Cú pháp: !search [câu hỏi]\n\n" +
                "Ví dụ:\n" +
                "• !search tin tức Việt Nam hôm nay\n" +
                "• !search Gemini AI là gì\n" +
                "• !search thời tiết Hà Nội\n" +
                "• !search iPhone 16 giá bao nhiêu\n\n" +
                "🤖 AI sẽ tìm trên internet và tóm tắt kết quả cho bạn!",
                threadID, messageID
            );
        }

        // ── 2. Gửi tin nhắn thông báo đang xử lý ─────────────────────────
        const loadingMsgID = null;

        try {
            // ── 3. Lấy hoặc tạo API Key cho người dùng ───────────────────
            const adminIds = (process.env.ADMIN_IDS || "").split(",").map(id => id.trim());
            const isAdmin = adminIds.includes(String(senderID));
            const keyType = isAdmin ? 'vip' : 'normal';
            const keyResult = await apikey.createKey(String(senderID), keyType);
            const userKey = keyResult.apiKey;

            // ── 4. Gọi Search Service (cổng 4000) ────────────────────────
            const startTime = Date.now();
            const response = await axios.get('http://127.0.0.1:4000/service/normal/search', {
                params: { prompt: query, apiKey: userKey },
                timeout: 70000  // 70 giây — tìm web + AI tổng hợp cần thời gian
            });

            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

            // ── 5. Thu hồi tin nhắn loading ──────────────────────────────
            if (loadingMsgID) {
                try { await api.unsendMessage(loadingMsgID, threadID); } catch (_) {}
            }

            const result = response.data;

            if (!result.success || !result.data) {
                throw new Error(result.error || 'Dịch vụ tìm kiếm không trả về kết quả hợp lệ');
            }

            const data = result.data;
            const aiAnswer = data.response || 'Không có câu trả lời';
            const sources = data.search_results || [];
            const modelUsed = data.model || 'Local AI';
            // Xác định nhãn hiển thị cho Model
            let cleanModel = modelUsed;
            if (modelUsed.includes(' - ')) {
                cleanModel = modelUsed.split(' - ')[1] || modelUsed;
            } else if (modelUsed.includes('Local AI (')) {
                // Trích xuất tên model từ Local AI (qwen2.5:3b)
                const match = modelUsed.match(/\(([^)]+)\)/);
                if (match) cleanModel = match[1];
            }

            // ── 6. Soạn tin nhắn trả lời ─────────────────────────────────
            let replyMsg = `${aiAnswer}\n\n`;
            replyMsg += `─────────────────────\n`;
            replyMsg += `${cleanModel} | ⏱ ${elapsed}s | Tự động xóa sau 30s`;

            api.sendMessage(replyMsg, threadID, (err, info) => {
                if (info && info.messageID) {
                    setTimeout(() => {
                        api.unsendMessage(info.messageID, (unsendErr) => {
                            if (unsendErr) console.warn('[AUTO_DELETE] Không thể tự động xóa tin nhắn:', unsendErr.message);
                            else console.log('[AUTO_DELETE] Đã tự động xóa tin nhắn tìm kiếm AI sau 30 giây.');
                        });
                    }, 30000); // 30 giây
                }
            }, messageID);

        } catch (error) {
            // ── Thu hồi tin nhắn loading khi có lỗi ──────────────────────
            if (loadingMsgID) {
                try { await api.unsendMessage(loadingMsgID, threadID); } catch (_) {}
            }

            let errMsg = error.message;
            if (error.code === 'ECONNABORTED') {
                errMsg = 'Hết thời gian chờ — AI đang xử lý quá lâu. Hãy thử lại sau giây lát.';
            } else if (error.response && error.response.data) {
                errMsg = error.response.data.error || errMsg;
            }

            console.error('[SEARCH_PLUGIN] Lỗi:', errMsg);
            api.sendMessage(
                `❌ Tìm kiếm thất bại!\n` +
                `─────────────────────\n` +
                `Lỗi: ${errMsg}\n\n` +
                `💡 Gợi ý: Hãy chắc chắn bot đang chạy đầy đủ và thử lại.`,
                threadID, messageID
            );
        }
    }
};
