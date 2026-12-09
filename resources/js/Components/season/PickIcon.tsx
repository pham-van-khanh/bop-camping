import type { PickIcon as PickIconKey } from '@/seasons';

/** Path nét mảnh (viewBox 24) — nguyên văn bộ `IC` trong docs/seasonal-theme/design/index.html. */
const PATHS: Record<PickIconKey, string[]> = {
    tent: ['M3 20 12 4l9 16H3Z', 'M12 4v16M9 20l3-6 3 6'],
    bag: ['M5 9h14M9 3v6'],
    stove: [
        'M4 15h16M6 15v5M18 15v5',
        'M12 12c-2-1.5-2-3.5 0-6 2 2.5 2 4.5 0 6Z',
    ],
    chair: ['M6 4h12l-1 8H7L6 4Z', 'M5 12h14M7 12l-2 8M17 12l2 8M9 16h6'],
    lamp: ['M9 3h6M8 6h8l1 9H7l1-9Z', 'M10 15v3h4v-3M12 9v3', 'M9 21h6'],
    pack: [
        'M7 7a5 5 0 0 1 10 0v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7Z',
        'M10 3h4M7 12h10M10 16h4',
    ],
};

export default function PickIcon({
    name,
    size = 24,
}: {
    name: PickIconKey;
    size?: number;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {name === 'bag' && (
                <rect x="5" y="3" width="14" height="18" rx="6" />
            )}
            {name === 'stove' && (
                <rect x="7" y="12" width="10" height="3" rx="1" />
            )}
            {PATHS[name].map((d) => (
                <path key={d} d={d} />
            ))}
        </svg>
    );
}
