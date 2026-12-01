<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, HasApiTokens;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'username',
        'first_name',
        'last_name',
        'email',
        'password',
        'role',
        'image',
        'phone',
        'address',
        'tax_id',
        'company_name',
        'line_id',
        'id_card',
        'position',
        'base_salary',
        'start_date',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'base_salary' => 'decimal:2',
            'start_date' => 'date',
        ];
    }

    public function locations()
    {
        return $this->hasMany(CustomerLocation::class);
    }

    public function appointments()
    {
        // For customer
        return $this->hasMany(Appointment::class, 'customer_id');
    }

    public function assignedAppointments()
    {
        // For technician
        return $this->belongsToMany(Appointment::class, 'appointment_assignees')
                    ->withPivot('is_lead')
                    ->withTimestamps();
    }

    public function salaryRecords()
    {
        return $this->hasMany(SalaryRecord::class);
    }
}
