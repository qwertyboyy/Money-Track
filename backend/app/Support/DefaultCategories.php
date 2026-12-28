<?php

namespace App\Support;

class DefaultCategories
{
    /** @return list<array{type: string, name: string}> */
    public static function all(): array
    {
        return collect([
            'expense' => ['Makanan', 'Transportasi', 'Tagihan', 'Belanja', 'Hiburan', 'Kesehatan', 'Pendidikan', 'Lainnya'],
            'income' => ['Gaji', 'Freelance', 'Bisnis', 'Bonus', 'Lainnya'],
        ])->flatMap(fn (array $names, string $type): array => collect($names)
            ->map(fn (string $name): array => ['type' => $type, 'name' => $name])
            ->all())
            ->values()
            ->all();
    }
}
