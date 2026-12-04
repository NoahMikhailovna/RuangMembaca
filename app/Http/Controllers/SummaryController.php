<?php

namespace App\Http\Controllers;

use App\Models\Book;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SummaryController extends Controller
{
    /**
     * Fitur Ringkasan AI (Gemini). Teks bersih halaman dikirim dari klien
     * (diekstrak dari PDF.js dan sudah disaring dari running head/nomor
     * halaman oleh indeks teks yang sama dengan fitur Dengerin Buku).
     * Semua pesan ramah dikembalikan sebagai JSON {error: "..."} dengan
     * status 200 agar UI bisa menampilkannya apa adanya.
     */

    private function guardReadable(Request $request, Book $book): void
    {
        $user = $request->user();
        $allowed = $book->status === 'published'
            || ($user && ($user->isAdmin() || $user->id === $book->submitted_by));
        abort_unless($allowed, 404);
    }

    /** Ringkasan 1 halaman atau rentang halaman (tidak disimpan). */
    public function store(Request $request, Book $book): JsonResponse
    {
        $this->guardReadable($request, $book);

        $mode = $request->input('mode') === 'range' ? 'range' : 'page';
        $maxLength = $mode === 'range' ? 120000 : 15000;

        $validated = $request->validate([
            'mode' => ['required', 'in:page,range'],
            'text' => ['required', 'string', 'max:'.$maxLength],
        ]);

        $text = trim($validated['text']);
        if (mb_strlen($text) < 50) {
            return response()->json(['error' => 'Teks pada halaman ini terlalu sedikit untuk diringkas.']);
        }

        $prompt = $mode === 'range'
            ? "Berikut adalah teks dari beberapa halaman buku \"{$book->title}\". Buat ringkasan dalam Bahasa Indonesia modern yang jelas: 1-2 paragraf alur utama, lalu poin-poin hal penting bila ada. Jangan mengarang isi di luar teks berikut.\n\nTEKS:\n".$text
            : "Berikut adalah teks dari SATU halaman buku \"{$book->title}\". Ringkas inti halaman ini dalam Bahasa Indonesia modern, cukup 2-4 kalimat yang jelas dan runtut. Jangan mengarang isi di luar teks berikut.\n\nTEKS:\n".$text;

        $result = $this->askGemini($prompt);
        if ($result['error']) {
            return response()->json(['error' => $result['error']]);
        }

        return response()->json(['summary' => $result['text']]);
    }

    /** Ringkasan seluruh buku: dibuat SEKALI, lalu disimpan & dipakai ulang. */
    public function storeBook(Request $request, Book $book): JsonResponse
    {
        $this->guardReadable($request, $book);

        $existing = $book->summary()->value('summary');
        if ($existing) {
            return response()->json(['summary' => $existing, 'cached' => true]);
        }

        if (! config('services.gemini.key')) {
            return response()->json(['error' => $this->notConfiguredMessage()]);
        }

        $validated = $request->validate([
            'text' => ['required', 'string', 'max:1500000'],
        ]);

        $text = trim($validated['text']);
        if (mb_strlen($text) < 200) {
            return response()->json(['error' => 'Teks buku ini terlalu sedikit untuk diringkas.']);
        }

        if (mb_strlen($text) <= 60000) {
            $result = $this->askGemini($this->bookPrompt($book, $text));
            if ($result['error']) {
                return response()->json(['error' => $result['error']]);
            }
            $summary = $result['text'];
        } else {
            // Buku panjang: ringkas per potongan dulu, lalu gabungkan dengan
            // satu panggilan final agar tidak melebihi batas konteks.
            $partials = [];
            foreach ($this->chunkText($text, 50000) as $i => $chunk) {
                $part = $this->askGemini(
                    "Berikut adalah BAGIAN ".($i + 1)." dari buku \"{$book->title}\". Ringkas bagian ini saja dalam Bahasa Indonesia modern: tokoh yang muncul, kejadian penting, dan konfliknya. Jangan mengarang bagian lain dari buku ini.\n\nTEKS:\n".$chunk
                );
                if ($part['error']) {
                    return response()->json(['error' => $part['error']]);
                }
                $partials[] = $part['text'];
            }

            $combined = implode("\n\n", $partials);
            $result = $this->askGemini($this->bookPrompt($book, $combined, true));
            if ($result['error']) {
                return response()->json(['error' => $result['error']]);
            }
            $summary = $result['text'];
        }

        $book->summary()->updateOrCreate([], ['summary' => $summary]);

        return response()->json(['summary' => $summary, 'cached' => false]);
    }

    private function bookPrompt(Book $book, string $text, bool $fromPartials = false): string
    {
        $intro = $fromPartials
            ? "Berikut adalah ringkasan per bagian dari buku \"{$book->title}\". Gabungkan menjadi SATU ringkasan utuh buku ini"
            : "Berikut adalah teks lengkap buku \"{$book->title}\". Buat ringkasan utuh buku ini";

        return $intro." dalam Bahasa Indonesia modern yang jelas dan runtut, berupa paragraf utuh yang mencakup: tokoh utama, konflik, alur cerita/isi, serta akhir dan temanya. Jangan mengarang isi di luar teks berikut.\n\nTEKS:\n".$text;
    }

    private function notConfiguredMessage(): string
    {
        return 'Fitur ringkasan belum diatur (API key belum dipasang admin).';
    }

    /**
     * Panggil Gemini. Mengembalikan ['text' => ?string, 'error' => ?string]
     * dengan pesan ramah untuk kasus: key kosong, kuota habis (429),
     * dan kegagalan lainnya.
     */
    private function askGemini(string $prompt): array
    {
        $key = config('services.gemini.key');
        if (! $key) {
            return ['text' => null, 'error' => $this->notConfiguredMessage()];
        }

        $model = config('services.gemini.model') ?: 'gemini-flash-lite-latest';

        try {
            $response = Http::timeout(120)
                ->withHeaders(['x-goog-api-key' => $key])
                ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                    'contents' => [
                        ['parts' => [['text' => $prompt]]],
                    ],
                    'generationConfig' => ['temperature' => 0.3],
                ]);
        } catch (\Throwable $e) {
            return ['text' => null, 'error' => 'Ringkasan gagal dibuat, coba lagi.'];
        }

        if ($response->status() === 429) {
            return ['text' => null, 'error' => 'Kuota ringkasan hari ini habis, coba lagi besok.'];
        }

        $text = $response->successful()
            ? trim((string) $response->json('candidates.0.content.parts.0.text'))
            : '';

        if ($text === '') {
            return ['text' => null, 'error' => 'Ringkasan gagal dibuat, coba lagi.'];
        }

        return ['text' => $text, 'error' => null];
    }

    /** Pecah teks panjang per potongan, memotong di spasi/baris baru terdekat. */
    private function chunkText(string $text, int $size): array
    {
        $chunks = [];
        $rest = $text;
        while (mb_strlen($rest) > $size) {
            $window = mb_substr($rest, 0, $size + 1000);
            $cut = -1;
            foreach (["\n", ' '] as $sep) {
                $pos = mb_strrpos(mb_substr($window, 0, $size), $sep);
                if ($pos !== false && $pos > $size * 0.6) {
                    $cut = $pos;
                    break;
                }
            }
            if ($cut < 0) {
                $cut = $size;
            }
            $chunks[] = trim(mb_substr($rest, 0, $cut));
            $rest = trim(mb_substr($rest, $cut));
        }
        if ($rest !== '') {
            $chunks[] = $rest;
        }

        return array_values(array_filter($chunks, fn ($c) => $c !== ''));
    }
}
