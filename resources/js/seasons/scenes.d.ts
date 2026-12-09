import type { SeasonId } from './types';

/**
 * Bộ dựng cảnh SVG cho banner. Đọc `scenes.spring` thì mới dựng mùa đó (có cache) —
 * mỗi giá trị là một chuỗi `<svg …>` hoàn chỉnh, sinh từ hằng số trong code
 * (không có dữ liệu người dùng), nên chèn bằng innerHTML an toàn.
 */
export declare function buildScenes(): Readonly<Record<SeasonId, string>>;
