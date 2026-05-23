// Plugin: Lệnh "!ai" — Trợ lý AI Đa Năng (Chat + Tìm kiếm Web + Nhận diện Ảnh)
//
// ═══════════════════════════════════════════════════════════════════
//  CÁCH DÙNG:
//    !ai [câu hỏi]          → Hỏi AI (tự động tìm web + tổng hợp)
//    !ai (reply vào ảnh)     → Nhận diện/mô tả hình ảnh
//    !ai [câu hỏi] + ảnh    → Hỏi AI về nội dung ảnh đính kèm
// ═══════════════════════════════════════════════════════════════════

const axios = require('axios');
const apikey = require('../../../../apikey');

module.exports = {
    name: "ai",
    description: "Trợ lý AI đa năng: Chat thông minh + Tìm kiếm Web + Nhận diện hình ảnh",
    usage: "!ai [câu hỏi] hoặc reply vào ảnh rồi gõ !ai",
    author: "ASURA2123",

    async onMessage({ api, event }) {
        const { threadID, messageID, body, senderID } = event;
        if (!body) return;

        // ── 1. Kiểm tra trigger ───────────────────────────────────────────
        const trigger = "!ai";
        if (!body.trim().toLowerCase().startsWith(trigger)) return;

        const prompt = body.slice(trigger.length).trim();

        // ── 2. Phát hiện hình ảnh (đính kèm hoặc reply) ──────────────────
        let imageUrl = null;

        // Hàm trích xuất URL ảnh cực kỳ mạnh mẽ hỗ trợ cả ảnh thường và ảnh reply
        function extractImageUrl(att) {
            if (!att) return null;
            
            // 1. Dạng đã format chuẩn của framework
            if (att.type === 'photo' || att.type === 'animated_image' || att.type === 'sticker') {
                return att.url || att.previewUrl || att.thumbnailUrl;
            }
            
            // 2. Dạng raw mercuryJSON của delta
            if (att.mercuryJSON) {
                try {
                    const mercury = typeof att.mercuryJSON === 'string' ? JSON.parse(att.mercuryJSON) : att.mercuryJSON;
                    if (mercury && (mercury.attach_type === 'photo' || mercury.attach_type === 'animated_image')) {
                        return mercury.metadata?.url || mercury.url || mercury.previewUrl;
                    }
                } catch (_) {}
            }
            
            // 3. Dạng blob_attachment (Facebook mới)
            if (att.blob_attachment) {
                const blob = att.blob_attachment;
                if (blob.__typename === 'MessagePhoto' || blob.__typename === 'MessageAnimatedImage') {
                    return blob.large_preview?.uri || blob.preview?.uri || blob.thumbnail?.uri;
                }
            }
            
            // 4. Kiểm tra trực tiếp các thuộc tính URL
            return att.url || att.previewUrl || att.thumbnailUrl || att.uri || att.largePreviewUrl;
        }

        // Kiểm tra ảnh đính kèm trực tiếp trong tin nhắn
        if (event.attachments && event.attachments.length > 0) {
            for (const att of event.attachments) {
                const url = extractImageUrl(att);
                if (url) {
                    imageUrl = url;
                    break;
                }
            }
        }

        // Kiểm tra ảnh trong tin nhắn được reply
        if (!imageUrl && event.messageReply) {
            // 1. Thử trích xuất từ attachments có sẵn trong MQTT payload
            if (event.messageReply.attachments && event.messageReply.attachments.length > 0) {
                for (const att of event.messageReply.attachments) {
                    const url = extractImageUrl(att);
                    if (url) {
                        imageUrl = url;
                        break;
                    }
                }
            }

            // 2. Nếu chưa tìm thấy ảnh nhưng có messageID của tin nhắn reply → Tiến hành fetch đầy đủ tin nhắn qua API
            if (!imageUrl && event.messageReply.messageID) {
                const getMessageFn = api.getMessage || api.chat?.getMessage || api.legacy?.getMessage;
                if (getMessageFn) {
                    console.log(`[AI_PLUGIN] Không có attachments thô. Đang fetch chi tiết tin nhắn reply [ID: ${event.messageReply.messageID}]...`);
                    try {
                        const repliedMsg = await getMessageFn(event.messageReply.messageID);
                        if (repliedMsg) {
                            // Gộp tất cả các nguồn đính kèm tiềm năng của tin nhắn được fetch
                            const allAtts = [];
                            if (repliedMsg.attachments && Array.isArray(repliedMsg.attachments)) {
                                allAtts.push(...repliedMsg.attachments);
                            }
                            if (repliedMsg.blob_attachments && Array.isArray(repliedMsg.blob_attachments)) {
                                allAtts.push(...repliedMsg.blob_attachments);
                            }
                            if (repliedMsg.extensible_attachment) {
                                allAtts.push(repliedMsg.extensible_attachment);
                            }

                            // Quét tìm ảnh
                            for (const att of allAtts) {
                                const url = extractImageUrl(att);
                                if (url) {
                                    imageUrl = url;
                                    console.log(`[AI_PLUGIN] Đã tìm thấy ảnh thành công sau khi fetch: ${url.substring(0, 80)}...`);
                                    break;
                                }
                            }
                        }
                    } catch (fetchErr) {
                        console.warn(`[AI_PLUGIN] Lỗi khi fetch tin nhắn reply:`, fetchErr.message);
                    }
                }
            }
        }

        // Nếu không có prompt VÀ không có ảnh → hướng dẫn
        if (!prompt && !imageUrl) {
            return api.sendMessage(
                "🤖 Trợ lý AI Đa Năng — Hướng dẫn:\n" +
                "─────────────────────\n" +
                "💬 Chat thông minh (có tìm kiếm web):\n" +
                "   !ai thời tiết hôm nay thế nào?\n" +
                "   !ai tin tức Việt Nam mới nhất\n\n" +
                "📷 Nhận diện hình ảnh:\n" +
                "   Reply vào ảnh bất kỳ rồi gõ: !ai\n" +
                "   Hoặc gửi ảnh kèm: !ai đây là cái gì?\n\n" +
                "🔎 AI sẽ tự động tìm kiếm internet\n" +
                "   và tổng hợp kết quả cho bạn!",
                threadID, messageID
            );
        }

        // ── 3. Chọn chế độ xử lý (Vision hoặc Chat) ──────────────────────
        const isVisionMode = !!imageUrl;

        const loadingMsgID = null;

        try {
            // ── 4. Tạo API Key tự động ───────────────────────────────────
            const adminIds = (process.env.ADMIN_IDS || "").split(",").map(id => id.trim());
            const isAdmin = adminIds.includes(String(senderID));
            const keyType = isAdmin ? 'vip' : 'normal';
            const keyResult = await apikey.createKey(String(senderID), keyType);
            const userKey = keyResult.apiKey;

            const startTime = Date.now();
            let result;

            if (isVisionMode) {
                // ═══ CHẾ ĐỘ NHẬN DIỆN HÌNH ẢNH ═══════════════════════════
                console.log(`[AI_PLUGIN] Chế độ Vision — Đang tải ảnh từ: ${imageUrl.substring(0, 80)}...`);

                // Tải ảnh và chuyển sang base64
                const imageResponse = await axios.get(imageUrl, {
                    responseType: 'arraybuffer',
                    timeout: 15000,
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                    }
                });
                const imageBase64 = Buffer.from(imageResponse.data).toString('base64');

                console.log(`[AI_PLUGIN] Ảnh đã tải (${(imageResponse.data.byteLength / 1024).toFixed(0)} KB). Gửi tới Vision AI...`);

                // Gọi POST endpoint cho vision
                const visionRes = await axios.post('http://127.0.0.1:4000/service/normal/chat', {
                    prompt: prompt || 'Hãy mô tả chi tiết hình ảnh này bằng tiếng Việt. Nếu có chữ, hãy đọc và dịch.',
                    imageBase64: imageBase64,
                    apiKey: userKey
                }, { timeout: 100000 }); // Vision cần nhiều thời gian

                result = visionRes.data;

            } else {
                // ═══ CHẾ ĐỘ CHAT + TÌM KIẾM WEB TỰ ĐỘNG ═════════════════
                const chatRes = await axios.get('http://127.0.0.1:4000/service/normal/chat', {
                    params: { prompt: prompt, apiKey: userKey },
                    timeout: 70000
                });
                result = chatRes.data;
            }

            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

            // ── 5. Thu hồi tin nhắn loading ──────────────────────────────
            if (loadingMsgID) {
                try { await api.unsendMessage(loadingMsgID, threadID); } catch (_) {}
            }

            // ── 6. Xử lý phản hồi ───────────────────────────────────────
            if (result.success && result.data) {
                const data = result.data;
                const aiText = data.response || 'Không có phản hồi';
                const model = data.model || 'Unknown';
                const finalKeyType = (data.key_type || keyType).toUpperCase();
                const webSearchUsed = data.web_search_used || false;
                const searchSources = data.search_sources || [];

                // Xác định nhãn hiển thị cho Model
                let cleanModel = model;
                if (model.includes(' - ')) {
                    cleanModel = model.split(' - ')[1] || model;
                }

                // Soạn tin nhắn phản hồi
                let replyMsg = `${aiText}\n\n`;
                
                if (data.similar_image_url) {
                    replyMsg += `🖼️ [Ảnh tương đồng tìm được]:\n🔗 ${data.similar_image_url}\n\n`;
                }

                replyMsg += `─────────────────────\n`;
                replyMsg += `${cleanModel} | ⏱ ${elapsed}s | Tự động xóa sau 30s`;

                api.sendMessage(replyMsg, threadID, (err, info) => {
                    if (info && info.messageID) {
                        setTimeout(() => {
                            api.unsendMessage(info.messageID, (unsendErr) => {
                                if (unsendErr) console.warn('[AUTO_DELETE] Không thể tự động xóa tin nhắn:', unsendErr.message);
                                else console.log('[AUTO_DELETE] Đã tự động xóa tin nhắn phản hồi AI sau 30 giây.');
                            });
                        }, 30000); // 30 giây
                    }
                }, messageID);

            } else {
                // Trường hợp service trả về lỗi nhưng vẫn có data.response
                const errResponse = result.data?.response || result.error || 'Lỗi không xác định';
                throw new Error(errResponse);
            }

        } catch (error) {
            // ── Xử lý lỗi ────────────────────────────────────────────────
            if (loadingMsgID) {
                try { await api.unsendMessage(loadingMsgID, threadID); } catch (_) {}
            }

            let errMsg = error.message;
            if (error.code === 'ECONNABORTED') {
                errMsg = 'Hết thời gian chờ — AI xử lý quá lâu, hãy thử lại.';
            } else if (error.response?.data?.error) {
                errMsg = error.response.data.error;
            }

            console.error('[AI_PLUGIN_ERROR]', errMsg);
            api.sendMessage(
                `❌ Lỗi: ${errMsg}\n\n` +
                `💡 Gợi ý: Đảm bảo bot đã khởi động đầy đủ và thử lại.`,
                threadID, messageID
            );
        }
    }
};
