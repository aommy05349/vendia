<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('id_card', 50)->nullable()->after('line_id');
            $table->string('position')->nullable()->after('id_card');
            $table->decimal('base_salary', 12, 2)->nullable()->after('position');
            $table->date('start_date')->nullable()->after('base_salary');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['id_card', 'position', 'base_salary', 'start_date']);
        });
    }
};
