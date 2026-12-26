{{-- Trang 404 tiếng Việt, có đường quay lại. Đứng một mình (không Inertia, không file CSS):
     trang báo lỗi phải hiện được cả khi phần còn lại của site đang hỏng. --}}
@php
    // DB lỗi thì chỉ mất hai link khu vực, không biến 404 thành 500.
    $areas = rescue(fn () => \App\Models\ServiceLocation::open()->ordered()->get(['name', 'slug']), collect(), false);
    $links = [
        ['/thiet-bi', 'Tất cả đồ cho thuê'],
        ['/combos', 'Combo thuê trọn bộ'],
        ...$areas->map(fn ($l) => ['/thue-do-cam-trai/'.$l->slug, 'Thuê đồ cắm trại tại '.$l->name]),
        ['/cam-nang', 'Cẩm nang cắm trại'],
    ];
@endphp
<!DOCTYPE html>
<html lang="vi">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="robots" content="noindex, follow">
        <title>Không tìm thấy trang | BỐP CAMPING</title>
        <link rel="icon" href="/favicon.ico" sizes="any">
        <style>
            body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f1f4ea; color: #18230f; font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.6; }
            main { box-sizing: border-box; width: 100%; max-width: 560px; padding: 32px 20px; }
            img { display: block; border-radius: 14px; }
            h1 { margin: 20px 0 8px; font-size: 28px; line-height: 1.25; }
            p { margin: 0; color: #3f4a32; }
            ul { list-style: none; margin: 24px 0 0; padding: 0; display: grid; gap: 10px; }
            ul a { display: block; padding: 13px 16px; border: 1px solid #cdd6b6; border-radius: 12px; background: #fbfcf7; color: #2c3d22; font-weight: 600; text-decoration: none; }
            ul a:hover, ul a:focus-visible { border-color: #557a2b; }
            .home { display: inline-block; margin-top: 22px; padding: 12px 22px; border-radius: 12px; background: #557a2b; color: #fff; font-weight: 700; text-decoration: none; }
            .home:hover, .home:focus-visible { background: #2c3d22; }
        </style>
    </head>
    <body>
        <main>
            <a href="/" aria-label="BỐP CAMPING — về trang chủ"><img src="/images/logo-128.png" alt="BỐP CAMPING" width="64" height="64"></a>
            <h1>Không tìm thấy trang này</h1>
            <p>Đường dẫn có thể đã đổi hoặc gõ thiếu. Bạn chọn một mục bên dưới để xem tiếp nhé.</p>
            <ul>
                @foreach ($links as [$href, $label])
                    <li><a href="{{ $href }}">{{ $label }}</a></li>
                @endforeach
            </ul>
            <a class="home" href="/">Về trang chủ</a>
        </main>
    </body>
</html>
