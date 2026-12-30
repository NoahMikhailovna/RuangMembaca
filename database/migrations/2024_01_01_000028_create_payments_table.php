<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // penulis = aktivasi penulis Rp25.000, donasi = donasi bebas Saweria.
            $table->string('type')->index();
            $table->unsignedBigInteger('amount');
            // pending | awaiting_verification | paid | failed | expired
            $table->string('status')->default('pending')->index();
            $table->string('gateway')->default('saweria');
            // Kode unik yang ditulis user di pesan donasi Saweria (mis. RM-ABC123).
            $table->string('order_id')->nullable()->unique();
            // ID donasi dari payload webhook Saweria (untuk idempotency).
            $table->string('external_id')->nullable()->unique();
            $table->json('payload')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
