<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * bopcamping-7ubn — admin cài được như app trên điện thoại (PWA).
 *
 * Manifest CHỈ gắn ở khu /admin: cài từ trang admin thì mở thẳng /admin/dashboard.
 * Trang khách không được có manifest admin — không thì khách bấm "Cài app" trên
 * trang chủ sẽ ra icon "Bốp Admin" dẫn tới trang đăng nhập quản trị.
 */
class AdminPwaTest extends TestCase
{
    use RefreshDatabase;

    /** @test */
    public function admin_login_page_links_the_admin_manifest(): void
    {
        $res = $this->get('/admin/login');

        $res->assertOk();
        $res->assertSee('<link rel="manifest" href="/admin-manifest.json">', false);
        $res->assertSee('name="apple-mobile-web-app-title" content="Bốp Admin"', false);
        $res->assertSee('/pwa/admin-apple-180.png', false);
    }

    /** @test */
    public function admin_panel_pages_link_the_admin_manifest(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)->get('/admin/dashboard')
            ->assertOk()
            ->assertSee('/admin-manifest.json', false);
    }

    /** @test */
    public function customer_pages_do_not_link_the_admin_manifest(): void
    {
        $res = $this->get('/');

        $res->assertOk();
        $res->assertDontSee('admin-manifest.json', false);
        $res->assertDontSee('apple-mobile-web-app-title', false);
        $res->assertSee('<link rel="apple-touch-icon" href="/favicon-180.png">', false);
    }

    /** @test */
    public function manifest_is_scoped_to_admin_and_its_assets_exist(): void
    {
        $manifest = json_decode(
            file_get_contents(public_path('admin-manifest.json')),
            true,
            flags: JSON_THROW_ON_ERROR,
        );

        $this->assertSame('/admin/', $manifest['scope']);
        $this->assertStringStartsWith('/admin/', $manifest['start_url']);
        $this->assertSame('standalone', $manifest['display']);

        $sizes = array_column($manifest['icons'], 'sizes');
        $this->assertContains('192x192', $sizes);
        $this->assertContains('512x512', $sizes);
        $this->assertContains('maskable', array_column($manifest['icons'], 'purpose'));

        foreach ($manifest['icons'] as $icon) {
            $this->assertFileExists(public_path(ltrim($icon['src'], '/')));
        }
        foreach ($manifest['shortcuts'] as $shortcut) {
            $this->assertStringStartsWith('/admin/', $shortcut['url']);
        }
        $this->assertFileExists(public_path('admin-sw.js'));
    }

    /** @test */
    public function service_worker_never_caches_admin_data(): void
    {
        // SW chỉ được làm trang "mất kết nối" — không lưu trang admin (dữ liệu khách,
        // đơn hàng) xuống máy. Thêm Cache API vào đây là phải nghĩ lại chuyện bảo mật.
        $sw = file_get_contents(public_path('admin-sw.js'));

        $this->assertStringNotContainsString('caches.', $sw);
        $this->assertStringContainsString("event.request.mode !== 'navigate'", $sw);
    }
}
