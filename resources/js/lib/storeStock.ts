export type StoreStock = { id: number; name: string; quantity: number };

/**
 * Tồn tĩnh (chưa xét ngày) để hiện ở nhãn "Còn N bộ" của trang chi tiết.
 *
 * Một đơn chỉ lấy đồ từ MỘT kho nên không cộng các kho lại: đã chọn cơ sở thì lấy đúng cơ sở
 * đó, chưa chọn thì lấy kho nhiều nhất và nói tên khi các kho lệch nhau. Cùng quy tắc với
 * CatalogCardPresenter::staticStock() ở server. `fallback` cho sản phẩm chưa gắn kho nào.
 */
export function staticStock(
    stores: StoreStock[],
    storeId: number | null,
    fallback: number,
): { quantity: number; at: string | null } {
    const chosen = stores.find((s) => s.id === storeId);
    if (chosen) return { quantity: chosen.quantity, at: chosen.name };
    if (stores.length === 0) return { quantity: fallback, at: null };

    const best = stores.reduce((a, b) => (b.quantity > a.quantity ? b : a));
    const uneven = stores.some((s) => s.quantity !== best.quantity);

    return { quantity: best.quantity, at: uneven ? best.name : null };
}
