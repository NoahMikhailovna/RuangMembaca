<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class SaweriaWebhookController extends Controller
{
    /**
     * Webhook donasi Saweria (Integrations -> Webhook).
     *
     * Payload Saweria antara lain: version, id, amount_raw, donator_name,
     * donator_email, message. Signature (bila stream key terisi) adalah
     * HMAC-SHA256 atas gabungan version+id+amount_raw+donator_name+donator_email
     * dengan stream key, dikirim di header Saweria-Callback-Signature.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $payload = $request->all();
        $externalId = isset($payload['id']) ? (string) $payload['id'] : '';

        if ($externalId === '') {
            return response()->json(['ok' => false, 'message' => 'Payload tidak memiliki id donasi.'], 422);
        }

        $streamKey = (string) config('services.saweria.stream_key');

        if ($streamKey !== '') {
            $expected = hash_hmac('sha256', implode('', [
                (string) ($payload['version'] ?? ''),
                (string) ($payload['id'] ?? ''),
                (string) ($payload['amount_raw'] ?? ''),
                (string) ($payload['donator_name'] ?? ''),
                (string) ($payload['donator_email'] ?? ''),
            ]), $streamKey);

            $signature = (string) $request->header('Saweria-Callback-Signature', '');

            if (! hash_equals($expected, $signature)) {
                Log::warning('Webhook Saweria ditolak: signature tidak valid.', ['id' => $externalId]);

                return response()->json(['ok' => false, 'message' => 'Signature tidak valid.'], 403);
            }
        } else {
            Log::warning('Webhook Saweria diterima tanpa verifikasi signature (SAWERIA_STREAM_KEY kosong).', ['id' => $externalId]);
        }

        // Idempotent: donasi yang sama tidak dicatat dua kali.
        if (Payment::where('external_id', $externalId)->exists()) {
            return response()->json(['ok' => true, 'message' => 'Sudah diproses sebelumnya.']);
        }

        $amount = (int) ($payload['amount_raw'] ?? $payload['amount'] ?? 0);
        $message = (string) ($payload['message'] ?? '');
        $donatorEmail = trim((string) ($payload['donator_email'] ?? ''));

        $matched = $amount >= Payment::AUTHOR_PRICE
            ? $this->matchAuthorPayment($message, $donatorEmail)
            : null;

        if ($matched) {
            $matched->markAsPaid([
                'external_id' => $externalId,
                'amount' => $amount,
                'payload' => $payload,
            ]);

            return response()->json(['ok' => true, 'message' => 'Pembayaran penulis terverifikasi.']);
        }

        // Bukan pembayaran penulis: catat sebagai donasi bebas.
        Payment::create([
            'user_id' => $donatorEmail !== ''
                ? User::where('email', $donatorEmail)->value('id')
                : null,
            'type' => Payment::TYPE_DONASI,
            'amount' => $amount,
            'status' => Payment::STATUS_PAID,
            'gateway' => 'saweria',
            'external_id' => $externalId,
            'payload' => $payload,
            'paid_at' => now(),
        ]);

        return response()->json(['ok' => true, 'message' => 'Donasi tercatat.']);
    }

    /**
     * Cocokkan donasi ke tagihan penulis yang masih pending:
     * kode unik ditemukan di pesan donasi, atau email donatur sama
     * dengan email pemilik tagihan. Kode di pesan diprioritaskan.
     */
    private function matchAuthorPayment(string $message, string $donatorEmail): ?Payment
    {
        $candidates = Payment::query()
            ->with('user')
            ->where('type', Payment::TYPE_PENULIS)
            ->whereIn('status', [Payment::STATUS_PENDING, Payment::STATUS_AWAITING])
            ->oldest()
            ->get();

        foreach ($candidates as $payment) {
            if ($payment->order_id && Str::contains(Str::upper($message), Str::upper($payment->order_id))) {
                return $payment;
            }
        }

        if ($donatorEmail !== '') {
            foreach ($candidates as $payment) {
                if ($payment->user && Str::lower($payment->user->email) === Str::lower($donatorEmail)) {
                    return $payment;
                }
            }
        }

        return null;
    }
}
