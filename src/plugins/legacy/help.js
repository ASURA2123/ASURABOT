// Plugin mẫu: Lệnh "!help" — hiển thị danh sách lệnh
// Cách dùng: Nhắn "!help" vào chat

module.exports = {
    name: "help",
    description: "Xem danh sách tất cả các lệnh của bot",
    usage: "!help",
    author: "ASURA2123",

    onMessage({ api, event }) {
        const { threadID, messageID, body } = event;
        if (!body) return;

        if (body.trim().toLowerCase() === "!help") {
            const helpText = [
                "📋 DANH SÁCH LỆNH BOT",
                "─────────────────────",
                "• ping              → Kiểm tra bot",
                "• !help             → Xem danh sách lệnh",
                "• !uptime           → Thời gian bot đã chạy",
                "─────────────────────",
                "🤖 AI ĐA NĂNG:",
                "• !ai [câu hỏi]     → Hỏi AI (tự tìm web)",
                "• !ai (reply ảnh)   → Nhận diện hình ảnh",
                "• !ai [hỏi] + ảnh   → Hỏi về nội dung ảnh",
                "• !search [từ khóa] → Tìm kiếm web chuyên sâu",
                "─────────────────────",
                "🔑 LỆNH ADMIN:",
                "• !capkey normal    → Cấp Key thường",
                "• !capkey vip       → Cấp Key VIP",
                "• !capkey vip 30    → Cấp Key VIP 30 ngày",
                "─────────────────────",
                "💡 Fca-Unofficial NextGen Framework"
            ].join("\n");

            api.sendMessage(helpText, threadID, messageID);
        }
    }
};
