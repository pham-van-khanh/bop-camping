import { RefObject, useEffect } from 'react';

/** Đóng bảng nổi khi bấm ra ngoài `ref` hoặc nhấn Esc (chỉ lắng nghe lúc đang mở). */
export function useDismiss(
    open: boolean,
    ref: RefObject<HTMLElement>,
    close: () => void,
) {
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!ref.current?.contains(e.target as Node)) close();
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
        document.addEventListener('pointerdown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            window.removeEventListener('keydown', onKey);
        };
        // `close` là hàm tạo mới mỗi lần render, chỉ gọi setState nên bản cũ vẫn đúng.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, ref]);
}
