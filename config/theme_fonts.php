<?php

/*
|--------------------------------------------------------------------------
| Font tiêu đề cho giao diện theo mùa (docs/seasonal-theme/SPEC.md §3)
|--------------------------------------------------------------------------
|
| NGUỒN DUY NHẤT cho: danh sách font admin được chọn (validate phía server),
| thẻ <link> font in vào <head>, và tên font-family gửi xuống trang khách.
|
| Thêm font mới hoặc cho một mùa dùng thêm font = sửa file này, không sửa code.
| Font tải từ bunny.net (cùng host với Be Vietnam Pro của site) — `bunny` là phần
| `family=` của URL https://fonts.bunny.net/css?family=...&display=swap. Mọi font ở
| đây đã kiểm tra có bộ ký tự tiếng Việt trên bunny.net (07/12/2026).
|
| Giá trị font-family/weight lấy nguyên từ bản demo (design/index.html, hàm mk()).
|
*/

$base = '"Be Vietnam Pro", system-ui, sans-serif';

return [

    'fonts' => [
        'base' => [
            'label' => 'Giữ nguyên (Be Vietnam Pro)',
            'display' => $base,
            'accent' => $base,
            'accent_style' => 'normal',
            'accent_weight' => 800,
            'bunny' => null, // đã tải sẵn trong app.blade.php
        ],
        'nunito' => [
            'label' => 'Nunito + Dancing Script',
            'display' => '"Nunito", '.$base,
            'accent' => '"Dancing Script", "Nunito", cursive',
            'accent_style' => 'normal',
            'accent_weight' => 700,
            'bunny' => 'nunito:800|dancing-script:700',
        ],
        'baloo' => [
            'label' => 'Baloo 2 + Pacifico',
            'display' => '"Baloo 2", '.$base,
            'accent' => '"Pacifico", "Baloo 2", cursive',
            'accent_style' => 'normal',
            'accent_weight' => 400,
            'bunny' => 'baloo-2:800|pacifico:400',
        ],
        'bitter' => [
            'label' => 'Bitter',
            'display' => '"Bitter", '.$base,
            'accent' => '"Bitter", Georgia, serif',
            'accent_style' => 'italic',
            'accent_weight' => 700,
            'bunny' => 'bitter:800,700i',
        ],
        'alegreya' => [
            'label' => 'Alegreya',
            'display' => '"Alegreya", '.$base,
            'accent' => '"Alegreya", Georgia, serif',
            'accent_style' => 'italic',
            'accent_weight' => 700,
            'bunny' => 'alegreya:800,700i',
        ],
        'rslab' => [
            'label' => 'Roboto Slab',
            'display' => '"Roboto Slab", '.$base,
            'accent' => '"Roboto Slab", Georgia, serif',
            'accent_style' => 'normal',
            'accent_weight' => 800,
            'bunny' => 'roboto-slab:800',
        ],
        'lora' => [
            'label' => 'Lora',
            'display' => '"Lora", '.$base,
            'accent' => '"Lora", Georgia, serif',
            'accent_style' => 'italic',
            'accent_weight' => 700,
            'bunny' => 'lora:700,700i',
        ],
        // Chỉ dùng cho trang chủ 4 mùa (khoá `home` bên dưới) — không nằm trong danh sách admin chọn.
        'lora-home' => [
            'label' => 'Lora (trang chủ)',
            'display' => '"Lora", Georgia, serif',
            'accent' => '"Lora", Georgia, serif',
            'accent_style' => 'italic',
            'accent_weight' => 400,
            'bunny' => 'lora:700,400i',
        ],
        'merri' => [
            'label' => 'Merriweather',
            'display' => '"Merriweather", '.$base,
            'accent' => '"Merriweather", Georgia, serif',
            'accent_style' => 'italic',
            'accent_weight' => 900,
            'bunny' => 'merriweather:900,900i',
        ],
        'playfair' => [
            'label' => 'Playfair Display',
            'display' => '"Playfair Display", '.$base,
            'accent' => '"Playfair Display", Georgia, serif',
            'accent_style' => 'italic',
            'accent_weight' => 800,
            'bunny' => 'playfair-display:800,800i',
        ],
    ],

    // Font admin được chọn cho từng mùa (SPEC §3.3) — `options` theo thứ tự hiện trong
    // ô chọn, `default` dùng khi chưa lưu cấu hình. Giao diện "Mặc định" luôn dùng font gốc.
    'seasons' => [
        'spring' => ['options' => ['nunito', 'base'], 'default' => 'nunito'],
        'summer' => ['options' => ['baloo', 'base'], 'default' => 'baloo'],
        'autumn' => ['options' => ['bitter', 'alegreya', 'rslab', 'base'], 'default' => 'bitter'],
        'winter' => ['options' => ['lora', 'merri', 'playfair', 'base'], 'default' => 'lora'],
    ],

    // Trang chủ của 4 mùa (docs/home-v2/README.md): thiết kế chốt một font cho cả 4 mùa —
    // Lora đậm + Lora nghiêng — nên KHÔNG theo font admin chọn ở trên. Các trang khác vẫn theo.
    'home' => 'lora-home',

];
