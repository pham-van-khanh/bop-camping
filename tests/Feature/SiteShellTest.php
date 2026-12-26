<?php

namespace Tests\Feature;

use App\Models\ServiceLocation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Khung chung: trang 404, địa chỉ /index.php, font và mã tải sẵn, robots.txt. */
class SiteShellTest extends TestCase
{
    use RefreshDatabase;

    public function test_trang_404_tieng_viet_co_duong_quay_lai(): void
    {
        ServiceLocation::create(['name' => 'Nghệ An', 'slug' => 'nghe-an', 'status' => 'open']);

        $this->get('/khong-co-trang-nay')->assertNotFound()
            ->assertSee('Không tìm thấy trang')
            ->assertSee('noindex', false)
            ->assertSee('href="/thiet-bi"', false)
            ->assertSee('href="/combos"', false)
            ->assertSee('href="/thue-do-cam-trai/nghe-an"', false);
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function indexPhpUrls(): array
    {
        return [
            'trang con kèm tham số' => ['/index.php/thiet-bi?cat=leu', 'http://localhost/thiet-bi?cat=leu'],
            'trang chủ' => ['/index.php', 'http://localhost/'],
        ];
    }

    #[DataProvider('indexPhpUrls')]
    public function test_dia_chi_co_index_php_chuyen_ve_dia_chi_sach(string $from, string $to): void
    {
        $server = ['SCRIPT_NAME' => '/index.php', 'SCRIPT_FILENAME' => '/var/www/public/index.php', 'PHP_SELF' => '/index.php'];

        $this->call('GET', $from, server: $server)->assertStatus(301)->assertHeader('Location', $to);
    }

    public function test_font_khong_chan_ve_trang_va_khong_tai_san_toan_bo_ma(): void
    {
        $html = $this->get('/thiet-bi')->assertOk()->getContent();
        $withoutNoscript = preg_replace('#<noscript>.*?</noscript>#s', '', $html);

        $this->assertStringContainsString('be-vietnam-pro', $withoutNoscript);
        $this->assertDoesNotMatchRegularExpression('#<link[^>]+fonts\.bunny\.net/css[^>]+rel="stylesheet"#', $withoutNoscript);
        $this->assertStringContainsString('fonts.bunny.net/css', implode('', array_slice(explode('<noscript>', $html), 1)));
        $this->assertStringNotContainsString('prefetch', $html);
    }

    public function test_robots_moi_nhom_lien_mach(): void
    {
        $lines = explode("\n", trim(file_get_contents(public_path('robots.txt'))));
        $start = array_search('User-agent: *', $lines, true);
        $lastRule = max(array_keys(preg_grep('/^Disallow:/', $lines)));

        $this->assertNotContains('', array_map('trim', array_slice($lines, $start, $lastRule - $start)));
    }
}
