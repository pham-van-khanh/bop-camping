import DateRangeCalendar from '@/Components/site/DateRangeCalendar';
import {
    HalfDayPicker,
    RentModeToggle,
} from '@/Components/site/RentModeFields';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * bopcamping-ir2y — chọn "Thuê theo ngày" / "Thuê theo buổi" trước khi chọn ngày.
 * Theo buổi: lịch chỉ cần bấm 1 ngày (ngày trả = ngày nhận), rồi bắt buộc chọn sáng/chiều.
 * Luồng đầy đủ trên trang combo ở ComboHalfDay.test.tsx.
 */

const HOURS = { pickup: 8, morningEnd: 12, afternoonStart: 13, close: 20 };

describe('RentModeToggle', () => {
    it('hai lựa chọn kiểu radio, báo lựa chọn mới khi bấm', () => {
        const onChange = vi.fn();
        render(<RentModeToggle mode="day" onChange={onChange} earlyPct={10} />);

        expect(
            screen.getByRole('radio', { name: /Thuê theo ngày/ }),
        ).toHaveAttribute('aria-checked', 'true');
        const buoi = screen.getByRole('radio', { name: /Thuê theo buổi/ });
        expect(buoi).toHaveAttribute('aria-checked', 'false');
        // Có ưu đãi nửa ngày thì nói luôn ở nút, để khách biết vì sao nên chọn.
        expect(buoi).toHaveTextContent('−10%');

        fireEvent.click(buoi);
        expect(onChange).toHaveBeenCalledWith('session');
    });

    it('chưa chọn (null): không lựa chọn nào được bật, có câu hỏi mời chọn', () => {
        render(<RentModeToggle mode={null} onChange={() => {}} earlyPct={0} />);

        expect(
            screen.getByRole('radiogroup', {
                name: 'Bạn muốn thuê theo ngày hay theo buổi?',
            }),
        ).toBeInTheDocument();
        for (const r of screen.getAllByRole('radio')) {
            expect(r).toHaveAttribute('aria-checked', 'false');
        }
    });

    it('không có ưu đãi thì không gắn nhãn %', () => {
        render(<RentModeToggle mode="day" onChange={() => {}} earlyPct={0} />);
        expect(
            screen.getByRole('radio', { name: /Thuê theo buổi/ }),
        ).not.toHaveTextContent('%');
    });
});

describe('HalfDayPicker', () => {
    it('chỉ có sáng/chiều (không có "Cả ngày"), chưa chọn thì nhắc phải chọn', () => {
        const onChange = vi.fn();
        render(
            <HalfDayPicker
                value={null}
                onChange={onChange}
                hours={HOURS}
                earlyPct={0}
            />,
        );

        expect(screen.getAllByRole('button')).toHaveLength(2);
        expect(
            screen.getByText('Bấm chọn buổi sáng hoặc chiều.'),
        ).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: /Buổi chiều/ }));
        expect(onChange).toHaveBeenCalledWith('afternoon');
    });
});

describe('DateRangeCalendar — chế độ 1 ngày', () => {
    beforeEach(() => {
        vi.useFakeTimers({
            now: new Date('2026-12-02T08:00:00'),
            toFake: ['Date'],
        });
    });
    afterEach(() => vi.useRealTimers());

    const dayButton = (n: number) =>
        screen.getAllByRole('button', { name: String(n) })[0];

    it("mode='single': bấm một ngày là chọn xong, ngày trả = ngày nhận", () => {
        const onChange = vi.fn();
        render(
            <DateRangeCalendar
                start={null}
                end={null}
                unavailable={new Set()}
                onChange={onChange}
                mode="single"
            />,
        );

        expect(screen.getByText('Chọn ngày thuê')).toBeInTheDocument();
        // Không có khoảng ngày nên bỏ chú giải "Trong khoảng".
        expect(screen.queryByText('Trong khoảng')).not.toBeInTheDocument();

        fireEvent.click(dayButton(10));
        expect(onChange).toHaveBeenCalledWith('2026-12-10', '2026-12-10');
    });

    it('mặc định vẫn là chọn khoảng: bấm lần đầu mới có ngày nhận', () => {
        const onChange = vi.fn();
        render(
            <DateRangeCalendar
                start={null}
                end={null}
                unavailable={new Set()}
                onChange={onChange}
            />,
        );

        fireEvent.click(dayButton(10));
        expect(onChange).toHaveBeenCalledWith('2026-12-10', null);
    });
});
