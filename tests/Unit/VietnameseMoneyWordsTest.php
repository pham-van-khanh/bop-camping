<?php

namespace Tests\Unit;

use App\Support\VietnameseMoneyWords;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Dòng "Bằng chữ" trên hợp đồng thuê (bopcamping-45ga). */
class VietnameseMoneyWordsTest extends TestCase
{
    /** @return array<string, array{int, string}> */
    public static function cases(): array
    {
        return [
            'không' => [0, 'không'],
            'đơn vị' => [5, 'năm'],
            'mười' => [10, 'mười'],
            'mười lăm' => [15, 'mười lăm'],
            'hai mươi mốt' => [21, 'hai mươi mốt'],
            'hai mươi lăm' => [25, 'hai mươi lăm'],
            'bốn mươi bốn' => [44, 'bốn mươi bốn'],
            'linh' => [105, 'một trăm linh năm'],
            'một trăm mười một' => [111, 'một trăm mười một'],
            'nghìn tròn' => [245000, 'hai trăm bốn mươi lăm nghìn'],
            'nhóm sau đọc đủ hàng trăm' => [1050000, 'một triệu không trăm năm mươi nghìn'],
            'nhóm sau có linh' => [1005000, 'một triệu không trăm linh năm nghìn'],
            'bỏ qua nhóm 0' => [2000500, 'hai triệu năm trăm'],
            'đầy đủ' => [1245300, 'một triệu hai trăm bốn mươi lăm nghìn ba trăm'],
            'tỷ' => [3000000000, 'ba tỷ'],
        ];
    }

    #[DataProvider('cases')]
    public function test_reads_numbers(int $n, string $expected): void
    {
        $this->assertSame($expected, VietnameseMoneyWords::read($n));
    }

    public function test_format_capitalises_and_appends_currency(): void
    {
        $this->assertSame('Hai trăm bốn mươi lăm nghìn đồng', VietnameseMoneyWords::format(245000));
        $this->assertSame('Không đồng', VietnameseMoneyWords::format(0));
    }
}
