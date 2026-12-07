import type { SeasonId } from '@/seasons';
import { buildScenes } from '@/seasons/scenes';
import { useEffect, useState } from 'react';

/** Dựng 1 lần cho cả trang; bên trong buildScenes() đã cache từng mùa. */
let scenes: ReturnType<typeof buildScenes> | null = null;
const sceneFor = (season: SeasonId) => (scenes ??= buildScenes())[season];

/**
 * Cảnh SVG động của banner (docs/seasonal-theme/design/js/scenes.js).
 *
 * - Chỉ dựng ở trình duyệt: mỗi cảnh 70–150 KB SVG, nhét vào HTML server render thì
 *   trang chủ nặng thêm chừng ấy. Lần vẽ đầu (cả SSR lẫn hydrate) chỉ có nền màu của
 *   mùa; mount xong mới chèn cảnh (dựng mất < 10ms).
 * - Sau khi mount thì dựng ĐỒNG BỘ trong render (không qua effect), để lúc đổi mùa bằng
 *   View Transition ảnh "sau" đã có cảnh mới — không có khung hình trống.
 * - Chuỗi SVG sinh từ hằng số trong code, không có dữ liệu người dùng → innerHTML an toàn.
 */
export default function SeasonArt({ season }: { season: SeasonId }) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    return (
        <div
            className="absolute inset-0 [&>svg]:absolute [&>svg]:inset-0 [&>svg]:h-full [&>svg]:w-full"
            aria-hidden="true"
            dangerouslySetInnerHTML={{
                __html: mounted ? sceneFor(season) : '',
            }}
        />
    );
}
