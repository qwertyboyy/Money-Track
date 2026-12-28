<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'period_start', 'credits', 'transaction_id', 'credited_at', 'expires_at'])]
class AdReward extends Model
{
    use HasFactory, HasUuids;

    protected function casts(): array
    {
        return ['expires_at' => 'immutable_datetime', 'credited_at' => 'immutable_datetime', 'credits' => 'integer'];
    }
}
