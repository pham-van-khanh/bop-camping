import { themeMeta, type ThemeId } from '@/seasons';
import { useSeason } from '@/seasons/SeasonProvider';
import { MouseEvent } from 'react';

/**
 * Danh sách giao diện cho khách chọn, nằm trên ảnh đầu trang chủ — bố cục `.tabs` của bản
 * demo (docs/seasonal-theme/design/index.html): mỗi ô là chấm cảnh tròn + tên + dòng mô tả,
 * ô đang chọn nền thẻ trắng.
 *
 * Chỉ liệt kê giao diện admin đang bật; không render gì khi admin không cho khách đổi.
 *
 * Mặc định là dải ngang ở đáy banner ảnh "Mặc định" (DefaultHero), màn ≤600px chỉ còn chấm
 * tròn. `column` = xếp dọc, luôn đủ chữ — trong menu của ảnh đầu trang 4 mùa (HeroThemeMenu).
 */
export default function ThemeStrip({ column = false }: { column?: boolean }) {
    const { active, config, setChoice } = useSeason();
    if (!config.allow_guest_switch) return null;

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
            className={`inline-flex max-w-full gap-1 rounded-[18px] p-1.5 ${column ? 'flex-col' : 'overflow-x-auto'}`}
            style={{
                background: column
                    ? 'rgba(12,10,16,.86)'
                    : 'rgba(12,10,16,.58)',
                border: '1px solid rgba(255,255,255,.22)',
            }}
        >
            {config.enabled_themes.map((id) => {
                const meta = themeMeta(id);
                const on = id === active;
                return (
                    <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={meta.name}
                        onClick={pick(id)}
                        className={`flex min-h-[46px] flex-none items-center gap-[9px] rounded-[13px] p-[7px] text-left ${column ? 'pr-3.5' : 'min-[601px]:pr-3.5'}`}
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
                        <span
                            className={
                                column ? 'block' : 'hidden min-[601px]:block'
                            }
                        >
                            <b
                                className="block whitespace-nowrap text-[14px]"
                                style={{
                                    color: on ? 'rgb(var(--c-ink))' : '#fff',
                                }}
                            >
                                {meta.name}
                            </b>
                            <small
                                className="block whitespace-nowrap text-[12px]"
                                style={{
                                    color: on
                                        ? 'rgb(var(--c-muted))'
                                        : 'rgba(255,255,255,.72)',
                                }}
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
