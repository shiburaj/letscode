<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('judge_languages', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('judge0_id')->unique();
            $table->string('name');
            $table->string('monaco_language', 50)->nullable();
            $table->text('default_template')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('judge_languages');
    }
};
