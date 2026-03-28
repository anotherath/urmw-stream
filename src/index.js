// Dùng ES Modules cho hiện đại và tương thích tốt với Workers
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const file_id = url.searchParams.get("id");

    // Lấy Token từ Environment Variables trên Cloudflare (Bảo mật hơn)
    const BOT_TOKEN = env.BOT_TOKEN;

    if (!file_id) return new Response("Thiếu file_id!", { status: 400 });

    try {
      // 1. Lấy thông tin file từ Telegram
      const fileInfoResponse = await fetch(
        `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${file_id}`
      );
      const fileInfo = await fileInfoResponse.json();

      if (!fileInfo.ok)
        return new Response("Telegram file not found", { status: 404 });

      const filePath = fileInfo.result.file_path;
      const downloadUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;

      // 2. Chuẩn bị Header, chuyển tiếp header 'Range' nếu client yêu cầu (tua nhạc, iOS)
      const fetchHeaders = new Headers();
      const rangeConfig = request.headers.get("Range");
      if (rangeConfig) {
        fetchHeaders.set("Range", rangeConfig);
      }

      // 3. Fetch file từ Telegram
      const response = await fetch(downloadUrl, { headers: fetchHeaders });

      // 4. Trả về stream trực tiếp
      // Kế thừa các header gốc từ Telegram để lấy đúng Content-Range, Content-Length...
      const responseHeaders = new Headers(response.headers);
      
      // Ghi đè các header cần thiết để TRÌNH DUYỆT PHÁT NHẠC (Thay vì tải file)
      responseHeaders.set("Content-Type", "audio/mpeg"); 
      responseHeaders.set("Content-Disposition", "inline"); // inline = phát tại chỗ, attachment = tải về
      responseHeaders.set("Access-Control-Allow-Origin", "*"); // Tránh lỗi CORS ở App/Web
      responseHeaders.set("Cache-Control", "public, max-age=31536000"); // Cache file lâu

      return new Response(response.body, {
        status: response.status, // Giữ nguyên HTTP Status (200 cho full, 206 cho partial/tua nhạc)
        statusText: response.statusText,
        headers: responseHeaders,
      });
    } catch (err) {
      return new Response(`Server Error: ${err.message}`, { status: 500 });
    }
  },
};
