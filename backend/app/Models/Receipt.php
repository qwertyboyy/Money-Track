<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['user_id', 'photo_path', 'extracted', 'transaction_id'])]
#[Hidden(['photo_path'])]
class Receipt extends Model
{
    use HasFactory;

    protected function casts(): array
    {
        return ['extracted' => 'array'];
    }
}
