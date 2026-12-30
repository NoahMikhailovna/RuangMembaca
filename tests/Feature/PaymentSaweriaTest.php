<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentSaweriaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.saweria.username' => 'ruangmembaca',
            'services.saweria.stream_key' => null,
        ]);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'version' => '2022.01',
            'id' => 'donasi-'.uniqid(),
            'amount_raw' => 25000,
            'donator_name' => 'Pembaca Baik',
            'donator_email' => 'donatur@example.com',
            'message' => 'Semangat!',
        ], $overrides);
    }

    public function test_buat_tagihan_penulis_membuat_kode_unik_dan_tidak_dobel(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post(route('payments.author.store'))
            ->assertRedirect(route('payments.index'));
        $this->actingAs($user)->post(route('payments.author.store'));

        $this->assertSame(1, $user->payments()->count());
        $payment = $user->payments()->first();
        $this->assertSame(Payment::STATUS_PENDING, $payment->status);
        $this->assertSame(25000, $payment->amount);
        $this->assertMatchesRegularExpression('/^RM-[A-Z0-9]{6}$/', $payment->order_id);
    }

    public function test_webhook_dengan_kode_di_pesan_melunasi_dan_mengaktifkan_penulis(): void
    {
        $user = User::factory()->create();
        $payment = Payment::factory()->create(['user_id' => $user->id]);

        $payload = $this->payload([
            'message' => 'Pembayaran aktivasi penulis, kode '.$payment->order_id,
        ]);

        $this->postJson(route('webhooks.saweria'), $payload)->assertOk();

        $payment->refresh();
        $this->assertSame(Payment::STATUS_PAID, $payment->status);
        $this->assertNotNull($payment->paid_at);
        $this->assertSame($payload['id'], $payment->external_id);
        $this->assertTrue($user->fresh()->isAuthor());

        // Webhook yang sama dikirim ulang: tidak tercatat dua kali.
        $this->postJson(route('webhooks.saweria'), $payload)->assertOk();
        $this->assertSame(1, Payment::count());
    }

    public function test_webhook_cocok_dari_email_donatur_tanpa_kode(): void
    {
        $user = User::factory()->create(['email' => 'penulis@example.com']);
        $payment = Payment::factory()->create(['user_id' => $user->id]);

        $this->postJson(route('webhooks.saweria'), $this->payload([
            'donator_email' => 'penulis@example.com',
            'message' => 'buat jadi penulis',
        ]))->assertOk();

        $this->assertSame(Payment::STATUS_PAID, $payment->fresh()->status);
        $this->assertTrue($user->fresh()->isAuthor());
    }

    public function test_donasi_di_bawah_25rb_tidak_melunasi_penulis(): void
    {
        $user = User::factory()->create();
        $payment = Payment::factory()->create(['user_id' => $user->id]);

        $this->postJson(route('webhooks.saweria'), $this->payload([
            'amount_raw' => 10000,
            'message' => 'kode '.$payment->order_id,
        ]))->assertOk();

        $this->assertSame(Payment::STATUS_PENDING, $payment->fresh()->status);
        $this->assertFalse($user->fresh()->isAuthor());
        $this->assertDatabaseHas('payments', ['type' => Payment::TYPE_DONASI, 'amount' => 10000]);
    }

    public function test_donasi_biasa_tercatat_dan_idempotent(): void
    {
        $user = User::factory()->create(['email' => 'donatur@example.com']);
        $payload = $this->payload(['amount_raw' => 50000]);

        $this->postJson(route('webhooks.saweria'), $payload)->assertOk();
        $this->postJson(route('webhooks.saweria'), $payload)->assertOk();

        $this->assertSame(1, Payment::count());
        $this->assertDatabaseHas('payments', [
            'user_id' => $user->id,
            'type' => Payment::TYPE_DONASI,
            'amount' => 50000,
            'status' => Payment::STATUS_PAID,
        ]);
    }

    public function test_signature_invalid_ditolak_bila_stream_key_terisi(): void
    {
        config(['services.saweria.stream_key' => 'stream-key-rahasia']);
        $payload = $this->payload();

        $this->postJson(route('webhooks.saweria'), $payload, [
            'Saweria-Callback-Signature' => 'signature-ngawur',
        ])->assertForbidden();
        $this->assertSame(0, Payment::count());

        $signature = hash_hmac('sha256', implode('', [
            $payload['version'],
            $payload['id'],
            (string) $payload['amount_raw'],
            $payload['donator_name'],
            $payload['donator_email'],
        ]), 'stream-key-rahasia');

        $this->postJson(route('webhooks.saweria'), $payload, [
            'Saweria-Callback-Signature' => $signature,
        ])->assertOk();
        $this->assertSame(1, Payment::count());
    }

    public function test_mode_simulasi_saat_username_saweria_kosong(): void
    {
        config(['services.saweria.username' => null]);
        $user = User::factory()->create();
        $payment = Payment::factory()->create(['user_id' => $user->id]);

        $this->actingAs($user)
            ->post(route('payments.simulate', $payment))
            ->assertRedirect();

        $this->assertSame(Payment::STATUS_PAID, $payment->fresh()->status);
        $this->assertTrue($user->fresh()->isAuthor());
    }

    public function test_simulasi_ditolak_saat_saweria_sudah_terkonfigurasi(): void
    {
        $user = User::factory()->create();
        $payment = Payment::factory()->create(['user_id' => $user->id]);

        $this->actingAs($user)
            ->post(route('payments.simulate', $payment))
            ->assertForbidden();

        $this->assertSame(Payment::STATUS_PENDING, $payment->fresh()->status);
    }

    public function test_sudah_bayar_masuk_verifikasi_manual_lalu_admin_menyetujui(): void
    {
        $user = User::factory()->create();
        $payment = Payment::factory()->create(['user_id' => $user->id]);

        $this->actingAs($user)
            ->post(route('payments.confirm', $payment))
            ->assertRedirect();
        $this->assertSame(Payment::STATUS_AWAITING, $payment->fresh()->status);

        // Aksi "Setujui" di Filament memanggil markAsPaid().
        $this->assertTrue($payment->markAsPaid());
        $this->assertSame(Payment::STATUS_PAID, $payment->fresh()->status);
        $this->assertTrue($user->fresh()->isAuthor());
        // Idempotent.
        $this->assertFalse($payment->markAsPaid());
    }

    public function test_admin_bisa_membuka_halaman_pembayaran_filament(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Payment::factory()->create(['status' => Payment::STATUS_AWAITING]);

        $this->actingAs($admin)->get(route('filament.admin.resources.payments.index'))->assertOk();
    }

    public function test_user_lain_tidak_bisa_mengonfirmasi_pembayaran_orang(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $payment = Payment::factory()->create(['user_id' => $owner->id]);

        $this->actingAs($other)
            ->post(route('payments.confirm', $payment))
            ->assertForbidden();
    }
}
