<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Dukungan jenis konten (Buku / Artikel / Zine) di tabel books:
 * kolom type + metadata lisensi, sumber, dan jurnal untuk batch
 * KontenBaru (100 buku 2000+, 152 artikel jurnal OA, 78 zine).
 * Semua kolom baru nullable / ber-default sehingga 71 buku existing
 * tidak berubah perilaku (otomatis type 'book').
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->string('type', 20)->default('book')->index()->after('author_id');
            $table->text('license')->nullable()->after('language');
            $table->string('license_tier', 20)->nullable()->after('license');
            $table->string('source_name')->nullable()->after('license_tier');
            $table->string('source_url', 1000)->nullable()->after('source_name');
            $table->string('journal_name')->nullable()->after('source_url');
            $table->string('journal_volume', 50)->nullable()->after('journal_name');
            $table->string('journal_issue', 50)->nullable()->after('journal_volume');
        });
    }

    public function down(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->dropColumn([
                'type', 'license', 'license_tier', 'source_name', 'source_url',
                'journal_name', 'journal_volume', 'journal_issue',
            ]);
        });
    }
};
