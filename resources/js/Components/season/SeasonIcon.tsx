import type { ThemeId } from '@/seasons';

/**
 * Icon nét mảnh cho từng giao diện (lều cho "Mặc định" · hoa · mặt trời trên sóng · lá ·
 * bông tuyết). Màu = currentColor.
 */
export default function SeasonIcon({
    season,
    size = 20,
    className,
}: {
    season: ThemeId;
    size?: number;
    className?: string;
}) {
    const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        className,
        'aria-hidden': true,
    };

    switch (season) {
        case 'default':
            return (
                <svg {...common}>
                    <path d="M3 20 12 4l9 16H3Z" />
                    <path d="M12 4v16M9 20l3-6 3 6" />
                </svg>
            );
        case 'spring':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="2.2" />
                    <path d="M12 9.8c-1.6-2.4-1.2-5 0-6.3 1.2 1.3 1.6 3.9 0 6.3Z" />
                    <path d="M14.1 11.3c2.6-1.3 5.1-.4 6.1 1.1-1.5.9-4.1 1.1-6.1-1.1Z" />
                    <path d="M13.3 14c1.4 2.5.6 5-.8 6-.9-1.5-1-4.1.8-6Z" />
                    <path d="M10.7 14c-1.8 1.9-1.7 4.5-.8 6 1.4-1 2.2-3.5.8-6Z" />
                    <path d="M9.9 11.3c-2 2.2-4.6 2-6.1 1.1 1-1.5 3.5-2.4 6.1-1.1Z" />
                </svg>
            );
        case 'summer':
            return (
                <svg {...common}>
                    <circle cx="12" cy="9" r="3.4" />
                    <path d="M12 2.5v1.3M5.6 9H4.3M19.7 9h-1.3M7.5 4.5l.9.9M16.5 4.5l-.9.9" />
                    <path d="M3 16.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 4.5 0" />
                    <path d="M3 20.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 4.5 0" />
                </svg>
            );
        case 'autumn':
            return (
                <svg {...common}>
                    <path d="M12 21v-6" />
                    <path d="M12 15c-4.5 0-7.5-3.2-7.5-6.6L7 9.2l-.4-3.4 2.9 1.4L12 3l2.5 4.2 2.9-1.4-.4 3.4 2.5-.8C19.5 11.8 16.5 15 12 15Z" />
                    <path d="M12 15V9.5" />
                </svg>
            );
        case 'winter':
            return (
                <svg {...common}>
                    <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
                    <path d="m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2" />
                    <path d="m4.4 10.6 3.1-.4L6.3 7.3M19.6 13.4l-3.1.4 1.2 2.9" />
                    <path d="m6.3 16.7 1.2-2.9-3.1-.4M17.7 7.3l-1.2 2.9 3.1.4" />
                </svg>
            );
    }
}
