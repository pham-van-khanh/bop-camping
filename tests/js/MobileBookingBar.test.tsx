import MobileBookingBar from '@/Components/site/MobileBookingBar';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * bopcamping-kks0 — thanh đặt thuê dính đáy (điện thoại). jsdom không áp CSS (`lg:hidden`)
 * và không có IntersectionObserver thật, nên giả IO để kiểm luật "khối đặt thuê thật
 * đang hiện thì thanh ẩn". Bố cục thật đã đo trên Chrome ở 390px.
 */

let ioCallback: ((entries: { isIntersecting: boolean }[]) => void) | null =
    null;

beforeEach(() => {
    ioCallback = null;
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
                ioCallback = cb;
            }
            observe() {}
            disconnect() {}
        },
    );
    // jsdom luôn trả offsetHeight = 0 — giả như thanh đang hiện thật (điện thoại).
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(68);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty('--float-offset');
});

function Harness({ onAction = () => {} }: { onAction?: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    return (
        <>
            <div ref={ref}>khối đặt thuê</div>
            <MobileBookingBar
                watchRef={ref}
                price="120.000đ"
                note="Cọc 300.000đ (hoàn lại)"
                actionLabel="Chọn ngày thuê"
                onAction={onAction}
            />
        </>
    );
}

describe('MobileBookingBar', () => {
    it('hiện giá + nút; bấm nút gọi hành động', () => {
        const onAction = vi.fn();
        render(<Harness onAction={onAction} />);

        const bar = screen.getByRole('region', { name: 'Đặt thuê nhanh' });
        expect(bar).toHaveTextContent('120.000đ');
        expect(bar).toHaveTextContent('Cọc 300.000đ (hoàn lại)');
        fireEvent.click(screen.getByRole('button', { name: 'Chọn ngày thuê' }));
        expect(onAction).toHaveBeenCalledOnce();
    });

    it('đẩy nút Zalo/Góp ý lên bằng --float-offset khi đang hiện', () => {
        render(<Harness />);
        expect(
            document.documentElement.style.getPropertyValue('--float-offset'),
        ).toBe('68px');
    });

    it('khối đặt thuê thật trên màn hình → thanh ẩn, trả nút nổi về chỗ cũ', () => {
        const { container } = render(<Harness />);
        const bar = container.querySelector('[aria-label="Đặt thuê nhanh"]');

        act(() => ioCallback?.([{ isIntersecting: true }]));
        expect(bar).toHaveAttribute('aria-hidden', 'true');
        expect(bar).toHaveClass('translate-y-full', 'pointer-events-none');
        expect(
            document.documentElement.style.getPropertyValue('--float-offset'),
        ).toBe('');

        act(() => ioCallback?.([{ isIntersecting: false }]));
        expect(bar).toHaveAttribute('aria-hidden', 'false');
        expect(
            document.documentElement.style.getPropertyValue('--float-offset'),
        ).toBe('68px');
    });
});
