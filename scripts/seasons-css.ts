/**
 * Sinh resources/css/seasons.generated.css từ cấu hình mùa (resources/js/seasons/*.ts).
 *
 *   npm run seasons:css
 *
 * Test tests/js/seasonTheme.test.tsx đỏ nếu file CSS lệch với cấu hình TS — sửa màu
 * mùa nào thì chạy lại lệnh này rồi commit cả hai.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildSeasonCss } from '../resources/js/seasons';

const out = resolve(__dirname, '../resources/css/seasons.generated.css');
writeFileSync(out, buildSeasonCss());
console.log(`Đã ghi ${out}`);
