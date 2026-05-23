// Plugin mẫu: Lệnh "!uptime" — xem thời gian bot đã chạy
// Cách dùng: Nhắn "!uptime" vào chat

const startTime = Date.now();

function formatUptime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours   = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours}h ${minutes}m ${seconds}s`;
}

module.exports = {
    name: "uptime",
    description: "Xem thời gian bot đã hoạt động liên tục",
    usage: "!uptime",
    author: "ASURA2123",

    onMessage({ api, event }) {
        const { threadID, messageID, body } = event;
        if (!body) return;

        if (body.trim().toLowerCase() === "!uptime") {
            const uptime = formatUptime(Date.now() - startTime);
            api.sendMessage(`⏱️ Bot đã hoạt động được: ${uptime}`, threadID, messageID);
        }
    }
};
