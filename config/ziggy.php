<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Rute yang disembunyikan dari Ziggy
    |--------------------------------------------------------------------------
    |
    | Panel Filament memakai path rahasia. Rute-rutenya tidak boleh
    | ikut terkirim ke browser lewat @routes, karena URI rahasia itu
    | akan terbaca oleh tamu dan pengguna biasa. Frontend aplikasi
    | tidak memakai route() untuk rute Filament; URL panel hanya
    | dikirim sebagai prop Inertia khusus admin.
    |
    */

    'except' => ['filament.*'],
];
