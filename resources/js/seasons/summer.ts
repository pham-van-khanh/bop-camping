import type { SeasonTheme } from './types';

/** 🌊 Mùa hè — biển, nắng vàng, tự do. Tươi sáng, năng động, tương phản cao. */
export const summer: SeasonTheme = {
    id: 'summer',
    name: 'Mùa hè',
    short: 'Hè',
    en: 'Summer',
    emoji: '🌊',
    tagline: 'Biển xanh · nắng vàng',
    preview:
        'linear-gradient(170deg,#2fb3e3 0%,#8fdcf2 46%,#1293b8 47%,#34c1d6 70%,#f6e2b5 71%)',
    months: [5, 6, 7],
    palette: {
        grass: '#0A7AA0',
        grassLight: '#3CC8D8',
        pine: '#0B3B5C',
        moss: '#4A6F80',
        ink: '#0C2231',
        campfire: '#C9620C',
        card: '#FFFFFF',
        cardBorder: '#D5E9EF',
        soft: '#E4F5F8',
        soft2: '#F1FAFB',
        muted: '#7A919B',
        muted2: '#A1B5BD',
        deep: '#075E7C',
        line: '#C2DFE7',
        line2: '#B3D5DE',
        body: '#2E4A57',
        tint: '#CBEFF3',
        edge: '#BFE3EE',
    },
    surfaces: {
        page: 'linear-gradient(180deg,#8fd8ee 0%,#c4ecf6 16%,#e8f8fa 40%,#fbf7ea 74%,#f7edd5 100%)',
        pageColor: '#f4f6ee',
        footer: 'rgba(247,237,213,.75)',
        ctaBg: 'linear-gradient(120deg,#0B3B5C,#0A7AA0 60%,#22a9c4)',
        ctaText: '#d3f3f8',
        cardHoverShadow: '0 22px 40px -20px rgba(10,122,160,.5)',
        selection: '#ffe8a3',
        selectionText: '#0c2231',
    },
    heading: { weight: 800 },
    // Ảnh: bãi biển nắng — nền sáng nên lớp phủ đậm hơn để chữ trắng vẫn rõ.
    hero: { focusX: 91, veil: 1.35 },
    picks: {
        title: 'Cắm trại biển, BBQ và trời sao',
        intro: 'Ưu tiên lều thoáng chống nắng, bếp nướng cho buổi tối và đèn trại để chơi tới khuya.',
        items: [
            {
                icon: 'tent',
                label: 'Lều cắm trại',
                note: 'Thoáng gió, chống nắng',
                slug: 'leu-cam-trai',
            },
            {
                icon: 'stove',
                label: 'Bếp nấu ăn',
                note: 'BBQ bên bờ biển',
                slug: 'bep-nau-an',
            },
            {
                icon: 'lamp',
                label: 'Đèn chiếu sáng',
                note: 'Chơi tới khuya',
                slug: 'den-chieu-sang',
            },
            {
                icon: 'chair',
                label: 'Bàn ghế dã ngoại',
                note: 'Ngồi ngắm hoàng hôn',
                slug: 'ban-ghe-da-ngoai',
            },
        ],
    },
    cta: {
        title: 'Biển đang gọi, xách đồ lên đường!',
        text: 'Chọn đồ hôm nay, nhận đồ ngay cuối tuần. Giao nhận nội thành miễn phí cho đơn từ 300.000đ.',
        button: 'Chọn đồ đi biển',
    },
};
