<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Header bảo mật cơ bản cho mọi response do Laravel trả về (bopcamping-18s4).
 *
 * File tĩnh do nginx phục vụ nên không đi qua đây. Header nào controller đã đặt
 * sẵn thì giữ nguyên, không ghi đè.
 *
 * CỐ Ý KHÔNG làm Content-Security-Policy: site nhúng pixel GTM/Meta/TikTok và Vite,
 * CSP viết sai sẽ làm hỏng tracking hoặc cả trang. Muốn làm thì làm riêng, đo bằng
 * Content-Security-Policy-Report-Only trước.
 */
class SecurityHeaders
{
    /**
     * Permissions-Policy: tắt hẳn các API trình duyệt mà site KHÔNG dùng.
     *
     * Đã grep resources/js + resources/views: không có geolocation, getUserMedia,
     * camera/micro hay Payment Request (AddressPicker chỉ là ô nhập địa chỉ; ảnh/video
     * review dùng <input type="file"> — hộp chọn file của hệ điều hành, không chịu
     * ràng buộc của camera/microphone policy). Clipboard ghi (nút chép mã) mặc định
     * đã được phép cho chính site nên không cần liệt kê. Sau này dùng thêm API nào
     * thì đổi `=()` thành `=(self)` cho đúng API đó.
     */
    private const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $headers = [
            'X-Content-Type-Options' => 'nosniff',
            // Không có trang nào của ta bị nhúng iframe từ origin khác (iframe duy nhất
            // trong app là GTM noscript — ta nhúng của họ, không phải họ nhúng ta).
            'X-Frame-Options' => 'SAMEORIGIN',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Permissions-Policy' => self::PERMISSIONS_POLICY,
        ];

        // HSTS: chỉ khi request thật sự là HTTPS và không phải môi trường local.
        // Cố ý KHÔNG có includeSubDomains/preload để còn gỡ được: trình duyệt chỉ nhớ
        // 1 năm cho đúng host này, subdomain khác vẫn chạy http được nếu cần.
        if ($request->isSecure() && ! app()->environment('local')) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000';
        }

        foreach ($headers as $name => $value) {
            if (! $response->headers->has($name)) {
                $response->headers->set($name, $value);
            }
        }

        return $response;
    }
}
