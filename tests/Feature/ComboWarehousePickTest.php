<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\Product;
use App\Models\ServiceLocation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** Khách chọn kho cho combo: số bộ theo từng kho, và nói đúng vì sao một kho không giao được. */
class ComboWarehousePickTest extends TestCase
{
    use RefreshDatabase;

    private ServiceLocation $na;

    private ServiceLocation $hn;

    private Product $tent;

    private Product $chair;

    private Combo $combo;

    private string $range;

    protected function setUp(): void
    {
        parent::setUp();

        $this->na = ServiceLocation::create(['name' => 'Nghệ An', 'slug' => 'nghe-an', 'status' => 'open', 'sort_order' => 1]);
        $this->hn = ServiceLocation::create(['name' => 'Hà Nội', 'slug' => 'ha-noi', 'status' => 'open', 'sort_order' => 2]);
        $cat = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
        $make = fn (string $name, string $slug) => Product::create([
            'category_id' => $cat->id, 'name' => $name, 'slug' => $slug,
            'price_per_day' => 100000, 'quantity' => 8, 'status' => 'active',
        ]);
        $this->tent = $make('Lều A', 'leu-a');
        $this->chair = $make('Ghế B', 'ghe-b');
        $this->tent->serviceLocations()->sync([$this->na->id => ['quantity' => 2], $this->hn->id => ['quantity' => 3]]);
        $this->chair->serviceLocations()->sync([$this->na->id => ['quantity' => 4], $this->hn->id => ['quantity' => 1]]);

        $this->combo = Combo::create(['name' => 'Relax', 'slug' => 'relax', 'combo_price' => 250000, 'deposit' => 700000, 'is_active' => true]);
        $this->combo->items()->create(['product_id' => $this->tent->id, 'quantity' => 1]);
        $this->combo->items()->create(['product_id' => $this->chair->id, 'quantity' => 2]);
        $this->combo->serviceLocations()->sync([$this->na->id, $this->hn->id]);

        $start = Carbon::today()->addDays(10);
        $this->range = 'start='.$start->toDateString().'&end='.$start->copy()->addDay()->toDateString();
    }

    public function test_tra_so_bo_theo_tung_kho(): void
    {
        $res = $this->getJson("/combos/relax/kha-dung?{$this->range}")->assertOk();

        $this->assertSame(2, $res->json('available'));
        $this->assertSame([$this->na->id => 2, $this->hn->id => 0], $res->json('by_location'));
    }

    public function test_chon_kho_thi_tinh_dung_kho_do_va_noi_ro_mon_kho_khong_du(): void
    {
        $this->getJson("/combos/relax/kha-dung?{$this->range}&location_id={$this->na->id}")
            ->assertOk()->assertJsonPath('available', 2)->assertJsonPath('insufficient', []);

        $this->getJson("/combos/relax/kha-dung?{$this->range}&location_id={$this->hn->id}")
            ->assertOk()
            ->assertJsonPath('available', 0)
            ->assertJsonPath('insufficient_at', 'Hà Nội')
            ->assertJsonCount(1, 'insufficient')
            ->assertJsonPath('insufficient.0.name', 'Ghế B')
            ->assertJsonPath('insufficient.0.available', 1)
            ->assertJsonPath('insufficient.0.required', 2)
            // Kho chỉ có 1 cái: đổi ngày cũng không thuê được, không phải "đã được thuê hết".
            ->assertJsonPath('insufficient.0.reason', 'stock')
            ->assertJsonPath('next_window', null);
    }

    public function test_kho_khong_ban_combo_thi_khong_con_bo_nao(): void
    {
        $this->combo->serviceLocations()->sync([$this->na->id]);

        $this->getJson("/combos/relax/kha-dung?{$this->range}&location_id={$this->hn->id}")
            ->assertOk()->assertJsonPath('available', 0)
            ->assertJsonPath('by_location', [$this->na->id => 2]);
        $this->getJson("/combos/relax/kha-dung?{$this->range}&location_id=9999")->assertStatus(422);
    }

    public function test_chua_chon_kho_ma_moi_kho_deu_het_thi_van_neu_dung_mon_thieu(): void
    {
        // Tổng 2 kho đủ ghế (1 + 1) nhưng không kho nào đủ 2: hỏi theo tổng sẽ không thấy món nào thiếu.
        $this->chair->serviceLocations()->sync([$this->na->id => ['quantity' => 1], $this->hn->id => ['quantity' => 1]]);

        $this->getJson("/combos/relax/kha-dung?{$this->range}")
            ->assertOk()->assertJsonPath('available', 0)
            ->assertJsonPath('insufficient.0.name', 'Ghế B')
            ->assertJsonPath('insufficient.0.reason', 'stock')
            ->assertJsonPath('insufficient_at', 'Nghệ An');
    }

    public function test_trang_combo_bao_san_kho_nao_khong_du_mon(): void
    {
        $this->get('/combos/relax')->assertInertia(fn ($p) => $p
            ->where('stores.0.sets', 2)
            ->where('stores.1.sets', 0));
    }
}
