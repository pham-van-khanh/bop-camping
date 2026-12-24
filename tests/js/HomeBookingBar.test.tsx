import HomeBookingBar from '@/Components/site/HomeBookingBar';
import { ddmmyyyy } from '@/lib/format';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Thanh đặt lịch trên ảnh đầu trang chủ 4 mùa (Home V2). Chốt: lựa chọn khu vực + ngày phải
 * theo khách sang /thiet-bi đúng như bộ lọc ở đó hiểu (?start=&end=&vi-tri=), và chưa chọn
 * ngày mà bấm nút thì được hỏi ngày chứ không bị đẩy sang danh sách thiếu ngày.
 */

const getMock = vi.hoisted(() => vi.fn());
vi.mock('@inertiajs/react', () => ({ router: { get: getMock } }));

const locations = [
    { name: 'Vinh', slug: 'vinh' },
    { name: 'Hà Nội', slug: 'ha-noi' },
];

/** Chọn mùng 5 → mùng 10 THÁNG SAU (luôn là tương lai) rồi bấm nút xác nhận của lịch. */
async function pickRange(
    user: ReturnType<typeof userEvent.setup>,
    confirm: string,
) {
    const dialog = within(
        screen.getByRole('dialog', { name: 'Chọn ngày thuê' }),
    );
    await user.click(dialog.getAllByRole('button', { name: '5' })[1]);
    await user.click(dialog.getAllByRole('button', { name: '10' })[1]);
    await user.click(dialog.getByRole('button', { name: confirm }));
}

const submit = () => screen.getByRole('button', { name: 'Xem đồ còn trống' });

describe('HomeBookingBar', () => {
    beforeEach(() => getMock.mockClear());

    it('chọn khu vực + ngày rồi bấm nút → sang /thiet-bi mang theo đủ lựa chọn', async () => {
        const user = userEvent.setup();
        render(<HomeBookingBar locations={locations} />);

        await user.selectOptions(
            screen.getByRole('combobox', { name: 'Khu vực nhận' }),
            'Hà Nội',
        );
        const receive = screen.getByRole('button', { name: /Ngày nhận/ });
        expect(receive).toHaveTextContent('Chọn ngày');
        await user.click(receive);
        await pickRange(user, 'Xác nhận');

        // Mới điền vào thanh, chưa chuyển trang; bàn phím quay lại đúng ô vừa bấm.
        expect(getMock).not.toHaveBeenCalled();
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(receive).toHaveFocus();

        await user.click(submit());
        expect(getMock).toHaveBeenCalledOnce();
        const [path, query] = getMock.mock.calls[0];
        expect(path).toBe('/thiet-bi');
        expect(query['vi-tri']).toBe('ha-noi');
        expect(receive).toHaveTextContent(ddmmyyyy(query.start));
        expect(
            screen.getByRole('button', { name: /Ngày trả/ }),
        ).toHaveTextContent(ddmmyyyy(query.end));
        expect(query.start.slice(-2)).toBe('05');
        expect(query.end.slice(-2)).toBe('10');
    });

    it('chưa chọn ngày mà bấm nút → mở lịch, chọn xong đi thẳng sang danh sách', async () => {
        const user = userEvent.setup();
        render(<HomeBookingBar locations={locations} />);

        await user.click(submit());
        expect(getMock).not.toHaveBeenCalled();
        await pickRange(user, 'Xem đồ còn trống');

        expect(getMock).toHaveBeenCalledOnce();
        const [path, query] = getMock.mock.calls[0];
        expect(path).toBe('/thiet-bi');
        expect(Object.keys(query).sort()).toEqual(['end', 'start']); // tất cả khu vực
    });

    it('mở lại lịch thì còn nguyên khoảng đã chọn; đóng lịch không làm mất', async () => {
        const user = userEvent.setup();
        render(<HomeBookingBar locations={locations} />);
        const giveBack = screen.getByRole('button', { name: /Ngày trả/ });
        await user.click(giveBack);
        await pickRange(user, 'Xác nhận');
        const chosen = giveBack.textContent;

        await user.click(giveBack);
        expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeEnabled();
        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(giveBack.textContent).toBe(chosen);
    });

    it('JS chưa tải xong mà khách đã bấm nút → trình duyệt tự sang /thiet-bi kèm khu vực', () => {
        render(<HomeBookingBar locations={locations} />);
        const form = screen.getByRole('search', { name: 'Tìm đồ còn trống' });
        expect(form).toHaveAttribute('action', '/thiet-bi');
        expect(
            screen.getByRole('combobox', { name: 'Khu vực nhận' }),
        ).toHaveAttribute('name', 'vi-tri');
    });

    it('khu vực chỉ gồm các cơ sở được truyền vào, mặc định là tất cả', () => {
        render(<HomeBookingBar locations={locations} />);
        const area = screen.getByRole<HTMLSelectElement>('combobox', {
            name: 'Khu vực nhận',
        });
        expect(area).toHaveValue('');
        expect(Array.from(area.options).map((o) => o.text)).toEqual([
            'Tất cả khu vực',
            'Vinh',
            'Hà Nội',
        ]);
    });
});
