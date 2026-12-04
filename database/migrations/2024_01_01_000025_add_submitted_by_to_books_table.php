<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->foreignId('submitted_by')->nullable()->after('author_id')
                ->constrained('users')->nullOnDelete();
            $table->index('status');
        });

        // Perluas enum status: karya kiriman penulis memakai 'pending' & 'rejected'.
        // Baris lama tidak berubah (default tetap 'published').
        if (DB::connection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE `books` MODIFY `status` ENUM('published', 'draft', 'pending', 'rejected') NOT NULL DEFAULT 'published'");
        } else {
            Schema::table('books', function (Blueprint $table) {
                $table->string('status', 20)->default('published')->change();
            });
        }
    }

    public function down(): void
    {
        if (DB::connection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE `books` MODIFY `status` ENUM('published', 'draft') NOT NULL DEFAULT 'published'");
        }

        Schema::table('books', function (Blueprint $table) {
            $table->dropConstrainedForeignId('submitted_by');
            $table->dropIndex(['status']);
        });
    }
};
