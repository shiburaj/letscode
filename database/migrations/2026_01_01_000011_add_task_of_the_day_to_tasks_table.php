<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->boolean('is_task_of_the_day')->default(false)->index()->after('is_published');
            $table->timestamp('task_of_the_day_at')->nullable()->after('is_task_of_the_day');
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['is_task_of_the_day']);
            $table->dropColumn(['is_task_of_the_day', 'task_of_the_day_at']);
        });
    }
};
