// Plugin: Lệnh "!capkey" — Cấp API Key cho người dùng (Chỉ dành cho Admin)
//
// ═══════════════════════════════════════════════════════════════════
//  HƯỚNG DẪN SỬ DỤNG:
//
//  Cách 1 — Trả lời (Reply) vào tin nhắn của người cần cấp key:
//    !capkey normal          → Cấp key Normal (vô thời hạn)
//    !capkey vip             → Cấp key VIP (vô thời hạn)
//    !capkey vip 30          → Cấp key VIP (30 ngày)
//    !capkey normal 7        → Cấp key Normal (7 ngày)
//
//  Cách 2 — Cấp cho chính mình hoặc chỉ định ID:
//    !capkey normal @me      → Cấp key Normal cho chính mình
//    !capkey vip [uid]       → Cấp key VIP cho user có ID cụ thể
//
// ═══════════════════════════════════════════════════════════════════

const apikey = require('../../../../apikey');

module.exports = {
    name: "capkey",
    description: "Cấp API Key (Normal/VIP) cho người dùng — Chỉ Admin mới dùng được",
    usage: "!capkey [normal|vip] [số_ngày|@me|uid]",
    author: "ASURA2123",

    async onMessage({ api, event }) {
        const { threadID, messageID, body, senderID, messageReply } = event;
        if (!body) return;

        // ── 1. Kiểm tra trigger lệnh ──────────────────────────────────────
        const trigger = "!capkey";
        if (!body.trim().toLowerCase().startsWith(trigger)) return;

        // ── 2. Kiểm tra quyền Admin ───────────────────────────────────────
        const adminIds = (process.env.ADMIN_IDS || "").split(",").map(id => id.trim());
        if (!adminIds.includes(String(senderID))) {
            return api.sendMessage(
                "🚫 Lệnh này chỉ dành cho Admin!\n" +
                "👉 Nếu bạn là Admin, hãy kiểm tra lại cấu hình ADMIN_IDS trong file .env.",
                threadID, messageID
            );
        }

        // ── 3. Phân tích tham số lệnh ─────────────────────────────────────
        const args = body.slice(trigger.length).trim().split(/\s+/);
        // args[0] = loại key (normal/vip)
        // args[1] = số ngày HOẶC uid HOẶC @me (tùy chọn)
        // args[2] = số ngày (nếu args[1] là uid)

        if (args.length === 0 || !args[0]) {
            return api.sendMessage(
                "⚠️ Cú pháp sai! Hướng dẫn sử dụng:\n" +
                "─────────────────────\n" +
                "📌 Reply vào tin nhắn người dùng rồi gõ:\n" +
                "   !capkey normal\n" +
                "   !capkey vip\n" +
                "   !capkey vip 30      (30 ngày)\n\n" +
                "📌 Cấp theo ID người dùng:\n" +
                "   !capkey normal [uid]\n" +
                "   !capkey vip [uid] 30\n\n" +
                "📌 Cấp cho chính mình:\n" +
                "   !capkey vip @me",
                threadID, messageID
            );
        }

        const keyType = args[0].toLowerCase();
        if (keyType !== 'normal' && keyType !== 'vip') {
            return api.sendMessage(
                `❌ Loại key không hợp lệ: "${args[0]}"\n` +
                "✅ Chỉ hỗ trợ: normal hoặc vip",
                threadID, messageID
            );
        }

        // ── 4. Xác định Target (người nhận key) ───────────────────────────
        let targetID = null;
        let expiresInDays = null;

        // Thử xử lý args[1]: có thể là @me, uid số, hoặc số ngày
        if (args[1]) {
            if (args[1].toLowerCase() === '@me') {
                // Cấp cho chính Admin đang gõ lệnh
                targetID = String(senderID);
                if (args[2] && /^\d+$/.test(args[2])) {
                    expiresInDays = parseInt(args[2]);
                }
            } else if (/^\d{10,20}$/.test(args[1])) {
                // args[1] là UID Facebook (10–20 chữ số)
                targetID = args[1];
                if (args[2] && /^\d+$/.test(args[2])) {
                    expiresInDays = parseInt(args[2]);
                }
            } else if (/^\d{1,4}$/.test(args[1])) {
                // args[1] là số ngày ngắn (1-9999), không phải UID
                expiresInDays = parseInt(args[1]);
            }
        }

        // Nếu chưa có targetID → kiểm tra xem có reply vào tin nhắn của ai không
        if (!targetID) {
            if (messageReply && messageReply.senderID) {
                targetID = String(messageReply.senderID);
            } else {
                return api.sendMessage(
                    "⚠️ Không xác định được người nhận key!\n\n" +
                    "Hãy thực hiện một trong hai cách:\n" +
                    "1️⃣ Reply (trả lời) vào tin nhắn của người cần cấp key\n" +
                    "   rồi gõ: !capkey vip\n\n" +
                    "2️⃣ Nhập thẳng UID Facebook của người đó:\n" +
                    "   !capkey vip 100012345678901",
                    threadID, messageID
                );
            }
        }

        // ── 5. Không cho phép cấp key cho Bot của chính mình ─────────────
        try {
            const botInfo = api.getCurrentUserID ? api.getCurrentUserID() : null;
            if (botInfo && String(targetID) === String(botInfo)) {
                return api.sendMessage(
                    "😅 Không thể cấp key cho chính Bot!",
                    threadID, messageID
                );
            }
        } catch (_) { /* Bỏ qua nếu không lấy được botInfo */ }

        // ── 6. Hiển thị thông báo đang xử lý ─────────────────────────────
        const processingMsg = await new Promise((resolve) => {
            api.sendMessage(
                `⏳ Đang tạo API Key ${keyType.toUpperCase()} cho UID: ${targetID}...`,
                threadID,
                (err, info) => resolve(info ? info.messageID : null)
            );
        });

        // ── 7. Tạo Key ────────────────────────────────────────────────────
        try {
            const result = await apikey.createKey(targetID, keyType, expiresInDays);

            // Thu hồi tin nhắn "đang xử lý"
            if (processingMsg) {
                try { await api.unsendMessage(processingMsg, threadID); } catch (_) {}
            }

            if (!result || !result.success) {
                throw new Error("Tạo key thất bại, không có phản hồi từ hệ thống.");
            }

            // ── 8. Soạn tin nhắn thông báo thành công ────────────────────
            const expiryText = expiresInDays
                ? `${expiresInDays} ngày (hết hạn sau ${expiresInDays} ngày)`
                : "Vô thời hạn ♾️";

            const keyTypeEmoji = keyType === 'vip' ? '👑 VIP' : '🔑 Normal';

            const successMsg =
                `✅ Cấp API Key thành công!\n` +
                `─────────────────────\n` +
                `👤 Người nhận: ${targetID}\n` +
                `🏷️  Loại Key: ${keyTypeEmoji}\n` +
                `⏳ Thời hạn: ${expiryText}\n` +
                `─────────────────────\n` +
                `🔑 API Key của bạn:\n` +
                `${result.apiKey}\n` +
                `─────────────────────\n` +
                `⚠️ Hãy lưu lại Key này cẩn thận!\n` +
                `Hệ thống sẽ KHÔNG hiển thị lại Key này nữa.`;

            api.sendMessage(successMsg, threadID, messageID);

            // Ghi log vào console
            console.log(`\x1b[32m[CAPKEY] Admin ${senderID} đã cấp ${keyType.toUpperCase()} Key cho UID: ${targetID}${expiresInDays ? ` (${expiresInDays} ngày)` : ''}\x1b[0m`);

        } catch (error) {
            // Thu hồi tin nhắn "đang xử lý"
            if (processingMsg) {
                try { await api.unsendMessage(processingMsg, threadID); } catch (_) {}
            }

            console.error(`[CAPKEY_ERROR] Lỗi khi tạo key cho ${targetID}:`, error.message);
            api.sendMessage(
                `❌ Tạo API Key thất bại!\n` +
                `─────────────────────\n` +
                `Lỗi hệ thống: ${error.message}`,
                threadID, messageID
            );
        }
    }
};
