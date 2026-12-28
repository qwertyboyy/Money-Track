<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'kind', 'frequency', 'payload', 'next_date', 'end_date', 'anchor_day', 'timezone', 'active'])]
class RecurringSchedule extends Model
{
    protected function casts(): array
    {
        return ['payload' => 'array', 'next_date' => 'immutable_date', 'end_date' => 'immutable_date', 'active' => 'boolean'];
    }
}
