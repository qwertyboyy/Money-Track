<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'period_start', 'kind', 'funding', 'status'])]
class AiUsage extends Model
{
    use HasFactory;
}
