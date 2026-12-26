// Giỏ thuê lưu ở localStorage (chưa có backend). Mỗi thay đổi bắn EVENTS.cartChange
// để Header cập nhật badge và trang Giỏ vẽ lại.
import { itemFromCartLine, trackAddToCart } from './analytics';
import { emit, EVENTS } from './bus';
import { dayCount } from './format';
import { netFromGross, type DurationTier } from './pricing';
import { isHalfDaySession, type Session } from './session';

export type CartLocation = { slug: string; name: string };

export type CartLine = {
    id: number; // product id, hoặc combo id khi kind = 'combo'
    name: string;
    // Ảnh thu nhỏ — do endpoint làm tươi đổ vào, KHÔNG bắt buộc (giỏ cũ chưa có thì hiện
    // ô gradient như trước cho tới lần làm tươi kế tiếp).
    image?: string | null;
    cat: string; // slug danh mục (legacy) — combo dùng 'combo'
    grad: string;
    price: number; // giá/ngày (combo = combo_price)
    deposit: number; // cọc 1 lần / bộ (combo = cọc combo)
    qty: number;
    start: string; // ISO
    end: string; // ISO
    // Vị trí phục vụ (đang mở) của sản phẩm — để giữ giỏ trong cùng 1 vị trí.
    locations?: CartLocation[];
    // Cửa hàng khách CHỌN cho dòng này (per-store stock). null = chưa chọn → checkout tự gán.
    location_id?: number | null;
    // Slug của chính cửa hàng đó — để so vị trí (locations chỉ có slug/name).
    location_slug?: string | null;
    // Dòng combo (PRD combo): id trỏ vào combos, kèm danh sách món để mở rộng xem.
    kind?: 'product' | 'combo';
    comboItems?: { name: string; qty: number }[];
    // Ưu đãi trả sớm trong ngày % của sản phẩm (adr_pricing_models) — 0/undefined = không có.
    early_return_pct?: number;
    // Buổi khách chọn khi thuê ĐÚNG 1 NGÀY (spec 2026-07-26): morning/afternoon = nửa ngày
    // (áp early_return_pct), full = cả ngày. null = thuê nhiều ngày. Server suy giờ + is_half_day.
    session?: Session | null;
};

/** Cửa hàng đã chọn trong giỏ (per-store): id đầu tiên khác null, hoặc null nếu chưa dòng nào chọn. */
export function cartChosenStoreId(lines = getCart()): number | null {
    return lines.find((l) => l.location_id != null)?.location_id ?? null;
}

/** Dòng giỏ là combo (dòng cũ không có kind = product). */
export const isComboLine = (l: CartLine) => l.kind === 'combo';

const KEY = 'bop_cart_v1';

/**
 * Dòng giỏ có dùng được không (bopcamping-gccu).
 *
 * Chỉ kiểm những trường mà thiếu là VỠ CODE — id/qty/price/deposit/start/end/name. Cố ý
 * KHÔNG đòi `cat`/`grad`: chúng chỉ để hiển thị, thiếu thì React vẽ ra rỗng chứ không nổ,
 * mà đòi thêm là có nguy cơ vứt oan giỏ thật của khách.
 */
function isCartLine(v: unknown): v is CartLine {
    if (typeof v !== 'object' || v === null) return false;
    const l = v as Record<string, unknown>;

    return (
        typeof l.id === 'number' &&
        typeof l.name === 'string' &&
        typeof l.start === 'string' &&
        typeof l.end === 'string' &&
        [l.qty, l.price, l.deposit].every(
            (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0,
        )
    );
}

/**
 * Đọc giỏ từ localStorage.
 *
 * try/catch KHÔNG đủ: nó chỉ bắt lỗi parse. JSON hợp lệ nhưng sai hình dạng (vd
 * `{"items":[...]}`) lọt qua, rồi cartCount() gọi `lines.reduce` và ném TypeError NGAY
 * TRONG SiteLayout — layout dùng chung mọi trang — nên React tháo cả cây và khách thấy
 * TRANG TRẮNG ở mọi trang. Vì vậy phải kiểm cả kiểu dữ liệu, không chỉ kiểm parse được.
 *
 * Dòng hỏng bị loại từng dòng chứ không vứt cả giỏ, để khách giữ được hàng đã chọn.
 */
export function getCart(): CartLine[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(KEY);
        if (!raw) return [];

        const parsed: unknown = JSON.parse(raw);

        return Array.isArray(parsed) ? parsed.filter(isCartLine) : [];
    } catch {
        return [];
    }
}

function save(lines: CartLine[]) {
    window.localStorage.setItem(KEY, JSON.stringify(lines));
    emit(EVENTS.cartChange, lines.length);
}

/**
 * Khoảng ngày "đang dùng" của giỏ (bopcamping-wtuv T5) — prefill lịch cho sản phẩm mở sau.
 * Mọi dòng cùng khoảng → khoảng đó; giỏ đã lẫn nhiều khoảng → khoảng của DÒNG THÊM GẦN NHẤT
 * (khách đã cố ý tách); giỏ trống → null.
 */
export function cartSuggestedRange(
    lines = getCart(),
): { start: string; end: string } | null {
    if (lines.length === 0) return null;
    const last = lines[lines.length - 1];
    return { start: last.start, end: last.end };
}

/** Gộp khi cùng sản phẩm/combo + cùng khoảng ngày (id product và combo là 2 không gian riêng) */
export function addLine(line: CartLine) {
    const lines = getCart();
    const i = lines.findIndex(
        (l) =>
            l.id === line.id &&
            (l.kind ?? 'product') === (line.kind ?? 'product') &&
            l.start === line.start &&
            l.end === line.end,
    );
    if (i >= 0) {
        lines[i].qty += line.qty;
        // Lần trước chưa chọn kho, lần này có chọn → dòng gộp phải theo kho mới chọn.
        if (line.location_id != null) {
            lines[i].location_id = line.location_id;
            lines[i].location_slug = line.location_slug;
        }
    } else lines.push(line);
    save(lines);
    // Mọi đường thêm vào giỏ (trang SP, combo, gợi ý trong giỏ) đều đi qua đây → đo 1 chỗ.
    trackAddToCart(itemFromCartLine(line));
}

export function setQty(index: number, qty: number) {
    const lines = getCart();
    if (!lines[index]) return;
    lines[index].qty = Math.max(1, qty);
    save(lines);
}

export function removeLine(index: number) {
    const lines = getCart();
    lines.splice(index, 1);
    save(lines);
}

export function clearCart() {
    save([]);
}

/** Ghi đè toàn bộ giỏ (dùng khi làm tươi từ server). */
export function setCart(lines: CartLine[]) {
    save(lines);
}

export const lineDays = (l: CartLine) => dayCount(l.start, l.end);

/** Dòng đủ điều kiện "trả sớm trong ngày": thuê đúng 1 ngày + sản phẩm có ưu đãi. */
export const halfDayEligible = (l: CartLine) =>
    lineDays(l) === 1 && (l.early_return_pct ?? 0) > 0;

// Rent NET sau giảm giá thuê dài ngày (bopcamping-e36e) — mirror server RentalPricingService.
// tiers rỗng (mặc định) → net = gross (giữ hành vi cũ khi caller chưa truyền bậc).
// Buổi sáng/chiều (spec 2026-07-26): đơn cùng ngày → áp ưu đãi trả sớm thay bậc dài ngày
// (bậc dài ngày = 0 khi 1 ngày). Mirror server priceLine().
export const lineRent = (l: CartLine, tiers: DurationTier[] = []) => {
    const days = lineDays(l);
    const gross = l.price * l.qty * days;
    if (isHalfDaySession(l.session) && halfDayEligible(l)) {
        return Math.round(gross * (1 - (l.early_return_pct as number) / 100));
    }
    return netFromGross(gross, days, tiers);
};
export const lineDeposit = (l: CartLine) => l.deposit * l.qty;

export function cartCount(lines = getCart()) {
    // Cộng phòng thủ: badge hiện "NaN" cũng là lỗi khách thấy được.
    return lines.reduce((s, l) => (Number.isFinite(l.qty) ? s + l.qty : s), 0);
}

/**
 * Vị trí thật sự của dòng: khách đã chọn kho thì CHỈ còn kho đó. Trả [] khi kho đã chọn không
 * còn phục vụ món này (admin đổi) — cùng nghĩa "không bán được ở đâu". undefined = dòng cũ.
 */
export function lineLocations(l: CartLine): CartLocation[] | undefined {
    return l.location_slug
        ? l.locations?.filter((x) => x.slug === l.location_slug)
        : l.locations;
}

/**
 * Vị trí chung của giỏ = giao vị trí của TẤT CẢ dòng có ràng buộc vị trí.
 * Dòng không có locations (giỏ cũ) coi như "không ràng buộc" → bỏ qua khi giao.
 * Trả [] nghĩa là giỏ chưa có ràng buộc (trống hoặc toàn dòng cũ).
 */
export function cartCommonLocations(lines = getCart()): CartLocation[] {
    const constrained = lines
        .map(lineLocations)
        .filter((x): x is CartLocation[] => !!x && x.length > 0);
    if (constrained.length === 0) return [];

    let common = constrained[0];
    for (const locations of constrained.slice(1)) {
        const slugs = new Set(locations.map((x) => x.slug));
        common = common.filter((c) => slugs.has(c.slug));
    }
    return common;
}

/**
 * Kiểm tra thêm sản phẩm (với vị trí của nó) có hợp giỏ không.
 * Xung đột khi: giỏ đã ràng buộc 1 vị trí VÀ sản phẩm mới có ràng buộc VÀ hai bên không giao nhau.
 * Giỏ "không ràng buộc" (trống / toàn dòng cũ) → luôn hợp.
 * Sản phẩm mới KHÔNG có locations (rỗng hoặc undefined) → món đó không bán được ở kho nào,
 * PHẢI báo xung đột (bopcamping-6qsm) — trước đây coi là "không ràng buộc" nên lọt qua chốt
 * thêm giỏ rồi bị checkout từ chối, khách kẹt ở bước cuối.
 */
export function locationConflict(
    newLocations: CartLocation[] | undefined,
    lines = getCart(),
): { conflict: boolean; cartLocations: CartLocation[] } {
    const common = cartCommonLocations(lines);
    if (common.length === 0) return { conflict: false, cartLocations: [] };
    if (!newLocations || newLocations.length === 0)
        return { conflict: true, cartLocations: common };

    const slugs = new Set(newLocations.map((x) => x.slug));
    const conflict = !common.some((c) => slugs.has(c.slug));
    return { conflict, cartLocations: common };
}

/**
 * Giỏ có mâu thuẫn vị trí không: hoặc có dòng `locations` rỗng ([] — món không bán được ở
 * kho nào, bopcamping-6qsm), hoặc ≥2 dòng ràng buộc nhưng không có vị trí chung.
 */
export function cartHasLocationConflict(lines = getCart()): boolean {
    const locations = lines.map(lineLocations);
    if (locations.some((x) => x && x.length === 0)) return true;
    if (locations.filter((x) => x && x.length > 0).length < 2) return false;

    return cartCommonLocations(lines).length === 0;
}

export function cartTotals(lines = getCart(), tiers: DurationTier[] = []) {
    const rent = lines.reduce((s, l) => s + lineRent(l, tiers), 0);
    const deposit = lines.reduce((s, l) => s + lineDeposit(l), 0);
    return { rent, deposit, pay: rent + deposit };
}
