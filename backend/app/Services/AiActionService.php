<?php

namespace App\Services;

use App\Http\Requests\Finance\StoreDebtRequest;
use App\Http\Requests\Finance\StoreTransactionRequest;
use App\Http\Requests\Tasks\StoreTaskRequest;
use App\Models\AiMessage;
use App\Models\Debt;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class AiActionService
{
    public function __construct(private TaskService $tasks) {}

    /** @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function proposal(User $user, string $name, array $data): array
    {
        if ($name === 'create_transaction') {
            $request = StoreTransactionRequest::create('/', 'POST', $data);
            $request->setUserResolver(fn () => $user);
            $rules = $request->rules();
            $rules['amount'][] = 'max:9999999999999.99';
            $rules['transaction_date'] = ['required', 'date_format:Y-m-d'];
            Gate::forUser($user)->authorize('create', Transaction::class);
        } elseif ($name === 'create_debt') {
            $request = StoreDebtRequest::create('/', 'POST', $data);
            $request->setUserResolver(fn () => $user);
            $rules = $request->rules();
            $rules['amount'][] = 'max:9999999999999.99';
            $rules['due_date'] = ['nullable', 'date_format:Y-m-d'];
            Gate::forUser($user)->authorize('create', Debt::class);
        } elseif ($name === 'create_task') {
            $data = array_merge($data, ['status' => 'TODO', 'progress' => 0]);
            $data['priority'] ??= 'medium';
            $rules = (new StoreTaskRequest)->rules();
            $rules['deadline'] = ['nullable', 'date_format:Y-m-d'];
            Gate::forUser($user)->authorize('create', Task::class);
        } else {
            throw ValidationException::withMessages(['action' => 'Aksi AI tidak didukung.']);
        }

        if (array_diff(array_keys($data), array_keys($rules))) {
            throw ValidationException::withMessages(['action' => 'Parameter aksi AI tidak dikenal.']);
        }

        return ['name' => $name, 'data' => Validator::make($data, $rules)->validate(), 'status' => 'pending', 'result' => null];
    }

    public function confirm(User $user, int $messageId, bool $confirmed): AiMessage
    {
        return DB::transaction(function () use ($user, $messageId, $confirmed): AiMessage {
            $message = AiMessage::whereHas('conversation', fn ($query) => $query->where('user_id', $user->id))
                ->where('role', 'assistant')->lockForUpdate()->findOrFail($messageId);
            $metadata = $message->metadata ?? [];
            $action = $metadata['action'] ?? null;
            if (! is_array($action)) {
                throw ValidationException::withMessages(['action' => 'Pesan ini tidak memiliki aksi untuk dikonfirmasi.']);
            }
            if ($action['status'] !== 'pending') {
                return $message;
            }
            if (! $confirmed) {
                $action['status'] = 'cancelled';
            } else {
                $validated = $this->proposal($user, $action['name'], $action['data']);
                $record = match ($action['name']) {
                    'create_transaction' => $user->transactions()->create($validated['data']),
                    'create_debt' => $user->debts()->create($validated['data']),
                    'create_task' => $this->tasks->create($user, $validated['data']),
                };
                $action['status'] = 'confirmed';
                $action['result'] = ['id' => $record->id];
            }
            $metadata['action'] = $action;
            $message->update(['metadata' => $metadata]);
            $message->conversation()->touch();

            return $message;
        });
    }
}
