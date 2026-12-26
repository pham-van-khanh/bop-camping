<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Routing\Middleware\ThrottleRequests;

/**
 * `throttle:N,phút` đếm lượt RIÊNG cho từng đường dẫn.
 *
 * Bản gốc của Laravel lấy khoá đếm chỉ theo khách (id hoặc IP), nên mọi route throttle dùng
 * chung một bộ đếm: khách đổi ngày thuê 10–20 lần là bị chặn luôn đăng nhập và đặt hàng.
 *
 * Khoá theo mẫu đường dẫn (`thiet-bi/{product}/kha-dung`), không theo URL thật: đổi sang sản
 * phẩm khác không được thêm lượt. Route nào CẦN đếm chung thì truyền tên nhóm ở tham số thứ
 * ba: `throttle:10,1,mat-khau`.
 */
class ThrottlePerRoute extends ThrottleRequests
{
    public function handle($request, Closure $next, $maxAttempts = 60, $decayMinutes = 1, $prefix = '')
    {
        // Named limiter (`throttle:ten-limiter`): cha nhận biết qua số tham số, giữ nguyên.
        if (func_num_args() === 3) {
            return parent::handle($request, $next, $maxAttempts);
        }

        if ($prefix === '' && $route = $request->route()) {
            $prefix = implode('|', $route->methods()).' '.$route->uri();
        }

        return parent::handle($request, $next, $maxAttempts, $decayMinutes, $prefix.':');
    }
}
