<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'provider', 'product_id', 'purchase_token', 'token_hash', 'state', 'expires_at', 'verified_at'])]
#[Hidden(['purchase_token', 'token_hash'])]
class Subscription extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return ['purchase_token' => 'encrypted', 'expires_at' => 'immutable_datetime', 'verified_at' => 'immutable_datetime'];
    }

    public function active(): bool
    {
        return in_array($this->state, ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'], true)
            && $this->expires_at?->isFuture();
    }
}
