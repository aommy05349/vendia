<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SalaryRecord extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'period',
        'base_salary',
        'allowance',
        'overtime',
        'other_income',
        'social_security',
        'insurance',
        'tax',
        'other_deduction',
        'notes',
    ];

    protected $appends = ['total_income', 'total_deduction', 'net_salary'];

    protected function casts(): array
    {
        return [
            'period' => 'date',
            'base_salary' => 'decimal:2',
            'allowance' => 'decimal:2',
            'overtime' => 'decimal:2',
            'other_income' => 'decimal:2',
            'social_security' => 'decimal:2',
            'insurance' => 'decimal:2',
            'tax' => 'decimal:2',
            'other_deduction' => 'decimal:2',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function getTotalIncomeAttribute(): float
    {
        return (float) $this->base_salary
            + (float) $this->allowance
            + (float) $this->overtime
            + (float) $this->other_income;
    }

    public function getTotalDeductionAttribute(): float
    {
        return (float) $this->social_security
            + (float) $this->insurance
            + (float) $this->tax
            + (float) $this->other_deduction;
    }

    public function getNetSalaryAttribute(): float
    {
        return $this->total_income - $this->total_deduction;
    }
}
