<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('teacher_invite_tokens', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->string('label')->nullable();
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('max_uses')->nullable(); // null = unlimited uses
            $table->unsignedInteger('uses_count')->default(0);
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('teacher_request_status', 20)->nullable()->after('role')->index(); // pending, approved, rejected
            $table->string('teacher_request_note', 500)->nullable()->after('teacher_request_status');
            $table->timestamp('teacher_requested_at')->nullable()->after('teacher_request_note');
            $table->timestamp('teacher_reviewed_at')->nullable()->after('teacher_requested_at');
            $table->foreignId('teacher_invite_token_id')
                ->nullable()
                ->after('teacher_reviewed_at')
                ->constrained('teacher_invite_tokens')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('teacher_invite_token_id');
            $table->dropColumn([
                'teacher_request_status',
                'teacher_request_note',
                'teacher_requested_at',
                'teacher_reviewed_at',
            ]);
        });

        Schema::dropIfExists('teacher_invite_tokens');
    }
};
