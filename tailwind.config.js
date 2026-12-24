import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';
import plugin from 'tailwindcss/plugin';

/** Màu đọc từ CSS variable dạng "R G B" để vẫn dùng được `bg-grass/40`. */
const tok = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.tsx',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['"Be Vietnam Pro"', ...defaultTheme.fontFamily.sans],
                mono: ['"Space Mono"', ...defaultTheme.fontFamily.mono],
                display: 'var(--font-display)',
            },
            // Design tokens — handoff BỐP CAMPING (RULES.md mục 1, 10).
            // Giá trị nằm ở CSS variable (mặc định = màu gốc, khai ở :root trong app.css);
            // seasonal theme ghi đè theo html[data-season] — xem resources/js/seasons/.
            colors: {
                grass: {
                    DEFAULT: tok('grass'),
                    light: tok('grass-light'),
                },
                pine: tok('pine'),
                moss: tok('moss'),
                ink: tok('ink'),
                campfire: tok('campfire'),
                card: tok('card'),
                cardBorder: tok('card-border'),
                soft: tok('soft'),
                soft2: tok('soft2'),
                muted: tok('muted'),
                muted2: tok('muted2'),
                deep: tok('deep'),
                line: tok('line'),
                line2: tok('line2'),
                body: tok('body'),
                tint: tok('tint'),
                edge: tok('edge'),
                skyTop: '#a9d8f0',
                skyMid: '#dceff3',
            },
            // Khung nội dung: rộng 1400px như cũ, riêng trang chủ 4 mùa 1200px (outdoor.css).
            maxWidth: { wrap: 'var(--wrap)' },
            spacing: { gutter: 'var(--gutter)' },
            borderRadius: {
                card: '16px',
                control: '12px',
                pill: '999px',
            },
            boxShadow: {
                cardhover: 'var(--shadow-card-hover)',
                btn: '0 12px 24px -10px rgba(85,122,43,.6)',
                hero: '0 30px 60px -24px rgba(44,61,34,.5)',
                toast: '0 16px 40px -12px rgba(44,61,34,.6)',
            },
        },
    },

    plugins: [
        forms,
        // `outdoor:` — chỉ áp ở trang chủ của 4 mùa (docs/home-v2/README.md), dùng như `dark:`.
        plugin(({ addVariant }) =>
            addVariant('outdoor', 'html[data-look="outdoor"] &'),
        ),
    ],
};
