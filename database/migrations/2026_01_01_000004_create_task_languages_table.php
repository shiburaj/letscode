<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('task_languages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->foreignId('judge_language_id')->constrained('judge_languages')->cascadeOnDelete();
            $table->longText('starter_code')->nullable();
            $table->timestamps();

            $table->unique(['task_id', 'judge_language_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_languages');
    }
};
