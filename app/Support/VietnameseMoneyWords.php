<?php

namespace App\Support;

/**
 * Đọc số tiền thành chữ tiếng Việt cho dòng "Bằng chữ" trên hợp đồng (bopcamping-45ga).
 *
 * Theo cách đọc chứng từ kế toán: nhóm 3 chữ số, nhóm KHÔNG đứng đầu luôn đọc đủ hàng trăm
 * ("một triệu không trăm năm mươi nghìn"), hàng chục 0 đọc "linh" ("một trăm linh năm"),
 * "mười"/"mươi", "mốt" (21, 31…), "lăm" (15, 25…). Chữ số 4 ở hàng đơn vị đọc "bốn".
 */
final class VietnameseMoneyWords
{
    private const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

    /** Đơn vị theo nhóm 3 chữ số, từ phải sang trái. */
    private const SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

    /** "1245000" → "Một triệu hai trăm bốn mươi lăm nghìn đồng". Số âm đọc theo trị tuyệt đối. */
    public static function format(int $amount): string
    {
        $words = self::read(abs($amount));

        return mb_strtoupper(mb_substr($words, 0, 1)).mb_substr($words, 1).' đồng';
    }

    /** Phần chữ, viết thường, không kèm "đồng". */
    public static function read(int $number): string
    {
        if ($number === 0) {
            return 'không';
        }

        // Tách nhóm 3 chữ số, nhóm 0 là hàng đơn vị.
        $groups = [];
        while ($number > 0) {
            $groups[] = $number % 1000;
            $number = intdiv($number, 1000);
        }

        $parts = [];
        $leading = count($groups) - 1;
        for ($i = $leading; $i >= 0; $i--) {
            if ($groups[$i] === 0) {
                continue;
            }
            $parts[] = trim(self::readGroup($groups[$i], $i === $leading).' '.self::SCALES[$i]);
        }

        return implode(' ', $parts);
    }

    /** Đọc 1 nhóm 0..999. Nhóm đứng đầu bỏ "không trăm"/"linh" thừa ở đầu. */
    private static function readGroup(int $group, bool $isLeading): string
    {
        $hundreds = intdiv($group, 100);
        $tens = intdiv($group % 100, 10);
        $units = $group % 10;

        $words = [];

        if ($hundreds > 0 || ! $isLeading) {
            $words[] = self::DIGITS[$hundreds].' trăm';
        }

        if ($tens === 0) {
            if ($units > 0 && ($hundreds > 0 || ! $isLeading)) {
                $words[] = 'linh';
            }
        } elseif ($tens === 1) {
            $words[] = 'mười';
        } else {
            $words[] = self::DIGITS[$tens].' mươi';
        }

        if ($units > 0) {
            $words[] = match (true) {
                $units === 1 && $tens >= 2 => 'mốt',
                $units === 5 && $tens >= 1 => 'lăm',
                default => self::DIGITS[$units],
            };
        }

        return implode(' ', $words);
    }
}
