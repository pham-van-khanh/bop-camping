<?php

/*
|--------------------------------------------------------------------------
| Đường dẫn cũ → chuyển hướng 301
|--------------------------------------------------------------------------
|
| Trước 26/12/2026, đổi tên sản phẩm trong admin đổi luôn slug, nên các địa chỉ dưới đây
| (Google đã biết, bài Cẩm nang còn dẫn tới) thành 404. Từ nay đổi tên KHÔNG đổi slug nữa,
| danh sách này không tự dài thêm. Chỉ thêm dòng khi cố ý đổi một đường dẫn đang chạy.
|
| Xử lý ở Shop\ProductController::show(): chỉ dùng khi không có sản phẩm nào mang slug cũ,
| và chỉ chuyển khi sản phẩm đích đang bán.
|
*/

return [
    'products' => [
        'leu-cam-trai-village-60-danh-cho-4-nguoi-dung-nhanh-chong' => 'leu-cam-trai-village-60-4-nguoi',
        'leu-cabin-tu-dong-village-13-danh-cho-6-8-nguoi' => 'leu-cabin-tu-dong-village-13-cho-6-8-nguoi',
        'tang-bat-be-che-nang-mua-da-ngoai-naturehike' => 'tang-bat-da-ngoai-naturehike',
        'dem-hoi-bom-hoi-horizon' => 'dem-hoi-bom-hoi-horizon-dem-doi',
        'ban-gap-gon-ngoai-troi-naturehike-mau-kaki' => 'ban-gap-gon-naturehike-mau-kaki',
        'ghe-thu-gian-gap-gon-naturehike-nightfall-t05-danh-cho-cam-trai' => 'ghe-gap-gon-naturehike-nightfall-t05-xanh-olive',
    ],
];
