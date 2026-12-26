import type { SeasonTheme } from './types';

/** 🌸 Mùa xuân — đồng cỏ, hoa dại, nắng dịu. Nhẹ, thoáng, nhiều khoảng trắng. */
export const spring: SeasonTheme = {
    id: 'spring',
    name: 'Mùa xuân',
    short: 'Xuân',
    en: 'Spring',
    emoji: '🌸',
    tagline: 'Đồng cỏ · hoa dại',
    preview:
        'linear-gradient(170deg,#bfe6f7 0%,#e6f6ef 52%,#a7d590 53%,#6db257 100%)',
    months: [2, 3, 4],
    palette: {
        grass: '#3E7F3A',
        grassLight: '#8CC56B',
        pine: '#24452B',
        moss: '#5B7560',
        ink: '#1C2B1F',
        campfire: '#C2507A',
        card: '#FFFEFA',
        cardBorder: '#E3EDDA',
        soft: '#EDF6E6',
        soft2: '#F4F9EF',
        muted: '#667262',
        muted2: '#687164',
        deep: '#2E6A31',
        line: '#CFE1C5',
        line2: '#C0D6B4',
        body: '#3B4D3E',
        tint: '#DCEFCF',
        edge: '#D6EACB',
    },
    surfaces: {
        page: 'linear-gradient(180deg,#e4f5ea 0%,#eff8ec 22%,#f8f9f1 52%,#fdf4f3 82%,#fcefef 100%)',
        pageColor: '#f6f8f0',
        footer: 'rgba(233,245,228,.7)',
        ctaBg: 'linear-gradient(120deg,#24452B,#2E6A31 55%,#3E7F3A)',
        ctaText: '#d9efcf',
        cardHoverShadow: '0 22px 40px -22px rgba(62,127,58,.45)',
        selection: '#f8d3df',
        selectionText: '#4a1d2c',
    },
    heading: { weight: 800 },
    // Ảnh: thung lũng hoa đào sớm mai.
    hero: { focusX: 90, veil: 1.08 },
    picks: {
        title: 'Picnic nhẹ nhàng giữa đồng cỏ',
        intro: 'Thời tiết dễ chịu nhất năm: chỉ cần lều thoáng, bàn ghế gấp gọn và một bếp nhỏ pha trà.',
        items: [
            {
                icon: 'tent',
                label: 'Lều cắm trại',
                note: 'Lều thoáng 2–4 người',
                slug: 'leu-cam-trai',
            },
            {
                icon: 'chair',
                label: 'Bàn ghế dã ngoại',
                note: 'Gấp gọn, mang đi picnic',
                slug: 'ban-ghe-da-ngoai',
            },
            {
                icon: 'stove',
                label: 'Bếp nấu ăn',
                note: 'Pha trà, nấu mì sáng',
                slug: 'bep-nau-an',
            },
            {
                icon: 'pack',
                label: 'Balo & túi',
                note: 'Đi nhẹ, đủ đồ',
                slug: 'ba-lo-tui',
            },
        ],
    },
    cta: {
        title: 'Xuân này, đi trại cuối tuần nhé?',
        text: 'Chọn đồ hôm nay, nhận đồ cuối tuần. Giao nhận nội thành miễn phí cho đơn từ 300.000đ.',
        button: 'Bắt đầu chọn đồ',
    },
};
