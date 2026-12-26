import type { SeasonTheme } from './types';

/** 🍂 Mùa thu — rừng núi, trekking, khám phá. Earthy, trầm ấm, mạnh mẽ. */
export const autumn: SeasonTheme = {
    id: 'autumn',
    name: 'Mùa thu',
    short: 'Thu',
    en: 'Autumn',
    emoji: '🍂',
    tagline: 'Rừng núi · trekking',
    preview:
        'linear-gradient(170deg,#d9733a 0%,#f2a85f 40%,#a35b33 41%,#6f3a1f 70%,#3d2413 100%)',
    months: [8, 9, 10],
    palette: {
        grass: '#A84A17',
        grassLight: '#E59A4B',
        pine: '#3A2817',
        moss: '#6E6347',
        ink: '#2A1D10',
        campfire: '#5E7A2E',
        card: '#FFFAF2',
        cardBorder: '#EADBC4',
        soft: '#F5EAD9',
        soft2: '#FAF3E7',
        muted: '#796752',
        muted2: '#756856',
        deep: '#7A3A14',
        line: '#DFCBAD',
        line2: '#D4BD99',
        body: '#4A3A28',
        tint: '#F3DCBC',
        edge: '#E4CDAA',
    },
    surfaces: {
        page: 'linear-gradient(180deg,#f4d2a6 0%,#f6e2c6 20%,#f7eedf 52%,#f1e7d5 100%)',
        pageColor: '#f4ead9',
        footer: 'rgba(236,220,193,.7)',
        ctaBg: 'linear-gradient(120deg,#3A2817,#6b3a19 55%,#A84A17)',
        ctaText: '#f5dcbc',
        cardHoverShadow: '0 22px 40px -20px rgba(122,58,20,.5)',
        selection: '#f3d39a',
        selectionText: '#2a1d10',
    },
    heading: { weight: 800 },
    // Ảnh: hồ trong rừng thông lúc hoàng hôn, có bếp lửa.
    hero: { focusX: 90, veil: 1 },
    picks: {
        title: 'Đồ trekking cho cung đường rừng núi',
        intro: 'Đêm trên núi se lạnh, ngày đi bộ dài: balo tốt, túi ngủ đủ ấm và đèn đội đầu là ba món không thể thiếu.',
        items: [
            {
                icon: 'pack',
                label: 'Balo & túi',
                note: 'Trợ lực cho đường dài',
                slug: 'ba-lo-tui',
            },
            {
                icon: 'bag',
                label: 'Túi ngủ',
                note: 'Ấm khi sương xuống',
                slug: 'tui-ngu',
            },
            {
                icon: 'tent',
                label: 'Lều cắm trại',
                note: 'Chịu gió trên đỉnh',
                slug: 'leu-cam-trai',
            },
            {
                icon: 'lamp',
                label: 'Đèn chiếu sáng',
                note: 'Đèn pin, đèn đội đầu',
                slug: 'den-chieu-sang',
            },
        ],
    },
    cta: {
        title: 'Cung đường mùa thu đang chờ bạn',
        text: 'Chọn đồ hôm nay, nhận đồ ngay cuối tuần. Giao nhận nội thành miễn phí cho đơn từ 300.000đ.',
        button: 'Chuẩn bị đồ trekking',
    },
};
