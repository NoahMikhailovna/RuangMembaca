<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Fitur pengguna (membaca, favorit, wishlist, bookmark, riwayat,
 * jadi penulis, dll.) khusus akun pengguna. Akun admin terpisah
 * untuk pengelolaan saja, jadi admin yang membuka URL fitur
 * pengguna diarahkan kembali ke beranda.
 */
class EnsureNotAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->isAdmin()) {
            return redirect()->route('home')
                ->with('error', 'Akun admin tidak memakai fitur pengguna.');
        }

        return $next($request);
    }
}
