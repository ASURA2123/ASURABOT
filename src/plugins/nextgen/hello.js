// Plugin mẫu (NextGen style): Lệnh "!hello" — chào hỏi người dùng
// NextGen plugins có thể dùng async/await và có cấu trúc rõ ràng hơn
// Cách dùng: Nhắn "!hello" vào chat

module.exports = {
    name: "hello",
    description: "Bot chào hỏi người dùng",
    usage: "!hello",
    author: "ASURA2123",
    version: "1.0.0",

    async onMessage({ api, event }) {
        const { threadID, messageID, body, senderID } = event;
        if (!body) return;

        if (body.trim().toLowerCase() === "!hello") {
            try {
                // Lấy thông tin người gửi
                const userInfo = await api.getUserInfo(senderID);
                const user = userInfo[senderID];
                const name = user?.name || "bạn";

                await api.sendMessage(
                    `👋 Xin chào, ${name}!\n🤖 Tôi là bot được xây dựng trên Fca-Unofficial NextGen Framework.\n📦 @asura21232/fca-unofficial-nextgen`,
                    threadID,
                    messageID
                );
            } catch (err) {
                await api.sendMessage("👋 Xin chào! Tôi là Bot NextGen.", threadID, messageID);
            }
        }
    }
};
