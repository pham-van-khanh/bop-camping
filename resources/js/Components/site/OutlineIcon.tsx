/** Bộ icon nét mảnh của thiết kế Home V2 (docs/home-v2). Màu = currentColor. */
const PATHS = {
    menu: 'M4 6.5h16M4 12h16M4 17.5h16',
    close: 'm6 6 12 12M18 6 6 18',
    user: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.6-3.7 3.7-5.5 7.5-5.5s6.9 1.8 7.5 5.5',
    bag: 'M5.2 8h13.6l1 12.5H4.2L5.2 8ZM8.5 8V6.8a3.5 3.5 0 0 1 7 0V8',
    pin: 'M12 21.5s7-6.2 7-11.6a7 7 0 1 0-14 0c0 5.4 7 11.6 7 11.6ZM12 12.6a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z',
    calendar: 'M4 5.5h16v15H4zM4 10h16M8 3v4M16 3v4',
    search: 'M10.8 18.1a7.3 7.3 0 1 0 0-14.6 7.3 7.3 0 0 0 0 14.6ZM16.2 16.2l5 5',
    chevron: 'm6.5 9.5 5.5 5.5 5.5-5.5',
    arrow: 'M4 12h16M14 6l6 6-6 6',
    pause: 'M9 5.5v13M15 5.5v13',
    play: 'M8 5.5v13l10.5-6.5L8 5.5Z',
} as const;

export type OutlineIconName = keyof typeof PATHS;

export default function OutlineIcon({
    name,
    size = 22,
    className = '',
}: {
    name: OutlineIconName;
    size?: number;
    className?: string;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`flex-none ${className}`}
        >
            <path d={PATHS[name]} />
        </svg>
    );
}
