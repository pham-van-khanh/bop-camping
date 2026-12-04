<?php

namespace Tests\Feature;

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/**
 * bopcamping-18s4 — header bảo mật cơ bản trên response của Laravel.
 */
class SecurityHeadersTest extends TestCase
{
    use RefreshDatabase;

    /** @test */
    public function basic_headers_are_set_on_public_and_admin_pages(): void
    {
        foreach (['/', '/admin/login'] as $url) {
            $this->get($url)
                ->assertHeader('X-Content-Type-Options', 'nosniff')
                ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
                ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
                ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
        }
    }

    /** @test */
    public function hsts_is_absent_on_plain_http(): void
    {
        $this->get('http://localhost/')->assertHeaderMissing('Strict-Transport-Security');
    }

    /** @test */
    public function hsts_is_present_on_https_outside_local(): void
    {
        $this->withoutVite();
        $this->app['env'] = 'production';

        $this->get('https://localhost/admin/login')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    /** @test */
    public function hsts_is_absent_on_https_in_local_env(): void
    {
        $this->withoutVite();
        $this->app['env'] = 'local';

        $this->get('https://localhost/admin/login')
            ->assertHeaderMissing('Strict-Transport-Security');
    }

    /** @test */
    public function headers_already_set_by_the_controller_are_not_overwritten(): void
    {
        Route::middleware(SecurityHeaders::class)->get('/_test-security-headers', fn () => response('ok')
            ->header('X-Frame-Options', 'DENY')
            ->header('Referrer-Policy', 'no-referrer'));

        $this->get('/_test-security-headers')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }
}
