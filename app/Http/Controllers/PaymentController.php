<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $username = trim((string) config('services.saweria.username'), " \t\n\r\0\x0B@");

        return Inertia::render('Payments/Index', [
            'isAuthor' => $user->isAuthor(),
            'authorPrice' => Payment::AUTHOR_PRICE,
            'pendingPayment' => $user->payments()
                ->where('type', Payment::TYPE_PENULIS)
                ->whereIn('status', [Payment::STATUS_PENDING, Payment::STATUS_AWAITING])
                ->latest()
                ->first(),
            'payments' => $user->payments()->latest()->limit(20)->get(),
            'saweriaUsername' => $username !== '' ? $username : null,
            'saweriaUrl' => $username !== '' ? 'https://saweria.co/'.$username : null,
            // Mode simulasi hanya selama akun Saweria belum dikonfigurasi,
            // supaya demo tetap jalan. Begitu username terisi, simulasi mati.
            'simulation' => $username === '',
            'userEmail' => $user->email,
        ]);
    }

    /** Buat (atau pakai ulang) tagihan aktivasi penulis dengan kode unik. */
    public function storeAuthor(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->isAuthor()) {
            return redirect()->route('payments.index')
                ->with('success', 'Akunmu sudah berstatus Penulis.');
        }

        $existing = $user->payments()
            ->where('type', Payment::TYPE_PENULIS)
            ->whereIn('status', [Payment::STATUS_PENDING, Payment::STATUS_AWAITING])
            ->latest()
            ->first();

        if (! $existing) {
            $user->payments()->create([
                'type' => Payment::TYPE_PENULIS,
                'amount' => Payment::AUTHOR_PRICE,
                'status' => Payment::STATUS_PENDING,
                'gateway' => 'saweria',
                'order_id' => Payment::generateOrderCode(),
            ]);
        }

        return redirect()->route('payments.index')
            ->with('success', 'Kode pembayaran dibuat. Donasi tepat Rp25.000 di Saweria dan tulis kode uniknya di pesan donasi ya.');
    }

    /**
     * User mengaku sudah bayar tapi webhook belum/tidak menjangkau server
     * (mis. demo di localhost): masuk antrean verifikasi manual admin.
     */
    public function confirmPaid(Request $request, Payment $payment): RedirectResponse
    {
        abort_unless($payment->user_id === $request->user()->id, 403);

        if ($payment->status === Payment::STATUS_PENDING) {
            $payment->update(['status' => Payment::STATUS_AWAITING]);
        }

        return back()->with('success', 'Terima kasih! Pembayaranmu masuk antrean verifikasi admin. Status Penulis aktif setelah disetujui.');
    }

    /** Konfirmasi simulasi: hanya saat Saweria belum terkonfigurasi. */
    public function simulate(Request $request, Payment $payment): RedirectResponse
    {
        $username = trim((string) config('services.saweria.username'), " \t\n\r\0\x0B@");
        abort_unless($username === '', 403, 'Mode simulasi tidak aktif.');
        abort_unless($payment->user_id === $request->user()->id, 403);

        $payment->markAsPaid([
            'payload' => array_merge($payment->payload ?? [], ['simulated' => true]),
        ]);

        return back()->with('success', 'Pembayaran simulasi berhasil. Selamat, akunmu sekarang berstatus Penulis!');
    }
}
