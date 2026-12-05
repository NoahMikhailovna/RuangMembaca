<?php

namespace Database\Seeders;

use App\Models\Author;
use App\Models\Book;
use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Mengimpor batch KontenBaru ke katalog Ruang Membaca: 100 buku keluaran
 * 2000+ (Budi Kemendikdasmen + BRIN), 152 artikel jurnal open-access
 * (102 CC BY/BY-SA + 50 tier CC BY-NC), dan 78 zine (Perpustakaan Anarkis).
 *
 * Setiap item dibuat/diperbarui berdasarkan slug (idempotent) dengan
 * type ('book'|'article'|'zine'), kategori, lisensi + tier lisensi,
 * sumber, dan metadata jurnal dari database/seeders/data/konten_baru.json.
 * File PDF harus sudah berada di storage/app/private/books/pdf/ dan file
 * cover di storage/app/public/covers/ (keduanya dari ZIP PDF terpisah).
 * Item berlisensi NC hanya ditandai lewat license_tier — tidak ada
 * mekanisme paywall apa pun untuk mereka. Buku lama tidak disentuh.
 */
class AttachKontenBaruSeeder extends Seeder
{
    public function run(): void
    {
        $manifestPath = database_path('seeders/data/konten_baru.json');
        $entries = json_decode(file_get_contents($manifestPath), true);

        $attached = 0;
        $created = 0;
        $skipped = 0;

        foreach ($entries as $entry) {
            $pdfPath = 'books/pdf/'.$entry['pdf_filename'];

            if (! Storage::disk('local')->exists($pdfPath)) {
                $this->command?->warn('File PDF belum ada, dilewati: '.$pdfPath.' (ekstrak ZIP PDF KontenBaru dulu)');

                $skipped++;

                continue;
            }

            $category = Category::updateOrCreate(
                ['slug' => Str::slug($entry['category'])],
                ['name' => $entry['category']]
            );

            $authorName = trim((string) $entry['author']);
            $author = Author::updateOrCreate(
                ['slug' => Str::slug($authorName)],
                ['name' => $authorName]
            );

            $book = Book::where('slug', $entry['slug'])->first();

            if (! $book) {
                $book = new Book;
                $created++;
            }

            $book->author_id = $author->id;
            $book->type = $entry['type'];
            $book->title = $entry['title'];
            $book->slug = $entry['slug'];
            $book->synopsis = $entry['synopsis'] ?? null;
            $book->pdf_path = $pdfPath;
            $book->publisher = $entry['publisher'] ?? null;
            $book->published_year = $entry['year'] ?? null;
            $book->page_count = $entry['page_count'];
            $book->language = $entry['language'] ?? 'id';
            $book->license = $entry['license'] ?? null;
            $book->license_tier = $entry['license_tier'] ?? null;
            $book->source_name = $entry['source_name'] ?? null;
            $book->source_url = $entry['source_url'] ?? null;
            $book->journal_name = $entry['journal_name'] ?? null;
            $book->journal_volume = $entry['journal_volume'] ?? null;
            $book->journal_issue = $entry['journal_issue'] ?? null;
            $book->status = 'published';
            $book->is_featured = false;

            if (! empty($entry['cover_filename'])) {
                $coverPath = 'covers/'.$entry['cover_filename'];

                if (Storage::disk('public')->exists($coverPath)) {
                    $book->cover_path = $coverPath;
                }
            }

            $book->save();
            $book->categories()->syncWithoutDetaching([$category->id]);

            $attached++;
        }

        $this->command?->info("Selesai. {$attached} item terpasang ({$created} baru dibuat), {$skipped} dilewati.");
    }
}
