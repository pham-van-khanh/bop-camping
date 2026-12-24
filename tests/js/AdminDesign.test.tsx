import AdminDesign, { type DesignSettings } from '@/Pages/Admin/Design';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Admin "Thiết kế" (bopcamping-md6g) — phần FE tự lo: ô giao diện cuối cùng bị khoá,
 * tắt giao diện đang cố định thì form tự chuyển sang giao diện còn bật (không gửi lên
 * thứ server sẽ từ chối), câu xem trước hiện bằng đúng font đang chọn, nút xem trước mở
 * đúng URL. Validate thật ở server — AdminDesignTest.php.
 */

const state = vi.hoisted(() => ({
    put: vi.fn(),
    settings: null as unknown as DesignSettings,
}));

vi.mock('@inertiajs/react', async () => {
    const React = await import('react');
    return {
        Head: () => null,
        usePage: () => ({
            props: {
                flash: {},
                settings: state.settings,
                previewFontHref: 'https://fonts.test/all',
                fontOptions: {
                    spring: [font('nunito', 'Nunito'), font('base', 'Gốc')],
                    summer: [font('baloo', 'Baloo 2'), font('base', 'Gốc')],
                    autumn: [
                        font('bitter', 'Bitter'),
                        font('rslab', 'Roboto Slab'),
                        font('base', 'Gốc'),
                    ],
                    winter: [font('lora', 'Lora'), font('base', 'Gốc')],
                },
            },
        }),
        useForm: (initial: Record<string, unknown>) => {
            const [data, set] = React.useState(initial);
            return {
                data,
                setData: (k: unknown, v?: unknown) =>
                    typeof k === 'function'
                        ? set(k as (d: typeof data) => typeof data)
                        : set((d) => ({ ...d, [k as string]: v })),
                errors: {},
                processing: false,
                isDirty: false,
                setDefaults: () => undefined,
                put: (
                    url: string,
                    opts?: {
                        onSuccess?: (page: {
                            props: { flash: { success: string } };
                        }) => void;
                    },
                ) => {
                    state.put(url, data);
                    opts?.onSuccess?.({
                        props: { flash: { success: 'Đã lưu giao diện.' } },
                    });
                },
            };
        },
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.stubGlobal('route', (name: string) => `/${name}`);

function font(key: string, label: string) {
    return {
        key,
        label,
        display: `"${label}", sans-serif`,
        accent: `"${label}", serif`,
        accent_style: 'italic' as const,
        accent_weight: 700,
        href: null,
    };
}

const base = (): DesignSettings => ({
    enabled: true,
    enabled_themes: ['default', 'spring', 'summer', 'autumn', 'winter'],
    mode: 'fixed',
    fixed_theme: 'winter',
    allow_guest_switch: true,
    show_floating_switcher: false,
    banner_text: 'keep',
    banner_accent_text: 'đi bất cứ đâu.',
    font_mode: 'season',
    fonts: {
        spring: 'nunito',
        summer: 'baloo',
        autumn: 'bitter',
        winter: 'lora',
    },
    motion: { enabled: true, mobile: true },
    show_picks: true,
});

const box = (name: string) =>
    screen.getByRole('checkbox', { name: new RegExp(name) });

describe('Admin Thiết kế', () => {
    beforeEach(() => {
        state.put.mockReset();
        state.settings = base();
    });

    it('ô giao diện cuối cùng còn bật thì bị khoá', () => {
        state.settings = { ...base(), enabled_themes: ['spring', 'autumn'] };
        state.settings.fixed_theme = 'spring';
        render(<AdminDesign />);

        expect(box('Mùa xuân')).toBeEnabled();
        fireEvent.click(box('Mùa xuân'));
        expect(box('Mùa xuân')).not.toBeChecked();
        expect(box('Mùa thu')).toBeChecked();
        expect(box('Mùa thu')).toBeDisabled();
    });

    it('tắt giao diện đang cố định → chuyển sang giao diện được bật đầu tiên', () => {
        render(<AdminDesign />);
        fireEvent.click(box('Mùa đông'));

        const fixed = screen.getByRole('combobox', {
            name: 'Giao diện cố định',
        });
        expect(fixed).toHaveValue('default');
        expect(
            Array.from((fixed as HTMLSelectElement).options).map(
                (o) => o.value,
            ),
        ).toEqual(['default', 'spring', 'summer', 'autumn']);

        fireEvent.submit(screen.getByRole('button', { name: 'Lưu' }));
        expect(state.put).toHaveBeenCalledWith(
            '/admin.design.update',
            expect.objectContaining({
                fixed_theme: 'default',
                enabled_themes: ['default', 'spring', 'summer', 'autumn'],
            }),
        );
    });

    it('cấu hình cũ cố định vào giao diện đang tắt → form lấy giao diện đang bật đầu tiên', () => {
        state.settings = {
            ...base(),
            mode: 'auto',
            enabled_themes: ['spring', 'summer'],
            fixed_theme: 'winter',
        };
        render(<AdminDesign />);
        expect(
            screen.getByRole('combobox', { name: 'Giao diện cố định' }),
        ).toHaveValue('spring');
        fireEvent.submit(screen.getByRole('button', { name: 'Lưu' }));
        expect(state.put).toHaveBeenCalledWith(
            '/admin.design.update',
            expect.objectContaining({ fixed_theme: 'spring' }),
        );
    });

    it('câu xem trước hiện bằng font đang chọn và đổi theo select', () => {
        render(<AdminDesign />);
        const preview = screen.getByTestId('font-preview-autumn');
        expect(preview).toHaveTextContent('Mang cả khu trại đi bất cứ đâu.');
        expect(preview.style.fontFamily).toContain('Bitter');

        fireEvent.change(
            screen.getByRole('combobox', { name: 'Font mùa Thu' }),
            { target: { value: 'rslab' } },
        );
        expect(
            screen.getByTestId('font-preview-autumn').style.fontFamily,
        ).toContain('Roboto Slab');
    });

    it('nút nổi bị khoá khi không cho khách đổi', () => {
        render(<AdminDesign />);
        const floating = screen.getByRole('switch', { name: /nút đổi/ });
        expect(floating).toBeEnabled();

        fireEvent.click(
            screen.getByRole('switch', { name: /^Cho khách tự đổi giao diện/ }),
        );
        expect(floating).toBeDisabled();
    });

    it('lưu lần nào cũng báo "Đã lưu" (kể cả lưu lại lần 2)', () => {
        render(<AdminDesign />);
        const save = screen.getByRole('button', { name: 'Lưu' });

        fireEvent.submit(save);
        expect(screen.getByRole('status')).toHaveTextContent(
            'Đã lưu giao diện.',
        );
        fireEvent.submit(save);
        expect(screen.getByRole('status')).toHaveTextContent(
            'Đã lưu giao diện.',
        );
        expect(state.put).toHaveBeenCalledTimes(2);
    });

    it('5 nút xem trước mở trang chủ ở tab mới với ?preview_season', () => {
        render(<AdminDesign />);
        const links = screen
            .getAllByRole('link')
            .filter((a) => a.getAttribute('href')?.includes('preview_season'));
        expect(links.map((a) => a.getAttribute('href'))).toEqual([
            '/?preview_season=default',
            '/?preview_season=spring',
            '/?preview_season=summer',
            '/?preview_season=autumn',
            '/?preview_season=winter',
        ]);
        links.forEach((a) => expect(a).toHaveAttribute('target', '_blank'));
    });
});
