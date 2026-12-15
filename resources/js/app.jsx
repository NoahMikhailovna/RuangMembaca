import './bootstrap';
import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import AdminShortcut from './Components/AdminShortcut';

createInertiaApp({
    title: (title) => `${title} - Ruang Membaca`,
    resolve: (name) => resolvePageComponent(`./Pages/${name}.jsx`, import.meta.glob('./Pages/**/*.jsx')),
    setup({ el, App, props }) {
        createRoot(el).render(
            <App {...props}>
                {({ Component, props: pageProps, key }) => {
                    const page = <Component key={key} {...pageProps} />;
                    let content = page;

                    // Pertahankan perilaku layout bawaan Inertia.
                    if (typeof Component.layout === 'function') {
                        content = Component.layout(page);
                    } else if (Array.isArray(Component.layout)) {
                        content = Component.layout
                            .concat(page)
                            .reverse()
                            .reduce(
                                (children, Layout) => (
                                    <Layout {...pageProps}>{children}</Layout>
                                ),
                            );
                    }

                    // Satu listener global untuk semua halaman Inertia,
                    // termasuk Landing, Ruang 3D, dan Reader. Komponennya
                    // sendiri tidak memasang listener untuk non-admin.
                    return (
                        <>
                            <AdminShortcut adminPanelUrl={pageProps.adminPanelUrl} />
                            {content}
                        </>
                    );
                }}
            </App>,
        );
    },
    progress: { color: '#DC2626' },
});
