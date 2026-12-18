<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('submission_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('submission_id')->constrained('submissions')->cascadeOnDelete();
            $table->foreignId('test_case_id')->nullable()->constrained('test_cases')->nullOnDelete();
            $table->string('judge0_token', 100)->nullable()->index();
            $table->unsignedInteger('judge0_status_id')->nullable();
            $table->string('status_description', 100)->nullable();
            $table->longText('stdout')->nullable();
            $table->longText('stderr')->nullable();
            $table->longText('compile_output')->nullable();
            $table->decimal('time_sec', 8, 4)->nullable();
            $table->unsignedInteger('memory_kb')->nullable();
            $table->boolean('passed')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('submission_results');
    }
};
