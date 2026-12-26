<!DOCTYPE html>
@php
    // Giao diện theo mùa (bopcamping-md6g) — prop `theme` do SeasonThemeService dựng (trang
    // admin: null). In sẵn mùa + biến font lên <html> để trang server render đã đúng màu,
    // đúng font ngay lần vẽ đầu (SPEC §5.3 bước 5). Giao diện "Mặc định" = không gắn gì.
    $theme = $page['props']['theme'] ?? null;
    $themeSeason = $theme && ($theme['active'] ?? 'default') !== 'default' ? $theme['active'] : null;
    // Trang chủ của 4 mùa = Home V2 (docs/home-v2/README.md): bảng màu data-look="outdoor"
    // (resources/css/outdoor.css), font riêng, ảnh đầu trang theo mùa.
    $isHome = ($page['component'] ?? '') === 'Welcome';
    $isSeasonHome = $isHome && $themeSeason;
    $themeFont = $themeSeason
        ? (($isHome ? ($theme['home_font'] ?? null) : null) ?? $theme['fonts'][$themeSeason] ?? null)
        : null;
    $themeFontVars = $themeFont
        ? '--font-display:'.$themeFont['display'].';--font-accent:'.$themeFont['accent']
            .';--font-accent-style:'.$themeFont['accent_style'].';--font-accent-weight:'.$themeFont['accent_weight']
        : null;
@endphp
<html lang="vi" @if ($themeSeason) data-season="{{ $themeSeason }}" @endif @if ($isSeasonHome) data-look="outdoor" @endif @if ($themeFontVars) style="{{ $themeFontVars }}" @endif>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes">
        @if (config('services.facebook.domain_verification'))
            <meta name="facebook-domain-verification" content="{{ config('services.facebook.domain_verification') }}">
        @endif

        @php
            // SEO động: lấy từ prop 'seo' của trang (controller/shared), có fallback site-wide.
            $seo = $page['props']['seo'] ?? [];
            // SEO site-wide (không bị controller ghi đè): Google verification, LocalBusiness.
            $seoSite = $page['props']['seoSite'] ?? [];
            $brand = 'BỐP CAMPING';
            $seoTitle = $seo['title'] ?? $brand.' — Cho thuê thiết bị cắm trại';
            $seoDesc = $seo['description'] ?? 'Cho thuê lều, tăng bạt, bàn ghế, bếp nướng... theo ngày. Giao nhận tận nơi tại Vinh & Hà Nội, cọc linh hoạt, trả tiền khi nhận (COD).';
            // Ảnh mặc định khi bóc link (Facebook/Zalo/Messenger): bìa thương hiệu cắt
            // sẵn 1200x630 — đúng tỉ lệ 1,91:1 các mạng dùng, nên không bị họ tự cắt
            // mất chữ. Trước đây dùng ảnh album 1.048 KB không đúng tỉ lệ (bopcamping-marf).
            $seoImage = $seo['image'] ?? url('/images/og-cover.jpg');
            $seoUrl = $seo['url'] ?? url()->current();
        @endphp

        @if (! empty($seoSite['google_verification']))
            <meta name="google-site-verification" content="{{ $seoSite['google_verification'] }}">
        @endif

        <title inertia>{{ $seoTitle }}</title>
        <meta name="description" content="{{ $seoDesc }}">
        <meta name="keywords" content="thuê đồ cắm trại, cho thuê lều, thuê tăng bạt, thuê bếp nướng dã ngoại, camping Vinh, camping Hà Nội, cắm trại">
        <meta name="author" content="{{ $brand }}">
        {{-- seo.robots: SeoService::noindex() cho trang mỏng (vd điểm cắm trại chưa có mô tả/ảnh). --}}
        <meta name="robots" content="{{ $seo['robots'] ?? 'index, follow' }}">
        {{-- Khu admin cài được như app trên điện thoại (PWA, bopcamping-7ubn): manifest
             riêng scope /admin/ — cài từ trang admin thì mở thẳng /admin/dashboard, tách
             hẳn khỏi trang khách. Service worker đăng ký trong AdminLayout. --}}
        @php
            $isAdminArea = request()->is('admin', 'admin/*');
        @endphp
        <meta name="theme-color" content="{{ $isAdminArea ? '#ffffff' : ($themeSeason ? '#1F4838' : '#557A2B') }}">
        @if ($isAdminArea)
            <link rel="manifest" href="/admin-manifest.json">
            <meta name="mobile-web-app-capable" content="yes">
            <meta name="apple-mobile-web-app-capable" content="yes">
            <meta name="apple-mobile-web-app-title" content="Bốp Admin">
            <meta name="apple-mobile-web-app-status-bar-style" content="default">
        @endif
        <meta name="thumbnail" content="{{ $seoImage }}">
        <link rel="canonical" href="{{ $seoUrl }}">

        {{-- Preload ảnh hero (LCP) — CHỈ ở trang chủ (bopcamping-xxk8).

             Ảnh này chỉ dùng trong HeroSlideshow, mà component đó chỉ có ở Welcome.tsx.
             Để ở layout chung thì MỌI trang (sản phẩm, combo, chính sách...) đều tải thừa
             717 KB — đo được là 50% trọng lượng trang chi tiết SP — lại còn ở
             fetchpriority=high nên giành băng thông với ảnh LCP thật của trang đó.
             Preload sai chỗ thì hại LCP chứ không giúp.

             Href = slide ĐẦU TIÊN thật sự hiện (banner hero admin quản lý), chỉ rơi về
             ảnh mặc định của HeroSlideshow khi chưa có banner (bopcamping-b4c3). Trước
             đây ghi cứng .webp trong khi banner seed là .jpg → tải 2 ảnh, preload phí. --}}
        {{-- Slideshow chỉ có ở giao diện "Mặc định". 4 mùa có MỘT ảnh đầu trang theo mùa
             (SeasonalHero); `media` phải khớp HERO_PHONE_MEDIA trong resources/js/seasons/index.ts
             — lệch là tải cả hai bản. --}}
        @if ($isSeasonHome)
            <link rel="preload" as="image" type="image/webp" href="/images/hero/{{ $themeSeason }}-mobile.webp" media="(max-width: 639.98px)" fetchpriority="high">
            <link rel="preload" as="image" type="image/webp" href="/images/hero/{{ $themeSeason }}.webp" media="(min-width: 640px)" fetchpriority="high">
        @elseif ($isHome)
            <link rel="preload" as="image" href="{{ data_get($page, 'props.hero_banners.0.src') ?: '/images/album/beach-night-tent.webp' }}" fetchpriority="high">
        @endif

        {{-- Ảnh chính của trang sản phẩm/combo (SeoService::preloadImage). --}}
        @if ($mainImage = $seo['preload_image'] ?? null)
            <link rel="preload" as="image" href="{{ $mainImage['url'] }}" @if ($mainImage['srcset']) imagesrcset="{{ $mainImage['srcset'] }}" imagesizes="{{ $mainImage['sizes'] }}" @endif fetchpriority="high">
        @endif

        {{-- Favicon --}}
        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">
        <link rel="apple-touch-icon" href="{{ $isAdminArea ? '/pwa/admin-apple-180.png' : '/favicon-180.png' }}">

        {{-- Open Graph (Facebook, Zalo, Messenger...) --}}
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="{{ $brand }}">
        <meta property="og:locale" content="vi_VN">
        <meta property="og:title" content="{{ $seoTitle }}">
        <meta property="og:description" content="{{ $seoDesc }}">
        <meta property="og:image" content="{{ $seoImage }}">
        {{-- Khai sẵn kích thước để mạng xã hội dựng khung ảnh ngay, không phải tải ảnh
             về đo — thiếu hai thẻ này thì lần bóc link đầu tiên hay hiện thiếu ảnh.
             Chỉ đúng cho ảnh mặc định; trang có ảnh riêng (sản phẩm, combo) thì bỏ qua. --}}
        @if (empty($seo['image']))
            <meta property="og:image:width" content="1200">
            <meta property="og:image:height" content="630">
            <meta property="og:image:type" content="image/jpeg">
        @endif
        <meta property="og:url" content="{{ $seoUrl }}">

        {{-- Twitter Card --}}
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $seoTitle }}">
        <meta name="twitter:description" content="{{ $seoDesc }}">
        <meta name="twitter:image" content="{{ $seoImage }}">

        {{-- Organization + WebSite (ô tìm kiếm sitelinks).

             TUYỆT ĐỐI không viết mảng có khoá '@context' thẳng trong file blade: Laravel
             11+ có directive @context nên compiler biến chuỗi đó thành mã PHP, key JSON-LD
             ra thành "<?php $__contextArgs = [] ...". Đo trên production 11/08: Organization,
             WebSite, FAQPage đều mất @context nên Google không đọc được khối nào.
             Dựng sẵn ở SeoService::siteJsonLd() rồi chỉ in ra ở đây. --}}
        @foreach ($seoSite['site_jsonld'] ?? [] as $block)
            <script type="application/ld+json">{!! json_encode($block, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) !!}</script>
        @endforeach

        {{-- FAQPage KHÔNG khai ở đây (bopcamping-s5ct): markup phải ứng với FAQ nhìn
             thấy được trên từng trang, mà FAQ chỉ có ở trang chủ. Để ở layout chung thì
             trang sản phẩm/chính sách cũng khai FAQ dù không có câu nào — Google coi là
             structured data không khớp nội dung. Giờ trang chủ tự đưa vào seo.jsonld
             qua SeoService::faqPage(), sinh từ chính dữ liệu đang render. --}}

        {{-- JSON-LD riêng theo trang (vd Product/Breadcrumb ở trang chi tiết).

             JSON_HEX_TAG ở MỌI khối JSON-LD là BẮT BUỘC: {!! !!} không escape, mà JSON-LD
             giờ chứa chữ khách tự gõ (tên + nội dung đánh giá). Không có cờ này thì tên
             "</script><script>…" thoát khỏi thẻ script = XSS lưu trữ (CWE-79). Cờ đổi
             < > thành < > — JSON vẫn hợp lệ, Google đọc y nguyên. --}}
        @if (! empty($seo['jsonld']))
            <script type="application/ld+json">{!! json_encode($seo['jsonld'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) !!}</script>
        @endif

        {{-- LocalBusiness (site-wide) — chỉ khi shop đã điền hotline ở Cài đặt shop.
             1 khối cho mỗi cơ sở đã có địa chỉ (SeoService::localBusinessJsonLd), gộp
             chung 1 khối generic khi chưa cơ sở nào điền địa chỉ.
             Trang khu vực đã tự khai LocalBusiness của cơ sở mình (cùng @id) thì bỏ bản
             site-wide trùng — một node cho mỗi @id (SeoService::withoutIdsDeclaredByPage). --}}
        @foreach (app(\App\Services\SeoService::class)->withoutIdsDeclaredByPage($seoSite['local_business'] ?? [], $seo['jsonld'] ?? null) as $block)
            <script type="application/ld+json">{!! json_encode($block, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) !!}</script>
        @endforeach

        {{-- GA4 / GTM / Meta Pixel / TikTok Pixel KHÔNG in ở đây (bopcamping-vqwr). In thẳng
             thì cookie đo lường/quảng cáo được đặt ngay khi mở trang, trước khi khách kịp đồng
             ý. Mã (đã kiểm định dạng qua SiteSetting::trackingId) đi qua prop `analytics`, và
             resources/js/lib/consent.ts chỉ nạp script sau khi khách bấm "Đồng ý" ở banner
             cookie. Prop đó null ở /admin và /shipper nên trang nội bộ không bao giờ nạp
             (bopcamping-wi6h). Hai thẻ <noscript> (iframe GTM, ảnh Meta) cũng bỏ: không có JS
             thì không có banner, nên không có cách nào xin phép. --}}

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.bunny.net">
        {{-- KHÔNG chặn vẽ trang (cùng cách với font theo mùa bên dưới): để rel="stylesheet" thì
             máy khách trắng màn hình chờ máy chủ font, đo được 0,7–0,85 giây trên 4G chậm. --}}
        @php
            $baseFontHref = 'https://fonts.bunny.net/css?family=be-vietnam-pro:400,500,600,700,800|space-mono:400,700&display=swap';
        @endphp
        <link rel="preload" as="style" href="{{ $baseFontHref }}" onload="this.onload=null;this.rel='stylesheet'" />
        <noscript><link rel="stylesheet" href="{{ $baseFontHref }}" /></noscript>
        {{-- Font tiêu đề của giao diện đang hiển thị — ĐÚNG 1 thẻ, không tải font mùa khác
             (SPEC §3.5). Font gốc hoặc giao diện "Mặc định" → không in gì. Khách đổi mùa trên
             site thì SeasonProvider tải font mùa mới bằng JS.
             Tải KHÔNG chặn vẽ trang (preload → stylesheet khi tải xong): font dùng
             display=swap nên chữ hiện ngay bằng font gốc rồi mới đổi; chặn vẽ để chờ CSS
             font làm First Contentful Paint mobile chậm thêm (đo Phase 6, 08/12/2026). --}}
        @if ($themeFont && $themeFont['href'])
            <link rel="preload" as="style" href="{{ $themeFont['href'] }}" onload="this.onload=null;this.rel='stylesheet'" />
            <noscript><link rel="stylesheet" href="{{ $themeFont['href'] }}" /></noscript>
        @endif

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        {{-- Trang chủ 4 mùa: ảnh đầu trang là thứ lớn nhất khách chờ thấy (LCP) nên phải về trước.
             Mặc định gần 20 file JS được nạp trước ngang hàng với ảnh, lại nằm trong header HTTP
             "Link" nên còn xếp hàng TRƯỚC ảnh — trên 4G chậm ảnh hiện rất muộn (số đo:
             docs/home-v2/README.md). Ở đây JS hạ xuống ưu tiên thấp; flush() để middleware
             AddLinkHeadersForPreloadedAssets không gửi header đó nữa. --}}
        @if ($isSeasonHome)
            @php
                \Illuminate\Support\Facades\Vite::usePreloadTagAttributes(
                    fn ($src, $url) => str_ends_with($url, '.css') ? [] : ['fetchpriority' => 'low'],
                );
            @endphp
        @endif
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @if ($isSeasonHome)
            @php
                \Illuminate\Support\Facades\Vite::flush();
            @endphp
        @endif
        {{-- SSR (bopcamping-zvrx) — thay cho @inertiaHead. Gọi SSR một lần ở đây rồi đặt
             đúng hai biến mà @inertia bên dưới kiểm, để nó dùng lại kết quả thay vì gọi
             lần nữa. Head do <Head> của React sinh ra BỎ thẻ <title>: title đã in ở đầu
             trang từ SeoService (nguồn duy nhất) — để cả hai là có 2 thẻ <title>.
             Không có SSR (tắt/lỗi/trang admin) → $__inertiaSsrResponse = null, như cũ. --}}
        @php
            $__inertiaSsrDispatched = true;
            $__inertiaSsrResponse = app(\Inertia\Ssr\Gateway::class)->dispatch($page);
        @endphp
        @if ($__inertiaSsrResponse)
            {!! preg_replace('#<title\b[^>]*>.*?</title>#is', '', $__inertiaSsrResponse->head) !!}
        @endif
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
