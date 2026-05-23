// Plugin mẫu: Lệnh "ping" — kiểm tra bot còn sống không
// Cách dùng: Nhắn "ping" vào chat

module.exports = {
    name: "ping",
    description: "Kiểm tra bot có đang hoạt động không",
    author: "ASURA2123",

    onMessage({ api, event }) {
        const { threadID, messageID, body } = event;
        if (!body) return;

        if (body.trim().toLowerCase() === "ping") {
            api.sendMessage("🏓 Pong! Bot đang hoạt động bình thường.", threadID, messageID);
        }
    }
};
