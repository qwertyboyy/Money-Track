<?php

use App\Services\RecurringService;
use App\Services\SubscriptionService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('nara:recurring', function (RecurringService $recurring) {
    $recurring->sync();
    $this->info('Jadwal berulang diperbarui.');
})->purpose('Generate due transactions and the next 90 days of tasks');

Schedule::command('nara:recurring')->hourly()->withoutOverlapping();

Artisan::command('nara:subscriptions', function (SubscriptionService $subscriptions) {
    $subscriptions->sync();
    $this->info('Status langganan diperbarui.');
})->purpose('Recheck subscription renewals, cancellations, refunds, and expiry');

Schedule::command('nara:subscriptions')->everyFifteenMinutes()
    ->when(fn (): bool => config('nara.monetization_enabled'))->withoutOverlapping();
