import { themeMeta, type ThemeId } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { MouseEvent } from 'react';

/**
 * Dải chọn giao diện ở đáy banner trang chủ — bố cục `.tabs` của bản demo
 * (docs/seasonal-theme/design/index.html): mỗi ô là chấm cảnh tròn + tên + dòng mô tả,
 * ô đang chọn nền thẻ trắng. Màn ≤600px chỉ còn chấm tròn.
 *
 * Chỉ liệt kê giao diện admin đang bật; không render gì khi admin không cho khách đổi.
 * Dùng chung cho banner 4 mùa (SeasonalHero) và banner ảnh "Mặc định" (DefaultHero).
 *
 * `tone`: 'light' = nằm trên nền tối (chữ trắng) · 'dark' = nằm trên nền sáng.
 */
export default function ThemeStrip({ tone }: { tone: 'light' | 'dark' }) {
    const { active, config, setChoice } = useSeason();
    if (!config.allow_guest_switch) return null;
    const light = tone === 'light';

    const pick = (id: ThemeId) => (e: MouseEvent<HTMLButtonElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        // Bàn phím (detail = 0) → hiệu ứng lan từ giữa nút, chuột → từ chỗ bấm.
        setChoice(
            id,
            e.detail === 0
                ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                : { x: e.clientX, y: e.clientY },
        );
    };

    return (
        <div
            role="radiogroup"
            aria-label="Đổi giao diện"
            className="inline-flex max-w-full gap-1 overflow-x-auto rounded-[18px] p-1.5"
            style={{
                background: light
                    ? 'rgba(12,10,16,.58)'
                    : 'rgba(255,255,255,.8)',
                border: `1px solid ${light ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.85)'}`,
            }}
        >
            {config.enabled_themes.map((id) => {
                const meta = themeMeta(id);
                const on = id === active;
                const nameColor = on
                    ? 'rgb(var(--c-ink))'
                    : light
                      ? '#fff'
                      : 'rgb(var(--c-ink))';
                const tagColor = on
                    ? 'rgb(var(--c-muted))'
                    : light
                      ? 'rgba(255,255,255,.72)'
                      : 'rgb(var(--c-moss))';
                return (
                    <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={meta.name}
                        onClick={pick(id)}
                        className="flex min-h-[46px] flex-none items-center gap-[9px] rounded-[13px] p-[7px] text-left min-[601px]:pr-3.5"
                        style={
                            on
                                ? {
                                      background: 'rgb(var(--c-card))',
                                      boxShadow:
                                          '0 6px 18px -8px rgba(0,0,0,.35)',
                                  }
                                : undefined
                        }
                    >
                        <span
                            aria-hidden
                            className="h-8 w-8 flex-none rounded-full"
                            style={{
                                background: meta.preview,
                                boxShadow:
                                    'inset 0 0 0 2px rgba(255,255,255,.7)',
                            }}
                        />
                        <span className="hidden min-[601px]:block">
                            <b
                                className="block text-[14px]"
                                style={{ color: nameColor }}
                            >
                                {meta.name}
                            </b>
                            <small
                                className="block text-[12px]"
                                style={{ color: tagColor }}
                            >
                                {meta.tagline}
                            </small>
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
