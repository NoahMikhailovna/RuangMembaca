import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';

/**
 * Shortcut tersembunyi ke panel pengelolaan: Alt+M.
 *
 * URL panel hanya dikirim server kepada admin yang sedang login
 * (prop adminPanelUrl di level atas payload Inertia). Untuk tamu
 * dan pengguna biasa prop ini null, sehingga listener tidak
 * dipasang sama sekali dan slug panel tidak pernah sampai ke
 * browser mereka.
 *
 * URL diterima sebagai prop langsung dari app.jsx (pageProps)
 * agar tidak bergantung pada konteks usePage; usePage hanya
 * cadangan bila komponen dipakai di tempat lain.
 */
export default function AdminShortcut({ adminPanelUrl: urlProp }) {
    const { adminPanelUrl: urlFromPage } = usePage().props;
    const adminPanelUrl = urlProp ?? urlFromPage;

    useEffect(() => {
        if (!adminPanelUrl) return undefined;

        const isEditableTarget = (target) => target instanceof Element
            && (target.isContentEditable
                || target.closest('input, textarea, select, [contenteditable]'));

        const onKeyDown = (event) => {
            // Alt+M persis (tanpa Ctrl/Shift/Meta, bukan repeat).
            // Cocokkan tombol fisiknya, bukan event.key: pada Windows
            // Alt dapat mengubah karakter yang dihasilkan bergantung
            // layout keyboard.
            if (
                event.repeat
                || !event.altKey
                || event.ctrlKey
                || event.shiftKey
                || event.metaKey
                || event.code !== 'KeyM'
            ) {
                return;
            }

            // Di kolom teks, shortcut tidak terpicu.
            if (isEditableTarget(event.target)) return;

            event.preventDefault();
            window.location.assign(adminPanelUrl);
        };

        // Capture phase: shortcut tetap sampai walau handler halaman
        // (mis. Ruang 3D/Reader) menghentikan propagasi keydown.
        window.addEventListener('keydown', onKeyDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
        };
    }, [adminPanelUrl]);

    return null;
}
