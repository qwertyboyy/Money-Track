<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AiToolService
{
    public function __construct(private FinancialService $financial) {}

    /** @return list<array<string, mixed>> */
    public function declarations(): array
    {
        $string = ['type' => 'STRING'];
        $dates = ['date_from' => $string + ['description' => 'YYYY-MM-DD, awal periode'], 'date_to' => $string + ['description' => 'YYYY-MM-DD, akhir periode']];
        $definitions = [
            ['get_financial_summary', 'Ringkasan keuangan. Tanpa tanggal memakai bulan ini.', $dates, []],
            ['get_expenses_by_category', 'Total pengeluaran per kategori pada periode, default bulan ini.', $dates, []],
            ['get_transactions', 'Daftar transaksi periode, default bulan ini, maksimal 30 beserta total jumlah data.', $dates, []],
            ['get_debts', 'Daftar hutang dan piutang belum lunas, maksimal 30 beserta total jumlah data.', [], []],
            ['get_tasks', 'Daftar tugas maksimal 30 beserta total jumlah data.', ['view' => $string + ['enum' => ['all', 'today', 'overdue']]], []],
            ['get_productivity_summary', 'Jumlah tugas menurut status dan tugas terlambat.', [], []],
            ['get_categories', 'Kategori pemasukan dan pengeluaran yang tersedia untuk pengguna.', [], []],
            ['create_transaction', 'Hanya usulkan SATU transaksi untuk konfirmasi pengguna. Tidak menyimpan transaksi.', [
                'type' => $string + ['enum' => ['income', 'expense']],
                'amount' => ['type' => 'NUMBER', 'description' => 'Nominal rupiah, harus lebih dari nol'],
                'category' => $string + ['description' => 'Nama kategori dari get_categories, sesuai tipe'],
                'description' => $string,
                'transaction_date' => $string + ['description' => 'YYYY-MM-DD'],
            ], ['type', 'amount', 'category', 'transaction_date']],
            ['create_debt', 'Hanya usulkan SATU catatan hutang atau piutang untuk konfirmasi pengguna. Tidak menyimpan data.', [
                'person_name' => $string + ['description' => 'Nama orang atau pihak terkait'],
                'type' => $string + ['enum' => ['debt', 'receivable'], 'description' => 'debt: pengguna berhutang; receivable: orang lain berhutang kepada pengguna'],
                'amount' => ['type' => 'NUMBER', 'description' => 'Nominal rupiah, harus lebih dari nol'],
                'description' => $string,
                'due_date' => $string + ['description' => 'YYYY-MM-DD; hilangkan jika tanpa jatuh tempo'],
            ], ['person_name', 'type', 'amount']],
            ['create_task', 'Hanya usulkan SATU tugas baru untuk konfirmasi pengguna. Tidak menyimpan tugas.', [
                'title' => $string,
                'description' => $string,
                'priority' => $string + ['enum' => ['low', 'medium', 'high']],
                'deadline' => $string + ['description' => 'YYYY-MM-DD; hilangkan jika tanpa deadline'],
            ], ['title']],
        ];

        return array_map(function (array $definition): array {
            [$name, $description, $properties, $required] = $definition;
            $tool = ['name' => $name, 'description' => $description];
            if ($properties !== []) {
                $tool['parameters'] = ['type' => 'OBJECT', 'properties' => $properties];
                if ($required !== []) {
                    $tool['parameters']['required'] = $required;
                }
            }

            return $tool;
        }, $definitions);
    }

    /** @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public function read(User $user, string $name, array $args): array
    {
        $dateTools = ['get_financial_summary', 'get_expenses_by_category', 'get_transactions'];
        $rules = in_array($name, $dateTools, true) ? [
            'date_from' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'required', 'date_format:Y-m-d', 'after_or_equal:date_from'],
        ] : ($name === 'get_tasks' ? ['view' => ['sometimes', Rule::in(['all', 'today', 'overdue'])]] : []);
        if (array_diff(array_keys($args), array_keys($rules))) {
            throw ValidationException::withMessages(['tool' => 'Parameter tool tidak dikenal.']);
        }
        if (in_array($name, $dateTools, true)) {
            $args += [
                'date_from' => now(config('services.gemini.timezone'))->startOfMonth()->toDateString(),
                'date_to' => now(config('services.gemini.timezone'))->endOfMonth()->toDateString(),
            ];
        }
        $args = Validator::make($args, $rules)->validate();

        return match ($name) {
            'get_financial_summary' => $this->financial->summary($user, $args['date_from'], $args['date_to']),
            'get_expenses_by_category' => [
                'period' => $args,
                'items' => $user->transactions()->where('type', 'expense')
                    ->whereBetween('transaction_date', [$args['date_from'], $args['date_to']])
                    ->selectRaw('category, SUM(amount) as total')->groupBy('category')
                    ->orderByDesc('total')->orderBy('category')->get()->toArray(),
            ],
            'get_transactions' => $this->rows($user->transactions()
                ->whereBetween('transaction_date', [$args['date_from'], $args['date_to']])
                ->orderByDesc('transaction_date')->orderByDesc('id'), ['id', 'type', 'amount', 'category', 'description', 'transaction_date']),
            'get_debts' => $this->rows($user->debts()->where('status', 'pending')->orderBy('due_date')->orderBy('id'),
                ['id', 'person_name', 'type', 'amount', 'due_date', 'status']),
            'get_tasks' => $this->rows($user->tasks()
                ->when(($args['view'] ?? '') === 'today', fn ($query) => $query->active()->dueToday())
                ->when(($args['view'] ?? '') === 'overdue', fn ($query) => $query->overdue())
                ->orderBy('deadline')->orderBy('id'),
                ['id', 'title', 'priority', 'status', 'progress', 'deadline']),
            'get_productivity_summary' => [
                'by_status' => $user->tasks()->selectRaw('status, COUNT(*) as total')->groupBy('status')->orderBy('status')->get()->toArray(),
                'overdue' => $user->tasks()->overdue()->count(),
            ],
            'get_categories' => ['items' => $user->categories()->orderBy('type')->orderBy('name')->get(['type', 'name'])->toArray()],
            default => throw ValidationException::withMessages(['tool' => 'Tool AI tidak didukung.']),
        };
    }

    /** @param list<string> $columns
     * @return array<string, mixed>
     */
    private function rows(HasMany $query, array $columns): array
    {
        $total = (clone $query)->count();

        return ['items' => $query->limit(30)->get($columns)->toArray(), 'total' => $total, 'truncated' => $total > 30];
    }
}
