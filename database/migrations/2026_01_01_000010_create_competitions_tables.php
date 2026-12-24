<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('competitions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('classroom_id')->nullable()->constrained('classrooms')->nullOnDelete();
            $table->string('title');
            $table->string('slug')->unique();
            $table->longText('description')->nullable();
            $table->string('visibility', 20)->default('public')->index();
            $table->string('join_code', 12)->nullable()->unique();
            $table->string('scoring_mode', 20)->default('points'); // points | icpc
            $table->unsignedInteger('penalty_minutes')->default(20);
            $table->unsignedInteger('freeze_leaderboard_minutes')->nullable();
            $table->timestamp('starts_at')->index();
            $table->timestamp('ends_at')->index();
            $table->boolean('is_published')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('competition_task', function (Blueprint $table) {
            $table->id();
            $table->foreignId('competition_id')->constrained('competitions')->cascadeOnDelete();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->string('label', 10)->default('A');
            $table->unsignedInteger('points_override')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->unique(['competition_id', 'task_id']);
        });

        Schema::create('competition_participants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('competition_id')->constrained('competitions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('joined_at')->useCurrent();
            $table->timestamps();

            $table->unique(['competition_id', 'user_id']);
        });

        Schema::create('competition_task_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('competition_id')->constrained('competitions')->cascadeOnDelete();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('first_submitted_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->unsignedInteger('time_taken_seconds')->nullable();
            $table->unsignedInteger('task_elapsed_seconds')->nullable();
            $table->unsignedInteger('best_score')->default(0);
            $table->unsignedInteger('max_score')->default(0);
            $table->unsignedInteger('attempts_count')->default(0);
            $table->unsignedInteger('wrong_attempts_count')->default(0);
            $table->boolean('is_solved')->default(false);
            $table->timestamps();

            $table->unique(['competition_id', 'task_id', 'user_id'], 'comp_task_user_unique');
        });

        Schema::table('submissions', function (Blueprint $table) {
            $table->foreignId('competition_id')
                ->nullable()
                ->after('task_id')
                ->constrained('competitions')
                ->nullOnDelete();

            $table->index(['competition_id', 'task_id', 'user_id'], 'sub_comp_task_user_idx');
        });
    }

    public function down(): void
    {
        Schema::table('submissions', function (Blueprint $table) {
            $table->dropIndex('sub_comp_task_user_idx');
            $table->dropConstrainedForeignId('competition_id');
        });

        Schema::dropIfExists('competition_task_progress');
        Schema::dropIfExists('competition_participants');
        Schema::dropIfExists('competition_task');
        Schema::dropIfExists('competitions');
    }
};
