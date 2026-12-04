import { toBlob } from 'html-to-image';

/**
 * Trang phiếu thuê (Blade độc lập, không qua Inertia).
 *
 * "Tải ảnh PNG" KHÔNG chụp thẻ đang hiển thị mà chụp một BẢN SAO đặt ngoài màn hình ở đúng
 * 420px: trên điện thoại thẻ bị co theo bề ngang màn hình nên ảnh mờ/lệch, còn bóng đổ bị
 * iOS Safari cắt thành hình chữ nhật. Chụp bản sao cố định kích thước thì PC và điện thoại
 * ra cùng một ảnh. Độ nét x3 để Zalo/Messenger nén lại vẫn đọc rõ.
 */
const WIDTH = 420;
const PIXEL_RATIO = 3;

const button = document.getElementById(
    'download-png',
) as HTMLButtonElement | null;
const card = document.getElementById('invoice-card');

const imagesReady = (root: HTMLElement) =>
    Promise.all(
        Array.from(root.querySelectorAll('img')).map((img) =>
            img.complete && img.naturalWidth > 0
                ? Promise.resolve()
                : new Promise<void>((resolve) => {
                      img.addEventListener('load', () => resolve(), {
                          once: true,
                      });
                      img.addEventListener('error', () => resolve(), {
                          once: true,
                      });
                  }),
        ),
    );

async function renderCard(): Promise<Blob> {
    const stage = document.createElement('div');
    stage.style.cssText = `position:fixed;left:-10000px;top:0;width:${WIDTH}px;`;
    const clone = card!.cloneNode(true) as HTMLElement;
    clone.removeAttribute('id');
    clone.style.width = `${WIDTH}px`;
    // Bóng đổ nằm NGOÀI khung chụp nên bị cắt thành hình chữ nhật — bản chụp không cần bóng.
    clone.style.boxShadow = 'none';
    stage.appendChild(clone);
    document.body.appendChild(stage);
    try {
        await imagesReady(clone);
        const opts = {
            pixelRatio: PIXEL_RATIO,
            cacheBust: true,
            width: WIDTH,
            height: clone.offsetHeight,
        };
        // Safari/iOS hay trả ảnh thiếu hình ở lần chụp ĐẦU (ảnh/font chưa vào cache canvas):
        // chụp "mồi" một lần bỏ đi rồi chụp lần thật.
        await toBlob(clone, opts);
        const blob = await toBlob(clone, opts);
        if (!blob) throw new Error('empty');
        return blob;
    } finally {
        stage.remove();
    }
}

button?.addEventListener('click', async () => {
    if (!card) return;
    const label = button.textContent;
    const qrBlock = document.getElementById('qr-block');
    if (qrBlock && !qrBlock.hidden && qrBlock.dataset.embedded === '0') {
        alert(
            'Chưa tải được ảnh QR từ ngân hàng nên ảnh PNG sẽ thiếu QR. Tắt "Kèm QR" hoặc thử lại sau ít phút.',
        );
    }
    button.disabled = true;
    button.textContent = 'Đang tạo ảnh…';
    try {
        const blob = await renderCard();
        const name = `phieu-thue-${button.dataset.code ?? 'bopcamping'}.png`;
        const file = new File([blob], name, { type: 'image/png' });

        // Điện thoại: mở bảng chia sẻ (Lưu ảnh / Zalo / Messenger) — iOS không cho tải file
        // bằng thẻ <a download>. Không có thì rơi về tải xuống như máy tính.
        if (navigator.canShare?.({ files: [file] })) {
            try {
                await navigator.share({ files: [file], title: name });
                return;
            } catch (e) {
                if ((e as DOMException).name === 'AbortError') return;
            }
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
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
