/**
 * Gợi ý độ dài SEO cho form admin (bopcamping-b4c3).
 *
 * Các hàm `*Title` dưới đây CHỈ để xem trước — chúng lặp lại đúng cách server ghép
 * <title>, không phải nơi quyết định title. Nguồn thật:
 *   - sản phẩm: ProductController::show  → "Thuê <tên> | BỐP CAMPING"
 *   - combo:    ComboController::show    → "Thuê combo <tên> trọn bộ | BỐP CAMPING"
 *   - trang tĩnh: SeoService::withBrand  → nối " | BỐP CAMPING" khi tiêu đề chưa có brand
 * Đổi cách ghép ở PHP thì sửa cả ở đây (có test tests/js/SeoLengthHint.test.tsx).
 */

export const SEO_BRAND = 'BỐP CAMPING';

/** Google hiện khoảng 50–60 ký tự title trên SERP, dài hơn bị cắt "…". */
export const TITLE_MAX = 60;

/** Meta description nên 120–160 ký tự; server cắt ở 155 (SeoService::plainText). */
export const DESC_MIN = 120;
export const DESC_MAX = 155;

/** Bỏ dấu + hạ chữ thường, tương đương Str::lower(Str::ascii()) bên PHP. */
function normalize(s: string): string {
    return s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase();
}

/** "Thuê <tên>", không lặp khi tên đã mở đầu bằng "Thuê"/"Cho thuê" — khớp SeoService::rentName. */
function rentName(name: string): string {
    const n = name.trim();
    return /^(cho )?thuê(\s|$)/iu.test(n) ? n : `Thuê ${n}`;
}

export function productTitle(name: string): string {
    return staticPageTitle(rentName(name));
}

/** Có phụ đề thì phụ đề (chứa từ khoá) đứng đầu — khớp ComboController::show. */
export function comboTitle(name: string, subtitle = ''): string {
    const sub = subtitle.trim();
    if (sub) return `${sub} — ${name.trim()} | ${SEO_BRAND}`;
    const n = name.trim();
    const lead = /^((cho )?thuê|combo)(\s|$)/iu.test(n)
        ? rentName(n)
        : `Thuê combo ${n}`;
    return `${lead} trọn bộ | ${SEO_BRAND}`;
}

/**
 * Bỏ hậu tố brand ở cuối tiêu đề ("Chính sách bảo mật — BỐP CAMPING" → "Chính sách bảo
 * mật") để dùng làm h1: brand đã có ở logo và <title>, lặp trong h1 chỉ loãng từ khoá.
 * Brand nằm GIỮA câu ("Về BỐP CAMPING — …") là nội dung thật, giữ nguyên.
 */
export function stripBrandSuffix(title: string): string {
    const m = title.match(/^(.*\S)\s*[—–\-|]\s*(\S.*)$/su);
    if (!m || normalize(m[2]) !== normalize(SEO_BRAND)) return title;
    return m[1];
}

/** Tiêu đề đã chứa brand chưa (không phân biệt hoa thường/dấu — "Bop Camping" cũng tính). */
export function hasBrand(title: string): boolean {
    return normalize(title).includes(normalize(SEO_BRAND));
}

export function staticPageTitle(title: string): string {
    const t = title.trim();
    if (t === '') return SEO_BRAND;
    return hasBrand(t) ? t : `${t} | ${SEO_BRAND}`;
}

/**
 * Title callback của createInertiaApp (resources/js/app.tsx) — bopcamping-ft1j.
 *
 * Trang khách: SiteLayout đặt `<Head title={seo.title}>`, mà server (SeoService::page)
 * luôn đảm bảo seo.title có brand → hàm này trả NGUYÊN VĂN, document.title sau hydrate
 * trùng khít <title> server in ra. Trước đây hàm luôn nối " - BỐP CAMPING" và trang tự đặt
 * `<Head title={product.name}>` → Google (index DOM đã render) thấy title khác server.
 *
 * Trang admin/shipper/auth (không có seo.title) truyền tiêu đề ngắn → nối brand một lần.
 */
export function documentTitle(title: string): string {
    const t = title.trim();
    if (t === '') return SEO_BRAND;
    return hasBrand(t) ? t : `${t} - ${SEO_BRAND}`;
}

/** Văn bản thuần như meta description sẽ thấy: gỡ thẻ HTML, gộp khoảng trắng. */
export function plainText(html: string): string {
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Đếm theo ký tự Unicode (giống mb_strlen), không theo UTF-16 code unit. */
export function charCount(s: string): number {
    return Array.from(s).length;
}
