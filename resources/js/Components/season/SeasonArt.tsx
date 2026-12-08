import type { SeasonId } from '@/seasons';
import type { buildScenes } from '@/seasons/scenes';
import { useEffect, useState } from 'react';

type Scenes = ReturnType<typeof buildScenes>;

/** Dựng 1 lần cho cả trang; bên trong buildScenes() đã cache từng mùa. */
let scenes: Scenes | null = null;
let loading: Promise<Scenes> | null = null;

/** Tải code dựng cảnh (chunk riêng) đúng một lần. */
function loadScenes(): Promise<Scenes> {
    loading ??= import('@/seasons/scenes').then(
        (m) => (scenes = m.buildScenes()),
    );
    return loading;
}

/**
 * Cảnh SVG động của banner (docs/seasonal-theme/design/js/scenes.js).
 *
 * - Chỉ dựng ở trình duyệt: mỗi cảnh 70–150 KB SVG, nhét vào HTML server render thì
 *   trang chủ nặng thêm chừng ấy. Lần vẽ đầu (cả SSR lẫn hydrate) chỉ có nền màu của
 *   mùa (SeasonalHero tô nền theo tông cảnh); cảnh chèn sau.
 * - Code dựng cảnh (~34 KB) là chunk riêng, tải SAU khi trang đã vẽ — không nằm trên
 *   đường găng First Contentful Paint (đo Phase 6: chunk Welcome 56 → 93 KB làm FCP
 *   mobile chậm thêm). Tải xong một lần thì các lần sau dựng ĐỒNG BỘ trong render, để
 *   lúc đổi mùa bằng View Transition ảnh "sau" đã có cảnh mới — không có khung hình trống.
 * - Chuỗi SVG sinh từ hằng số trong code, không có dữ liệu người dùng → innerHTML an toàn.
 */
export default function SeasonArt({ season }: { season: SeasonId }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        let alive = true;
        loadScenes().then(() => alive && setReady(true));
        return () => {
            alive = false;
        };
    }, []);

    return (
        <div
            className="absolute inset-0 [&>svg]:absolute [&>svg]:inset-0 [&>svg]:h-full [&>svg]:w-full"
            aria-hidden="true"
            dangerouslySetInnerHTML={{
                __html: ready && scenes ? scenes[season] : '',
            }}
        />
    );
}
