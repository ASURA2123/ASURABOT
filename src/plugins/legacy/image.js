// Plugin mẫu: Lệnh "!image" — Gọi dịch vụ tạo ảnh Premium yêu cầu VIP Key
// Cách dùng: Nhắn "!image [mô tả ảnh]" vào chat

const axios = require('axios');
const path = require('path');

// Nạp apikey module từ thư mục apikey chính
const apikey = require('../../../../apikey');

module.exports = {
    name: "image",
    description: "Tạo ảnh Premium siêu thực nghệ thuật (Đặc quyền VIP Key)",
    usage: "!image [mô tả ảnh]",
    author: "ASURA2123",

    async onMessage({ api, event }) {
        const { threadID, messageID, body, senderID } = event;
        if (!body) return;

        // 1. Kiểm tra xem tin nhắn có phải lệnh !image hay không
        const trigger = "!image";
        if (!body.trim().toLowerCase().startsWith(trigger)) return;

        const prompt = body.slice(trigger.length).trim();
        if (!prompt) {
            return api.sendMessage("⚠️ Vui lòng nhập mô tả ảnh. Ví dụ: !image ô tô tương lai bay trên mây", threadID, messageID);
        }

        api.sendMessage("🎨 Đang xác thực đặc quyền VIP và xử lý tạo ảnh...", threadID, (err, info) => {
            const loadingMessageID = info ? info.messageID : null;

            (async () => {
                try {
                    // 2. Tự động nhận diện/tạo API Key cho người dùng
                    const adminIds = (process.env.ADMIN_IDS || "").split(",").map(id => id.trim());
                    const isAdmin = adminIds.includes(String(senderID));

                    // Tạo hoặc truy vấn Key hiện tại từ DB SQLite
                    let keyType = isAdmin ? 'vip' : 'normal';
                    
                    // Để kiểm thử chuẩn xác nhất, ta tự động tạo khóa qua module của apikey
                    const keyResult = await apikey.createKey(String(senderID), keyType);
                    const userKey = keyResult.apiKey;

                    // 3. Thực thi gọi Dịch vụ Tạo ảnh VIP trên cổng 4000
                    const response = await axios.get('http://127.0.0.1:4000/service/vip/image', {
                        params: {
                            prompt: prompt,
                            apiKey: userKey
                        }
                    });

                    const result = response.data;
                    if (result.success) {
                        const finalMessage = result.message;
                        const imageUrl = result.data.imageUrl;
                        const description = result.data.description;

                        let replyMsg = `🎉 ${finalMessage}\n\n`;
                        replyMsg += `${description}\n\n`;
                        replyMsg += `🖼️ Link ảnh Premium: ${imageUrl}\n`;
                        replyMsg += `🌟 Loại khóa xác thực: VIP ACCESS`;

                        if (loadingMessageID) {
                            try {
                                await api.unsendMessage(loadingMessageID, threadID);
                            } catch (unsendErr) {
                                console.warn('[IMAGE] Không thể thu hồi tin nhắn chờ:', unsendErr.message);
                            }
                        }
                        api.sendMessage(replyMsg, threadID, messageID);
                    } else {
                        throw new Error("Không thể thực thi tạo ảnh");
                    }

                } catch (error) {
                    let errMsg = error.message;
                    let isPermissionDenied = false;

                    if (error.response && error.response.data && error.response.data.error) {
                        errMsg = error.response.data.error;
                        if (error.response.status === 403) {
                            isPermissionDenied = true;
                        }
                    }

                    console.error('[COMMAND_IMAGE_ERROR]', errMsg);
                    if (loadingMessageID) {
                        try {
                            await api.unsendMessage(loadingMessageID, threadID);
                        } catch (unsendErr) {
                            console.warn('[IMAGE] Không thể thu hồi tin nhắn chờ:', unsendErr.message);
                        }
                    }

                    if (isPermissionDenied) {
                        // Thiết lập giao diện chặn VIP cực kỳ cao cấp, đính kèm Facebook Link của Admin
                        const adminFbUrl = process.env.ADMIN_FB_URL || "https://www.facebook.com/Anh1314029";
                        
                        let blockMsg = `🛑 TRUY CẬP BỊ TỪ CHỐI (403 FORBIDDEN)\n`;
                        blockMsg += `─────────────────────\n`;
                        blockMsg += `Dịch vụ 'Tạo ảnh siêu thực' chỉ dành riêng cho các thành viên sở hữu khóa VIP API Key.\n\n`;
                        blockMsg += `🔑 Lớp khóa của bạn: NORMAL (Thời hạn dùng thử miễn phí)\n\n`;
                        blockMsg += `👉 Để nâng cấp khóa lên VIP và mở khóa toàn bộ đặc quyền tạo ảnh, hãy nhắn tin trực tiếp với Admin tại đây:\n`;
                        blockMsg += `🔗 ${adminFbUrl}`;

                        api.sendMessage(blockMsg, threadID, messageID);
                    } else {
                        api.sendMessage(`❌ Lỗi hệ thống: ${errMsg}`, threadID, messageID);
                    }
                }
            })();
        });
    }
};
