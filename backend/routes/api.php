<?php

use App\Http\Controllers\Api\AccountPinController;
use App\Http\Controllers\Api\AdRewardController;
use App\Http\Controllers\Api\AiActionController;
use App\Http\Controllers\Api\AiChatController;
use App\Http\Controllers\Api\AiConversationController;
use App\Http\Controllers\Api\AiCreditController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CompletedTaskController;
use App\Http\Controllers\Api\DebtController;
use App\Http\Controllers\Api\FinancialCategoryController;
use App\Http\Controllers\Api\FinancialSettingsController;
use App\Http\Controllers\Api\FinancialSummaryController;
use App\Http\Controllers\Api\GoogleAuthController;
use App\Http\Controllers\Api\OverdueTaskController;
use App\Http\Controllers\Api\PlaceholderController;
use App\Http\Controllers\Api\ProfilePhotoController;
use App\Http\Controllers\Api\ReceiptController;
use App\Http\Controllers\Api\RecurringScheduleController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\TaskLogController;
use App\Http\Controllers\Api\TaskProgressController;
use App\Http\Controllers\Api\TodayTaskController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Middleware\RequireAccountPin;
use App\Http\Middleware\RequireMonetization;
use Illuminate\Support\Facades\Route;

Route::get('/ads/reward/callback', [AdRewardController::class, 'callback'])->middleware([RequireMonetization::class, 'throttle:120,1']);

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/auth/google/start', [GoogleAuthController::class, 'start'])->middleware('throttle:10,1');
Route::get('/auth/google/callback', [GoogleAuthController::class, 'callback'])->middleware('throttle:20,1');
Route::post('/auth/google/exchange', [GoogleAuthController::class, 'exchange'])->middleware('throttle:10,1');
Route::get('/profile/photos/{filename}', [ProfilePhotoController::class, 'show'])
    ->where('filename', '[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)')
    ->name('profile.photo.show');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', [AuthController::class, 'user']);
    Route::get('/account/pin', [AccountPinController::class, 'show']);
    Route::put('/account/pin', [AccountPinController::class, 'store'])->middleware('throttle:30,1');
    Route::post('/account/pin/verify', [AccountPinController::class, 'verify'])->middleware('throttle:30,1');
    Route::post('/account/pin/reset', [AccountPinController::class, 'reset'])->middleware('throttle:5,1');
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware(RequireAccountPin::class)->group(function (): void {
        Route::post('/profile/photo', [ProfilePhotoController::class, 'store'])->middleware('throttle:10,1');
        Route::delete('/profile/photo', [ProfilePhotoController::class, 'destroy']);

        Route::get('/dashboard', PlaceholderController::class);

        Route::get('/bills', [BillController::class, 'index']);
        Route::post('/bills', [BillController::class, 'store']);
        Route::get('/bills/{bill}', [BillController::class, 'show'])->whereNumber('bill');
        Route::put('/bills/{bill}', [BillController::class, 'update'])->whereNumber('bill');
        Route::post('/bills/{bill}/pay', [BillController::class, 'pay'])->whereNumber('bill');

        Route::get('/transactions', [TransactionController::class, 'index']);
        Route::post('/transactions', [TransactionController::class, 'store']);
        Route::get('/transactions/{transaction}', [TransactionController::class, 'show']);
        Route::put('/transactions/{transaction}', [TransactionController::class, 'update']);
        Route::delete('/transactions/{transaction}', [TransactionController::class, 'destroy']);
        Route::get('/financial/summary', FinancialSummaryController::class);
        Route::put('/financial/settings', [FinancialSettingsController::class, 'update']);
        Route::get('/recurring-schedules', [RecurringScheduleController::class, 'index']);
        Route::delete('/recurring-schedules/{schedule}', [RecurringScheduleController::class, 'destroy']);
        Route::get('/financial/categories', FinancialCategoryController::class);

        Route::get('/debts', [DebtController::class, 'index']);
        Route::post('/debts', [DebtController::class, 'store']);
        Route::put('/debts/{debt}', [DebtController::class, 'update']);
        Route::post('/debts/{debt}/pay', [DebtController::class, 'pay']);

        Route::get('/tasks', [TaskController::class, 'index']);
        Route::post('/tasks', [TaskController::class, 'store']);
        Route::get('/tasks/today', TodayTaskController::class);
        Route::get('/tasks/overdue', OverdueTaskController::class);
        Route::get('/tasks/{task}', [TaskController::class, 'show']);
        Route::put('/tasks/{task}', [TaskController::class, 'update']);
        Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
        Route::get('/tasks/{task}/logs', TaskLogController::class);
        Route::post('/tasks/{task}/complete', CompletedTaskController::class);
        Route::post('/tasks/{task}/progress', TaskProgressController::class);

        Route::middleware(RequireMonetization::class)->group(function (): void {
            Route::get('/ai/credits', AiCreditController::class);
            Route::get('/billing', [BillingController::class, 'show']);
            Route::post('/billing/google/verify', [BillingController::class, 'store'])->middleware('throttle:10,1');
            Route::post('/ads/rewards', [AdRewardController::class, 'store'])->middleware('throttle:10,1');
            Route::get('/ads/rewards/{reward}', [AdRewardController::class, 'show'])->whereUuid('reward');
        });

        Route::post('/receipts/scan', [ReceiptController::class, 'store'])->middleware('throttle:5,1');
        Route::get('/receipts/{receipt}', [ReceiptController::class, 'show'])->whereNumber('receipt');
        Route::get('/receipts/{receipt}/photo', [ReceiptController::class, 'photo'])->whereNumber('receipt');
        Route::post('/receipts/{receipt}/confirm', [ReceiptController::class, 'confirm'])->whereNumber('receipt')->middleware('throttle:10,1');

        Route::post('/ai/chat', AiChatController::class)->middleware('throttle:10,1');
        Route::get('/ai/conversations', [AiConversationController::class, 'index']);
        Route::get('/ai/conversations/{conversation}', [AiConversationController::class, 'show'])->whereNumber('conversation');
        Route::delete('/ai/conversations/{conversation}', [AiConversationController::class, 'destroy'])->whereNumber('conversation');
        Route::post('/ai/messages/{message}/confirm', AiActionController::class)->whereNumber('message');
    });
});
