<?php

use App\Http\Controllers\Admin\ModerationController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\AuthorController;
use App\Http\Controllers\BookmarkController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\FavoriteController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LandingController;
use App\Http\Controllers\MuseumController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PersonalNoteController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RatingController;
use App\Http\Controllers\ReaderController;
use App\Http\Controllers\ReadingProgressController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\SaweriaWebhookController;
use App\Http\Controllers\SummaryController;
use App\Http\Controllers\UserProfileController;
use App\Http\Controllers\WishlistController;
use Illuminate\Support\Facades\Route;

Route::get('/', [LandingController::class, 'index'])->name('landing');
Route::get('/beranda', [HomeController::class, 'index'])->name('home');
// Katalog, detail buku, dan Ruang 3D adalah area pembaca/pengguna.
// Admin terpisah untuk pengelolaan, jadi diarahkan ke dasbor admin.
Route::middleware('bukan-admin')->group(function () {
    Route::get('/katalog', [CatalogController::class, 'index'])->name('catalog.index');
    Route::get('/ruang-3d', [MuseumController::class, 'index'])->name('museum.index');
    Route::get('/buku/{book:slug}', [CatalogController::class, 'show'])->name('books.show');
    Route::get('/penulis/{user}', [AuthorController::class, 'publicProfile'])->name('author.profile');
    Route::get('/pengguna/{user}', [UserProfileController::class, 'show'])->name('users.profile');
});
Route::get('/buku/{book:slug}/unduh', [ReaderController::class, 'download'])->middleware(['auth', 'bukan-admin'])->name('books.download');

Route::middleware('guest')->group(function () {
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register']);
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/auth/google', [AuthController::class, 'redirectToGoogle'])->name('auth.google');
    Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback'])->name('auth.google.callback');
    Route::get('/lupa-password', [AuthController::class, 'showForgotPassword'])->name('password.request');
    Route::post('/lupa-password', [AuthController::class, 'sendResetLink'])->name('password.email');
    Route::get('/reset-password/{token}', [AuthController::class, 'showResetPassword'])->name('password.reset');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->name('password.update');
});

Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');

// Webhook donasi Saweria (server-to-server, CSRF-exempt di bootstrap/app.php).
Route::post('/webhooks/saweria', SaweriaWebhookController::class)->name('webhooks.saweria');

Route::middleware('auth')->group(function () {
    // Fitur pengguna khusus akun pengguna: admin terpisah untuk
    // pengelolaan saja (tidak membaca, favorit, jadi penulis, dll.).
    Route::middleware('bukan-admin')->group(function () {
        Route::get('/baca/{book:slug}', [ReaderController::class, 'show'])->name('reader.show');
        Route::post('/buku/{book}/ringkasan', [SummaryController::class, 'store'])->name('books.summary');
        Route::post('/buku/{book}/ringkasan-buku', [SummaryController::class, 'storeBook'])->name('books.summary.book');
        Route::get('/baca/{book:slug}/pdf', [ReaderController::class, 'streamPdf'])->name('books.pdf');
        Route::post('/buku/{book}/rating', [RatingController::class, 'store'])->name('books.rating');
        Route::post('/buku/{book}/ulasan', [ReviewController::class, 'store'])->name('books.reviews.store');
        Route::delete('/ulasan/{review}', [ReviewController::class, 'destroy'])->name('reviews.destroy');
        Route::post('/buku/{book}/komentar', [CommentController::class, 'store'])->name('books.comments.store');
        Route::post('/komentar/{comment}/balas', [CommentController::class, 'reply'])->name('comments.reply');
        Route::delete('/komentar/{comment}', [CommentController::class, 'destroy'])->name('comments.destroy');

        Route::get('/favorit', [FavoriteController::class, 'index'])->name('favorites.index');
        Route::post('/buku/{book}/favorit', [FavoriteController::class, 'toggle'])->name('books.favorite');
        Route::get('/wishlist', [WishlistController::class, 'index'])->name('wishlist.index');
        Route::post('/buku/{book}/wishlist', [WishlistController::class, 'toggle'])->name('books.wishlist');

        Route::get('/bookmark', [BookmarkController::class, 'index'])->name('bookmarks.index');
        Route::post('/buku/{book}/bookmark', [BookmarkController::class, 'store'])->name('books.bookmark');
        Route::delete('/bookmark/{bookmark}', [BookmarkController::class, 'destroy'])->name('bookmarks.destroy');

        Route::get('/riwayat', [ReadingProgressController::class, 'history'])->name('history.index');
        Route::post('/buku/{book}/progress', [ReadingProgressController::class, 'update'])->name('books.progress');

        Route::get('/catatan', [PersonalNoteController::class, 'index'])->name('notes.index');
        Route::post('/buku/{book}/catatan', [PersonalNoteController::class, 'store'])->name('books.notes.store');
        Route::delete('/catatan/{note}', [PersonalNoteController::class, 'destroy'])->name('notes.destroy');


        Route::get('/jadi-penulis', [AuthorController::class, 'applyForm'])->name('author.apply');
        Route::post('/jadi-penulis', [AuthorController::class, 'applyStore'])->name('author.apply.store');
        Route::get('/pembayaran', [PaymentController::class, 'index'])->name('payments.index');
        Route::post('/pembayaran/penulis', [PaymentController::class, 'storeAuthor'])->name('payments.author.store');
        Route::post('/pembayaran/{payment}/sudah-bayar', [PaymentController::class, 'confirmPaid'])->name('payments.confirm');
        Route::post('/pembayaran/{payment}/simulasi', [PaymentController::class, 'simulate'])->name('payments.simulate');
        Route::get('/karya-saya', [AuthorController::class, 'myWorks'])->name('author.works');
        Route::get('/upload-karya', [AuthorController::class, 'uploadForm'])->name('author.upload');
        Route::post('/upload-karya', [AuthorController::class, 'uploadStore'])->name('author.upload.store');
    });

    Route::get('/notifikasi', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifikasi/baca-semua', [NotificationController::class, 'markAllRead'])->name('notifications.readAll');
    Route::post('/notifikasi/{id}/baca', [NotificationController::class, 'markRead'])->name('notifications.read');

    Route::get('/profil', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profil', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profil/password', [ProfileController::class, 'updatePassword'])->name('profile.password');
    Route::delete('/profil', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::middleware('admin')->prefix('moderasi')->group(function () {
        Route::get('/', [ModerationController::class, 'index'])->name('admin.moderation');
        Route::patch('/komentar/{comment}', [ModerationController::class, 'moderateComment'])->name('admin.moderation.comment');
        Route::patch('/ulasan/{review}', [ModerationController::class, 'moderateReview'])->name('admin.moderation.review');
    });
});
