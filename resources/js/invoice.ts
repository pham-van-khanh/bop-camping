import { toPng } from 'html-to-image';

/**
 * Trang phiếu thuê (Blade độc lập, không qua Inertia): nút "Tải ảnh PNG" chụp đúng thẻ
 * #invoice-card ở độ nét gấp đôi để gửi Zalo/Messenger vẫn đọc rõ.
 */
const button = document.getElementById(
    'download-png',
) as HTMLButtonElement | null;
const card = document.getElementById('invoice-card');

button?.addEventListener('click', async () => {
    if (!card) return;
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Đang tạo ảnh…';
    try {
        const dataUrl = await toPng(card, { pixelRatio: 2, cacheBust: true });
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `phieu-thue-${button.dataset.code ?? 'bopcamping'}.png`;
        a.click();
    } catch {
        alert('Không tạo được ảnh — thử lại hoặc dùng nút In → Lưu PDF.');
    } finally {
        button.disabled = false;
        button.textContent = label;
    }
});

// QR chuyển khoản là tuỳ chọn: mặc định ẩn (shop thu COD); bật thì vào cả ảnh PNG lẫn bản in.
const qrToggle = document.getElementById(
    'toggle-qr',
) as HTMLInputElement | null;
const qrBlock = document.getElementById('qr-block');
qrToggle?.addEventListener('change', () => {
    if (qrBlock) qrBlock.hidden = !qrToggle.checked;
});
