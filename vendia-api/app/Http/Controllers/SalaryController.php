<?php

namespace App\Http\Controllers;

use App\Models\SalaryRecord;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SalaryController extends Controller
{
    public function employees(Request $request)
    {
        $query = User::query()
            ->where('role', 'technician')
            ->orderBy('id');

        if ($request->boolean('active_only')) {
            // Placeholder if an is_active flag is added later.
        }

        return $query->get([
            'id',
            'name',
            'first_name',
            'last_name',
            'role',
            'position',
            'id_card',
            'base_salary',
            'start_date',
        ]);
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'period' => 'sometimes|date',
            'user_id' => 'sometimes|integer|exists:users,id',
            'start_date' => 'sometimes|date',
            'end_date' => 'sometimes|date',
        ]);

        $query = SalaryRecord::query()->with('user');

        if (isset($validated['period'])) {
            $period = Carbon::parse($validated['period'])->startOfMonth();
            $query->whereYear('period', $period->year)
                ->whereMonth('period', $period->month);
        }

        if (isset($validated['start_date']) || isset($validated['end_date'])) {
            if (isset($validated['start_date'])) {
                $query->whereDate('period', '>=', $validated['start_date']);
            }
            if (isset($validated['end_date'])) {
                $query->whereDate('period', '<=', $validated['end_date']);
            }
        }

        if (isset($validated['user_id'])) {
            $query->where('user_id', $validated['user_id']);
        }

        return $query->orderBy('period', 'desc')->orderBy('user_id')->get();
    }

    public function show(SalaryRecord $salaryRecord)
    {
        return $salaryRecord->load('user');
    }

    public function store(Request $request)
    {
        $validated = $request->validate($this->rules());

        $validated['period'] = Carbon::parse($validated['period'])->startOfMonth()->toDateString();

        $existing = SalaryRecord::where('user_id', $validated['user_id'])
            ->where('period', $validated['period'])
            ->first();

        if ($existing) {
            return response()->json([
                'message' => 'มีบันทึกเงินเดือนของพนักงานคนนี้ในเดือนนี้อยู่แล้ว',
                'errors' => ['user_id' => ['มีบันทึกเงินเดือนในเดือนนี้อยู่แล้ว']],
            ], 422);
        }

        $record = SalaryRecord::create($validated);

        return response()->json($record->load('user'), 201);
    }

    public function update(Request $request, SalaryRecord $salaryRecord)
    {
        $validated = $request->validate($this->rules($salaryRecord->id));

        if (isset($validated['period'])) {
            $validated['period'] = Carbon::parse($validated['period'])->startOfMonth()->toDateString();
        }

        $salaryRecord->update($validated);

        return response()->json($salaryRecord->load('user'));
    }

    public function destroy(SalaryRecord $salaryRecord)
    {
        $salaryRecord->delete();
        return response()->noContent();
    }

    private function rules(?int $ignoreId = null): array
    {
        return [
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'period' => ['required', 'date'],
            'base_salary' => 'sometimes|numeric|min:0',
            'allowance' => 'sometimes|numeric|min:0',
            'overtime' => 'sometimes|numeric|min:0',
            'other_income' => 'sometimes|numeric|min:0',
            'social_security' => 'sometimes|numeric|min:0',
            'insurance' => 'sometimes|numeric|min:0',
            'tax' => 'sometimes|numeric|min:0',
            'other_deduction' => 'sometimes|numeric|min:0',
            'notes' => 'sometimes|nullable|string',
        ];
    }
}
