<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinancialSettingsController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'opening_balance' => ['required', 'numeric', 'between:-9999999999999.99,9999999999999.99', 'decimal:0,2'],
            'next_income_date' => ['nullable', 'date_format:Y-m-d', 'after:today', 'before_or_equal:'.today()->addYear()->toDateString()],
        ]);
        $request->user()->forceFill($data)->save();

        return ApiResponse::success(message: 'Saldo awal dan tanggal pemasukan diperbarui.');
    }
}
