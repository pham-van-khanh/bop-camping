import type { PageProps } from '@/types';
import { usePage } from '@inertiajs/react';

/**
 * Icon Zalo (public/images/zalo-icon.png — nền trong suốt, đã sẵn khối bo góc + đuôi bong bóng).
 * alt rỗng vì link bọc ngoài đã có aria-label mô tả rồi.
 */
function ZaloMark({ size = 48 }: { size?: number }) {
    return (
        <img
            src="/images/zalo-icon.png"
            width={size}
            height={size}
            alt=""
            className="flex-none"
        />
    );
}

/**
 * Nút Zalo nổi, nằm ngay TRÊN nút Góp ý (FeedbackWidget: bottom-5 + h-12 = chiếm 20→68px,
 * nút này ở 80→128px nên hở 12px). Điện thoại không có nút Góp ý nổi nên nút này xuống 20px.
 *
 * Mở thẳng Zalo cá nhân số 0373655008 (bopcamping-ygsu, trước đó là OA) — một đích
 * duy nhất nên không có panel chọn tài khoản. OA và các số khác nằm ở footer.
 */
export default function ZaloFloatButton() {
    const { site } = usePage<PageProps>().props;
    const url = site?.zalo_float;

    if (!url) return null;

    return (
        <a
            href={url}
            target="_blank"
            rel="noreferrer"
            aria-label="Liên hệ Zalo"
            data-track-placement="float"
            title="Nhắn Zalo cho BỐP CAMPING"
            className="fixed bottom-[calc(20px+var(--float-offset,0px))] right-5 z-[80] grid h-12 w-12 place-items-center rounded-[14px] outline-none transition [filter:drop-shadow(0_4px_10px_rgba(0,0,0,.3))] hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#0068FF] focus-visible:ring-offset-2 sm:bottom-[calc(80px+var(--float-offset,0px))]"
        >
            <ZaloMark />
        </a>
    );
}
