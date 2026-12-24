<?php

use App\Support\EditorHtml;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Chính sách bảo mật, mục "5. Cookie và công cụ phân tích": thêm phần banner đồng ý cookie
 * (bopcamping-vqwr) — công cụ đo lường/quảng cáo chỉ tải khi khách bấm "Đồng ý", từ chối
 * vẫn thuê bình thường, đổi ý ở "Cài đặt cookie".
 *
 * Mục 5 đã được migration 2026_10_12_000001 nối vào trang trên production, và trang chính
 * sách chỉ tạo 1 lần (firstOrCreate) nên sửa mặc định trong model không tới được production.
 *
 * Sửa TỪNG GẠCH ĐẦU DÒNG chứ không thay cả mục: production đã chạy 2026_11_02_000002 (chèn
 * gạch "cookie bop_vid" vào giữa mục 5) TRƯỚC khi migration này tới nơi, nên so cả khối cũ thì
 * không bao giờ khớp và trang âm thầm giữ nguyên câu chữ cũ.
 *
 * - Không có trang / đã có phần mới: bỏ qua (idempotent).
 * - Chủ shop đã tự sửa một trong các gạch cần thay: KHÔNG đụng gì — chỉ ghi log để sửa tay
 *   trong admin.
 * - down(): trả các gạch về như cũ.
 *
 * Câu chữ là ảnh chụp nội dung (cố ý không trỏ sang model), như migration trước.
 */
return new class extends Migration
{
    private const SLUG = 'chinh-sach-bao-mat';

    /** [gạch cũ, gạch mới] — bản cũ nguyên văn 2026_10_12_000001, bản mới khớp StaticPage. */
    private const CHANGES = [
        [
            '<li><strong>Phân tích và quảng cáo:</strong> chỉ khi shop bật, website mới tải Google Analytics 4, Google Tag Manager, Meta Pixel và TikTok Pixel. Các công cụ này nhận lượt xem trang và hoạt động mua sắm như xem thiết bị, thêm vào giỏ, bấm gọi hoặc nhắn Zalo, mã đơn và giá trị đơn. Chúng <strong>không</strong> nhận họ tên, số điện thoại, email hay địa chỉ của bạn, nhưng có thể đặt cookie riêng của Google, Meta, TikTok. Trang quản trị không tải các công cụ này.</li>',
            '<li><strong>Lựa chọn cookie của bạn:</strong> lưu trong bộ nhớ trình duyệt trên máy bạn 12 tháng; hết hạn thì website hỏi lại.</li>'
            .'<li><strong>Phân tích và quảng cáo:</strong> chỉ khi shop bật <strong>và bạn bấm "Đồng ý" ở banner cookie</strong>, website mới tải Google Analytics 4, Google Tag Manager, Meta Pixel và TikTok Pixel. Các công cụ này nhận lượt xem trang và hoạt động mua sắm như xem thiết bị, thêm vào giỏ, bấm gọi hoặc nhắn Zalo, mã đơn và giá trị đơn. Chúng <strong>không</strong> nhận họ tên, số điện thoại, email hay địa chỉ của bạn, nhưng có thể đặt cookie riêng của Google, Meta, TikTok. Bấm "Từ chối" thì bạn vẫn xem và thuê đồ bình thường. Trang quản trị không tải các công cụ này.</li>',
        ],
        [
            '<li>Chặn hoặc xóa cookie trong cài đặt trình duyệt, hoặc dùng tiện ích chặn theo dõi. Nếu chặn cả cookie đăng nhập, bạn sẽ không đăng nhập hay đặt thuê được.</li>',
            '<li>Bấm "Từ chối" ở banner cookie, hoặc đổi ý bất cứ lúc nào qua mục "Cài đặt cookie" ở cuối trang. Rút lại đồng ý thì website ngừng gửi dữ liệu cho các công cụ trên và xóa cookie chúng đã đặt trên website này.</li>'
            .'<li>Chặn hoặc xóa cookie trong cài đặt trình duyệt, hoặc dùng tiện ích chặn theo dõi. Nếu chặn cả cookie đăng nhập, bạn sẽ không đăng nhập hay đặt thuê được.</li>',
        ],
    ];

    public function up(): void
    {
        $this->edit(function (string $content): string {
            $updated = $content;
            foreach (self::CHANGES as [$old, $new]) {
                [$old, $new] = [$this->clean($old), $this->clean($new)];
                if (str_contains($updated, $new)) {
                    continue;
                }
                if (! str_contains($updated, $old)) {
                    Log::warning('Chính sách bảo mật: mục Cookie đã bị sửa tay, không tự thêm phần đồng ý cookie — cần sửa trong admin (bopcamping-vqwr).');

                    return $content;
                }
                $updated = $this->replaceLast($old, $new, $updated);
            }

            return $updated;
        });
    }

    public function down(): void
    {
        $this->edit(function (string $content): string {
            foreach (self::CHANGES as [$old, $new]) {
                $content = $this->replaceLast($this->clean($new), $this->clean($old), $content);
            }

            return $content;
        });
    }

    /** @param  callable(string): string  $change */
    private function edit(callable $change): void
    {
        $page = DB::table('static_pages')->where('slug', self::SLUG)->first();
        if ($page === null) {
            return;
        }

        $content = (string) $page->content;
        $updated = $change($content);
        if ($updated === $content) {
            return;
        }

        DB::table('static_pages')->where('id', $page->id)->update([
            'content' => $updated,
            'updated_at' => now(),
        ]);
    }

    /**
     * Như lúc admin lưu, để khớp chính xác. Phải lọc trong <ul>: lọc <li> đứng một mình thì
     * HTMLPurifier bỏ luôn thẻ <li>.
     */
    private function clean(string $items): string
    {
        $list = (string) EditorHtml::clean('<ul>'.$items.'</ul>');

        return substr($list, strlen('<ul>'), -strlen('</ul>'));
    }

    private function replaceLast(string $from, string $to, string $content): string
    {
        $pos = strrpos($content, $from);

        return $pos === false ? $content : substr_replace($content, $to, $pos, strlen($from));
    }
};
