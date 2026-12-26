import type { SeasonTheme } from './types';

/** ❄️ Mùa đông — cozy, ấm áp, quây quần bên lửa trại. Tinh tế, glow ấm. */
export const winter: SeasonTheme = {
    id: 'winter',
    name: 'Mùa đông',
    short: 'Đông',
    en: 'Winter',
    emoji: '❄️',
    tagline: 'Lửa trại · ấm áp',
    preview:
        'radial-gradient(60% 50% at 62% 78%,#ffcf7f 0%,rgba(255,207,127,0) 70%),linear-gradient(175deg,#0f1426 0%,#251f3d 50%,#4a2e45 64%,#e8e1ec 65%,#cfc6d8 100%)',
    months: [11, 12, 1],
    palette: {
        grass: '#9A3A25',
        grassLight: '#F2A65A',
        pine: '#2B1D17',
        moss: '#7A6656',
        ink: '#241812',
        campfire: '#C2621B',
        card: '#FFFBF5',
        cardBorder: '#E9DCCB',
        soft: '#F4EADF',
        soft2: '#F9F3EB',
        muted: '#786759',
        muted2: '#73685E',
        deep: '#7E2F1E',
        line: '#DCC9B4',
        line2: '#CFBAA2',
        body: '#4A392D',
        tint: '#F2DDC9',
        edge: '#E2D0BC',
    },
    surfaces: {
        page: 'linear-gradient(180deg,#e7dbcf 0%,#f1e8de 22%,#f8f2ea 55%,#f2e6d8 100%)',
        pageColor: '#f5ede3',
        footer: 'rgba(43,29,23,.06)',
        ctaBg: 'radial-gradient(120% 140% at 85% 0%,#7e2f1e 0%,#4a2a1e 45%,#2B1D17 100%)',
        ctaText: '#f2dcc6',
        cardHoverShadow:
            '0 0 0 1px rgba(242,166,90,.35),0 24px 46px -18px rgba(194,98,27,.55)',
        selection: '#f6d2a8',
        selectionText: '#241812',
    },
    heading: { weight: 800 },
    // Ảnh: biển mây ban đêm, có bếp lửa.
    hero: { focusX: 90, veil: 1 },
    picks: {
        title: 'Giữ ấm cho những đêm quây quần',
        intro: 'Đêm đông ngoài trời cần túi ngủ dày, đèn ánh vàng và một bếp nhỏ để luôn có nước nóng.',
        items: [
            {
                icon: 'bag',
                label: 'Túi ngủ',
                note: 'Dày, ấm, êm',
                slug: 'tui-ngu',
            },
            {
                icon: 'lamp',
                label: 'Đèn chiếu sáng',
                note: 'Ánh vàng ấm cúng',
                slug: 'den-chieu-sang',
            },
            {
                icon: 'stove',
                label: 'Bếp nấu ăn',
                note: 'Trà nóng, lẩu nhỏ',
                slug: 'bep-nau-an',
            },
            {
                icon: 'tent',
                label: 'Lều cắm trại',
                note: 'Kín gió, 2 lớp',
                slug: 'leu-cam-trai',
            },
        ],
    },
    cta: {
        title: 'Mùa đông ấm hơn khi đi cùng nhau',
        text: 'Chọn đồ hôm nay, nhận đồ ngay cuối tuần. Giao nhận nội thành miễn phí cho đơn từ 300.000đ.',
        button: 'Chọn đồ giữ ấm',
    },
};
