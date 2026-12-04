import { Head, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, Maximize, Moon, NotebookPen, Pause, Play, Sparkles, Square, Trash2, Volume2, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import AppLayout from '../../Layouts/AppLayout';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export default function Show({ book, progress, startPage, bookmarks, notes, pdfUrl, bookSummary }) {
    const canvasRef = useRef(null);
    const wrapRef = useRef(null);
    const [pdf, setPdf] = useState(null);
    const [page, setPage] = useState(startPage || progress?.current_page || 1);
    const [total, setTotal] = useState(progress?.total_pages || book.page_count || 0);
    const [scale, setScale] = useState(1.2);
    const [night, setNight] = useState(false);
    const [note, setNote] = useState('');
    const [loadError, setLoadError] = useState('');
    const [loading, setLoading] = useState(!!pdfUrl);
    const [mode, setMode] = useState(() => {
        try {
            return localStorage.getItem('reader-mode') === 'scroll' ? 'scroll' : 'single';
        } catch {
            return 'single';
        }
    });
    const [jump, setJump] = useState('');
    const [pageSize, setPageSize] = useState(null);

    const pdfRef = useRef(null);
    const scaleRef = useRef(scale);
    const pageRef = useRef(page);
    const wrapRefs = useRef(new Map());
    const canvasRefs = useRef(new Map());
    const renderedRef = useRef({});
    const nearRef = useRef(new Set());
    const programmaticRef = useRef(false);
    const programmaticTimer = useRef(null);
    const saveTimer = useRef(null);

    scaleRef.current = scale;
    pageRef.current = page;
    pdfRef.current = pdf;

    const saveProgress = useCallback((currentPage, totalPages) => {
        router.post(route('books.progress', book.id), { current_page: currentPage, total_pages: totalPages }, { preserveScroll: true, preserveState: true });
    }, [book.id]);

    const queueSave = useCallback((currentPage, totalPages) => {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => saveProgress(currentPage, totalPages), 600);
    }, [saveProgress]);

    useEffect(() => () => {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
    }, []);

    useEffect(() => {
        const existing = (notes || []).find((n) => n.page === page);
        setNote(existing ? existing.body : '');
    }, [page, notes]);

    useEffect(() => {
        if (!pdfUrl) return;
        let cancelled = false;
        setLoading(true);
        setLoadError('');
        pdfjsLib.getDocument(pdfUrl).promise.then((doc) => {
            if (cancelled) return;
            setPdf(doc);
            setTotal(doc.numPages);
            // Siapkan indeks TTS di latar, sekali per dokumen: cache baris
            // teks per halaman + daftar baris boilerplate (running head /
            // nomor halaman) yang tidak perlu ikut dibacakan.
            speechLinesCacheRef.current = new Map();
            speechBoilerRef.current = { first: new Set(), last: new Set() };
            speechIndexDocRef.current = doc;
            speechIndexPromiseRef.current = buildSpeechIndex(doc).catch(() => {});
            setLoading(false);
            doc.getPage(1).then((p) => {
                if (cancelled) return;
                const viewport = p.getViewport({ scale: 1 });
                setPageSize({ width: viewport.width, height: viewport.height });
            }).catch(() => {});
        }).catch((err) => {
            if (cancelled) return;
            setLoading(false);
            setLoadError(err?.message || 'Gagal memuat file PDF.');
        });
        return () => { cancelled = true; };
    }, [pdfUrl]);

    useEffect(() => {
        if (!pdf || mode !== 'single') return;
        pdf.getPage(page).then((p) => {
            const viewport = p.getViewport({ scale });
            const canvas = canvasRef.current;
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            p.render({ canvasContext: ctx, viewport });
        });
    }, [pdf, page, scale, mode]);

    const renderScrollPage = useCallback((pageNum, canvas) => {
        const doc = pdfRef.current;
        if (!doc || !canvas) return;
        const key = `${pageNum}@${scaleRef.current}`;
        if (renderedRef.current[pageNum] === key) return;
        renderedRef.current[pageNum] = key;
        doc.getPage(pageNum).then((p) => {
            if (renderedRef.current[pageNum] !== key) return;
            const viewport = p.getViewport({ scale: scaleRef.current });
            const ctx = canvas.getContext('2d');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            p.render({ canvasContext: ctx, viewport });
        }).catch(() => {});
    }, []);

    // Reset catatan render setiap ganti dokumen PDF.
    useEffect(() => {
        renderedRef.current = {};
    }, [pdf]);

    // Render malas (IntersectionObserver) + pelacakan halaman aktif di mode scroll.
    useEffect(() => {
        if (mode !== 'scroll' || !pdf || total === 0) return;

        const renderObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const n = Number(entry.target.dataset.page);
                if (entry.isIntersecting) {
                    nearRef.current.add(n);
                    renderScrollPage(n, canvasRefs.current.get(n));
                } else {
                    nearRef.current.delete(n);
                }
            });
        }, { rootMargin: '150% 0px 150% 0px', threshold: 0 });

        const activeObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting || programmaticRef.current) return;
                const n = Number(entry.target.dataset.page);
                if (n && n !== pageRef.current) {
                    setPage(n);
                    queueSave(n, total);
                }
            });
        }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });

        wrapRefs.current.forEach((el) => {
            renderObserver.observe(el);
            activeObserver.observe(el);
        });

        return () => {
            renderObserver.disconnect();
            activeObserver.disconnect();
        };
    }, [mode, pdf, total, renderScrollPage, queueSave]);

    // Zoom berubah: halaman di sekitar viewport dirender ulang pada skala baru.
    useEffect(() => {
        if (mode !== 'scroll' || !pdf) return;
        renderedRef.current = {};
        nearRef.current.forEach((n) => renderScrollPage(n, canvasRefs.current.get(n)));
    }, [scale, mode, pdf, renderScrollPage]);

    const scrollToPage = useCallback((target) => {
        const el = wrapRefs.current.get(target);
        if (!el) return;
        programmaticRef.current = true;
        if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
        programmaticTimer.current = setTimeout(() => { programmaticRef.current = false; }, 400);
    }, []);

    // Masuk mode scroll: langsung posisikan ke halaman yang sedang aktif.
    useEffect(() => {
        if (mode !== 'scroll' || !pdf) return;
        const t = setTimeout(() => scrollToPage(pageRef.current), 60);
        return () => clearTimeout(t);
        // Hanya saat berpindah mode / dokumen selesai dimuat, bukan setiap halaman berubah.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, pdf]);

    const switchMode = (next) => {
        setMode(next);
        try {
            localStorage.setItem('reader-mode', next);
        } catch {
            // abaikan bila localStorage tidak tersedia
        }
    };

    const goTo = (next) => {
        const target = Math.min(Math.max(1, next), total || next);
        if (mode === 'scroll') {
            setPage(target);
            saveProgress(target, total);
            scrollToPage(target);
            return;
        }
        setPage(target);
        saveProgress(target, total);
    };

    // ===== Fitur Dengerin Buku (TTS bawaan browser / Web Speech API) =====
    const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
    const [listenOpen, setListenOpen] = useState(false);
    const [listenState, setListenState] = useState('idle'); // idle | playing | paused | finished
    const [listenPage, setListenPage] = useState(page);
    const [rate, setRate] = useState(1);
    const listenRef = useRef({ active: false, token: 0, page, chunks: [], index: 0 });
    const rateRef = useRef(rate);
    const voiceRef = useRef(null);
    const ttsNavRef = useRef(false);
    const restartTimer = useRef(null);
    // Indeks teks untuk filter boilerplate TTS (running head/nomor halaman):
    // cache baris per halaman + daftar baris pertama/terakhir yang berulang.
    const speechLinesCacheRef = useRef(new Map());
    const speechBoilerRef = useRef({ first: new Set(), last: new Set() });
    const speechIndexPromiseRef = useRef(null);
    const speechIndexDocRef = useRef(null);

    rateRef.current = rate;

    // Pilih suara Bahasa Indonesia bila tersedia di browser.
    useEffect(() => {
        if (!ttsSupported) return;
        const pickVoice = () => {
            try {
                const voices = window.speechSynthesis.getVoices() || [];
                const found = voices.find((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith('id'));
                if (found) voiceRef.current = found;
            } catch {
                // abaikan bila API suara tidak kooperatif
            }
        };
        pickVoice();
        try { window.speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch { /* abaikan */ }
        return () => {
            try { window.speechSynthesis.removeEventListener('voiceschanged', pickVoice); } catch { /* abaikan */ }
        };
    }, [ttsSupported]);

    // Berhenti total saat komponen dilepas (pindah halaman/buku).
    useEffect(() => () => {
        listenRef.current.token += 1;
        listenRef.current.active = false;
        if (restartTimer.current) clearTimeout(restartTimer.current);
        if (ttsSupported) {
            try { window.speechSynthesis.cancel(); } catch { /* abaikan */ }
        }
    }, [ttsSupported]);

    // Potong teks jadi antrian per kalimat, maks ~200 karakter per potongan
    // (menghindari bug Chrome yang berhenti di tengah teks panjang).
    const chunkTextForSpeech = (text) => {
        const sentences = text.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*)?/g) || [text];
        const chunks = [];
        let current = '';
        const flush = () => {
            if (current.trim()) chunks.push(current.trim());
            current = '';
        };
        sentences.forEach((rawSentence) => {
            const sentence = rawSentence.trim();
            if (!sentence) return;
            if (sentence.length > 200) {
                flush();
                let part = '';
                sentence.split(' ').forEach((word) => {
                    const candidate = part ? `${part} ${word}` : word;
                    if (candidate.length > 200) {
                        if (part.trim()) chunks.push(part.trim());
                        part = word;
                    } else {
                        part = candidate;
                    }
                });
                if (part.trim()) chunks.push(part.trim());
                return;
            }
            const candidate = current ? `${current} ${sentence}` : sentence;
            if (candidate.length > 200) flush();
            current = current ? `${current} ${sentence}` : sentence;
        });
        flush();
        return chunks;
    };

    // --- Filter boilerplate untuk TTS --------------------------------------
    // PDF klasik dari Wikibuku/Wikisource mencetak running head (judul buku)
    // sebagai baris pertama di hampir semua halaman, kadang ditambah nomor
    // halaman. Baris-baris itu tidak boleh ikut dibacakan berulang-ulang.

    // Normalisasi baris untuk perbandingan: rapatkan spasi dan samarkan
    // rangkaian angka, supaya "Judul Buku 12" dan "Judul Buku 13" dianggap
    // baris yang sama.
    const normalizeSpeechLine = (line) => line.trim().replace(/\s+/g, ' ').replace(/\d+/g, '#');

    const isDigitOnlyLine = (line) => /^\d+$/.test(line.trim());

    // Ambil teks halaman sebagai daftar baris (memakai cache bila sudah ada).
    const getSpeechLines = async (doc, pageNum) => {
        const cache = speechLinesCacheRef.current;
        if (cache.has(pageNum)) return cache.get(pageNum);
        const pdfPage = await doc.getPage(pageNum);
        const content = await pdfPage.getTextContent();
        const raw = (content.items || []).map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('');
        const lines = raw.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l.length > 0);
        if (speechIndexDocRef.current === doc) cache.set(pageNum, lines);
        return lines;
    };

    // Sekali per dokumen: hitung baris pertama/terakhir yang versi
    // ternormalisasinya muncul di >= 40% halaman — itulah boilerplate.
    const buildSpeechIndex = async (doc) => {
        const firstCounts = new Map();
        const lastCounts = new Map();
        for (let n = 1; n <= doc.numPages; n += 1) {
            if (speechIndexDocRef.current !== doc) return; // dokumen berganti
            let lines = [];
            try {
                lines = await getSpeechLines(doc, n);
            } catch {
                lines = [];
            }
            if (lines.length > 0) {
                const f = normalizeSpeechLine(lines[0]);
                const l = normalizeSpeechLine(lines[lines.length - 1]);
                firstCounts.set(f, (firstCounts.get(f) || 0) + 1);
                lastCounts.set(l, (lastCounts.get(l) || 0) + 1);
            }
        }
        if (speechIndexDocRef.current !== doc) return;
        const threshold = doc.numPages * 0.4;
        const pick = (counts) => new Set([...counts.entries()].filter(([, c]) => c >= threshold).map(([key]) => key));
        speechBoilerRef.current = { first: pick(firstCounts), last: pick(lastCounts) };
    };

    // Buang boilerplate HANYA dari tepi halaman: baris pertama yang cocok
    // dengan boilerplate-pertama, baris terakhir yang cocok dengan
    // boilerplate-terakhir, dan baris berisi angka saja (nomor halaman
    // berdiri sendiri) di kedua tepi. Isi tengah halaman tidak disentuh.
    const cleanSpeechLines = (lines) => {
        const boiler = speechBoilerRef.current;
        const out = lines.slice();
        const junkFirst = (line) => boiler.first.has(normalizeSpeechLine(line)) || isDigitOnlyLine(line);
        const junkLast = (line) => boiler.last.has(normalizeSpeechLine(line)) || isDigitOnlyLine(line);
        while (out.length > 1 && junkFirst(out[0])) out.shift();
        while (out.length > 1 && junkLast(out[out.length - 1])) out.pop();
        if (out.length === 1 && (junkFirst(out[0]) || junkLast(out[0]))) out.pop();
        return out;
    };

    const extractSpeechText = async (doc, pageNum) => {
        const lines = await getSpeechLines(doc, pageNum);
        return cleanSpeechLines(lines).join(' ').replace(/\s+/g, ' ').trim();
    };

    const speakNextChunk = (token) => {
        const L = listenRef.current;
        if (!L.active || token !== L.token) return;
        if (L.index >= L.chunks.length) {
            findAndSpeakPage(token, L.page + 1);
            return;
        }
        let utterance;
        try {
            utterance = new window.SpeechSynthesisUtterance(L.chunks[L.index]);
        } catch {
            return;
        }
        utterance.lang = 'id-ID';
        if (voiceRef.current) utterance.voice = voiceRef.current;
        utterance.rate = rateRef.current;
        utterance.onend = () => {
            if (!listenRef.current.active || token !== listenRef.current.token) return;
            listenRef.current.index += 1;
            speakNextChunk(token);
        };
        utterance.onerror = (event) => {
            if (!listenRef.current.active || token !== listenRef.current.token) return;
            // 'interrupted'/'canceled' muncul saat cancel() disengaja — bukan error.
            if (event.error === 'interrupted' || event.error === 'canceled') return;
            listenRef.current.index += 1;
            speakNextChunk(token);
        };
        try {
            window.speechSynthesis.speak(utterance);
        } catch {
            // abaikan kegagalan API suara
        }
    };

    // Cari halaman mulai dari startAt yang punya teks cukup, lalu bacakan.
    // Halaman nyaris kosong dilewati; lewat halaman terakhir = selesai.
    const findAndSpeakPage = async (token, startAt) => {
        const doc = pdfRef.current;
        const L = listenRef.current;
        if (!doc || !L.active || token !== L.token) return;
        // Pastikan indeks boilerplate selesai dihitung dulu, supaya running
        // head tidak ikut terucap sejak halaman pertama sesi ini.
        if (speechIndexPromiseRef.current) {
            try { await speechIndexPromiseRef.current; } catch { /* abaikan */ }
            if (!L.active || token !== L.token) return;
        }
        let n = Math.max(1, startAt);
        while (n <= doc.numPages) {
            if (!L.active || token !== L.token) return;
            let text = '';
            try {
                text = await extractSpeechText(doc, n);
            } catch {
                text = '';
            }
            if (!L.active || token !== L.token) return;
            if (text.length >= 15) {
                L.page = n;
                L.chunks = chunkTextForSpeech(text);
                L.index = 0;
                setListenPage(n);
                if (n !== pageRef.current) {
                    // Tandai navigasi ini dari TTS agar tidak dianggap pindah manual.
                    ttsNavRef.current = true;
                    goTo(n);
                }
                speakNextChunk(token);
                return;
            }
            n += 1;
        }
        L.active = false;
        setListenState('finished');
    };

    const startListening = (fromPage) => {
        if (!ttsSupported || !pdfRef.current) return;
        const L = listenRef.current;
        L.token += 1;
        const token = L.token;
        L.active = true;
        setListenState('playing');
        try { window.speechSynthesis.cancel(); } catch { /* abaikan */ }
        // Jeda singkat setelah cancel() agar Chrome tidak menelan potongan pertama.
        setTimeout(() => {
            if (L.active && token === L.token) findAndSpeakPage(token, fromPage);
        }, 80);
    };

    const stopListening = () => {
        const L = listenRef.current;
        L.token += 1;
        L.active = false;
        if (restartTimer.current) clearTimeout(restartTimer.current);
        if (ttsSupported) {
            try { window.speechSynthesis.cancel(); } catch { /* abaikan */ }
        }
        setListenState('idle');
    };

    const toggleListenPlay = () => {
        if (!ttsSupported) return;
        if (listenState === 'playing') {
            try { window.speechSynthesis.pause(); } catch { /* abaikan */ }
            setListenState('paused');
            return;
        }
        if (listenState === 'paused' && listenRef.current.active) {
            try { window.speechSynthesis.resume(); } catch { /* abaikan */ }
            setListenState('playing');
            return;
        }
        startListening(pageRef.current);
    };

    const listenNav = (delta) => {
        const base = listenRef.current.active ? listenRef.current.page : pageRef.current;
        const target = Math.min(Math.max(1, base + delta), total > 0 ? total : base + delta);
        startListening(target);
    };

    const toggleListenPanel = () => {
        if (listenOpen) {
            stopListening();
            setListenOpen(false);
        } else {
            setListenOpen(true);
        }
    };

    // Pindah halaman manual (tombol/lompat/bookmark/scroll) saat sedang
    // mendengarkan = mulai dengar dari halaman baru itu (debounce untuk scroll).
    useEffect(() => {
        if (!listenRef.current.active) return;
        if (ttsNavRef.current) {
            ttsNavRef.current = false;
            return;
        }
        if (page === listenRef.current.page) return;
        if (restartTimer.current) clearTimeout(restartTimer.current);
        const target = page;
        restartTimer.current = setTimeout(() => {
            if (listenRef.current.active) startListening(target);
        }, 500);
        // Hanya bereaksi pada perubahan halaman.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page]);

    const listenStatus = listenState === 'playing'
        ? `Mendengarkan halaman ${listenPage} dari ${total || '-'}`
        : listenState === 'paused'
            ? `Jeda — halaman ${listenPage}`
            : listenState === 'finished'
                ? 'Selesai — sampai halaman terakhir'
                : `Siap — mulai dari halaman ${page}`;
    const listenNavPage = listenState === 'playing' || listenState === 'paused' ? listenPage : page;

    // ===== Fitur Ringkasan AI (Gemini, lewat backend) =====
    // Teks yang diringkas diambil dari indeks teks yang sama dengan fitur
    // Dengerin Buku (sudah bersih dari running head/nomor halaman).
    const [summaryOpen, setSummaryOpen] = useState(false);
    const [sumMode, setSumMode] = useState('page'); // page | range | book
    const [rangeFrom, setRangeFrom] = useState(1);
    const [rangeTo, setRangeTo] = useState(1);
    const [sumBusy, setSumBusy] = useState(false);
    const [sumText, setSumText] = useState('');
    const [sumError, setSumError] = useState('');
    const [storedSummary, setStoredSummary] = useState(bookSummary || null);

    const pickSumMode = (next) => {
        setSumMode(next);
        setSumError('');
        if (next === 'range') {
            const from = pageRef.current;
            setRangeFrom(from);
            setRangeTo(total > 0 ? Math.min(from + 4, total) : from + 4);
            setSumText('');
        } else if (next === 'book') {
            // Ringkasan buku yang sudah tersimpan langsung ditampilkan.
            setSumText(storedSummary || '');
        } else {
            setSumText('');
        }
    };

    const toggleSummaryPanel = () => {
        if (summaryOpen) {
            setSummaryOpen(false);
        } else {
            setSummaryOpen(true);
            if (sumMode === 'book' && storedSummary) setSumText(storedSummary);
        }
    };

    // Kumpulkan teks bersih halaman from..to dari indeks teks TTS.
    const collectCleanText = async (from, to) => {
        const doc = pdfRef.current;
        if (!doc) return '';
        if (speechIndexPromiseRef.current) {
            try { await speechIndexPromiseRef.current; } catch { /* abaikan */ }
        }
        const parts = [];
        for (let n = from; n <= to; n += 1) {
            try {
                const t = await extractSpeechText(doc, n);
                if (t) parts.push(t);
            } catch {
                // halaman yang gagal diekstrak dilewati
            }
        }
        return parts.join('\n');
    };

    const runSummary = async () => {
        if (sumBusy || !pdfRef.current) return;
        setSumError('');
        setSumText('');

        let url = route('books.summary', book.id);
        let payload = null;

        if (sumMode === 'page') {
            setSumBusy(true);
            const text = await collectCleanText(pageRef.current, pageRef.current);
            payload = { mode: 'page', text };
        } else if (sumMode === 'range') {
            const from = parseInt(rangeFrom, 10);
            const to = parseInt(rangeTo, 10);
            if (Number.isNaN(from) || Number.isNaN(to) || from < 1 || to < from || (total > 0 && to > total)) {
                setSumError('Rentang halaman tidak valid.');
                return;
            }
            if (to - from + 1 > 20) {
                setSumError('Rentang maksimal 20 halaman sekali ringkas.');
                return;
            }
            setSumBusy(true);
            const text = await collectCleanText(from, to);
            payload = { mode: 'range', text };
        } else {
            if (storedSummary) {
                setSumText(storedSummary);
                return;
            }
            setSumBusy(true);
            const text = await collectCleanText(1, pdfRef.current.numPages);
            url = route('books.summary.book', book.id);
            payload = { text };
        }

        try {
            const res = await window.axios.post(url, payload);
            const data = res.data || {};
            if (data.error) {
                setSumError(data.error);
            } else if (data.summary) {
                setSumText(data.summary);
                if (sumMode === 'book') setStoredSummary(data.summary);
            } else {
                setSumError('Ringkasan gagal dibuat, coba lagi.');
            }
        } catch (err) {
            const serverMsg = err?.response?.data?.error || err?.response?.data?.message;
            setSumError(serverMsg || 'Ringkasan gagal dibuat, coba lagi.');
        } finally {
            setSumBusy(false);
        }
    };

    const submitJump = (e) => {
        e.preventDefault();
        const target = parseInt(jump, 10);
        if (Number.isNaN(target)) return;
        goTo(target);
        setJump('');
    };

    const setWrapRef = (n) => (el) => {
        if (el) wrapRefs.current.set(n, el);
        else wrapRefs.current.delete(n);
    };

    const setCanvasRef = (n) => (el) => {
        if (el) canvasRefs.current.set(n, el);
        else canvasRefs.current.delete(n);
    };

    const percent = total > 0 ? Math.round((page / total) * 100) : 0;

    return (
        <AppLayout>
            <Head title={`Membaca: ${book.title}`} />
            <div className={`mx-auto max-w-5xl px-4 py-6 ${night ? 'rounded-2xl bg-ink-bg text-white' : ''}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-extrabold">{book.title}</h1>
                        <p className="text-sm text-muted dark:text-darkmuted">{book.author?.name}</p>
                    </div>
                    <div className="flex items-center gap-1">
                        <button onClick={() => setScale(Math.max(0.6, scale - 0.2))} className="btn-secondary !px-3 !py-2" aria-label="Zoom out"><ZoomOut size={18} /></button>
                        <button onClick={() => setScale(Math.min(3, scale + 0.2))} className="btn-secondary !px-3 !py-2" aria-label="Zoom in"><ZoomIn size={18} /></button>
                        <button onClick={() => setNight(!night)} className="btn-secondary !px-3 !py-2" aria-label="Mode malam"><Moon size={18} /></button>
                        <button onClick={() => wrapRef.current?.requestFullscreen()} className="btn-secondary !px-3 !py-2" aria-label="Fullscreen"><Maximize size={18} /></button>
                        <button onClick={() => router.post(route('books.bookmark', book.id), { page, label: `Halaman ${page}` }, { preserveScroll: true })} className="btn-secondary !px-3 !py-2" aria-label="Bookmark halaman ini"><Bookmark size={18} /></button>
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <div className="flex overflow-hidden rounded-xl border border-line dark:border-ink-border" role="group" aria-label="Mode baca">
                        <button onClick={() => switchMode('single')} className={`px-4 py-2 text-sm font-semibold transition ${mode === 'single' ? 'bg-primary text-white' : 'bg-white text-black hover:text-primary dark:bg-ink-surface dark:text-white'}`}>1 Halaman</button>
                        <button onClick={() => switchMode('scroll')} className={`px-4 py-2 text-sm font-semibold transition ${mode === 'scroll' ? 'bg-primary text-white' : 'bg-white text-black hover:text-primary dark:bg-ink-surface dark:text-white'}`}>Scroll Semua</button>
                    </div>
                    <form onSubmit={submitJump} className="flex items-center gap-2">
                        <input type="number" min={1} max={total || undefined} value={jump} onChange={(e) => setJump(e.target.value)} placeholder="Ke halaman..." className="input !w-36" aria-label="Nomor halaman tujuan" />
                        <button type="submit" className="btn-secondary" disabled={!jump}>Lompat</button>
                    </form>
                    <button onClick={toggleListenPanel} className={`btn-secondary !px-3 !py-2 ${listenOpen || listenState === 'playing' ? '!bg-primary !text-white' : ''}`} aria-pressed={listenOpen} aria-label="Dengarkan buku">
                        <Volume2 size={18} /> Dengarkan
                    </button>
                    <button onClick={toggleSummaryPanel} className={`btn-secondary !px-3 !py-2 ${summaryOpen ? '!bg-primary !text-white' : ''}`} aria-pressed={summaryOpen} aria-label="Ringkasan AI">
                        <Sparkles size={18} /> Ringkasan
                    </button>
                </div>

                {summaryOpen && (
                    <div className="mt-4 rounded-2xl border border-line bg-white p-3 dark:border-ink-border dark:bg-ink-surface" role="region" aria-label="Ringkasan AI">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex overflow-hidden rounded-xl border border-line dark:border-ink-border" role="group" aria-label="Mode ringkasan">
                                <button onClick={() => pickSumMode('page')} className={`px-3 py-2 text-sm font-semibold transition ${sumMode === 'page' ? 'bg-primary text-white' : 'hover:text-primary'}`}>Halaman Ini</button>
                                <button onClick={() => pickSumMode('range')} className={`px-3 py-2 text-sm font-semibold transition ${sumMode === 'range' ? 'bg-primary text-white' : 'hover:text-primary'}`}>Rentang</button>
                                <button onClick={() => pickSumMode('book')} className={`px-3 py-2 text-sm font-semibold transition ${sumMode === 'book' ? 'bg-primary text-white' : 'hover:text-primary'}`}>Seluruh Buku</button>
                            </div>
                            {sumMode === 'range' && (
                                <span className="flex items-center gap-1.5 text-sm font-semibold">
                                    Hal.
                                    <input type="number" min={1} max={total || undefined} value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} className="input !w-20 !py-1.5" aria-label="Dari halaman" />
                                    s/d
                                    <input type="number" min={1} max={total || undefined} value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} className="input !w-20 !py-1.5" aria-label="Sampai halaman" />
                                </span>
                            )}
                            <button onClick={runSummary} disabled={sumBusy || !pdf || (sumMode === 'book' && !!storedSummary)} className="btn-primary !px-3 !py-2 disabled:opacity-40">
                                <Sparkles size={18} /> {sumMode === 'book' ? 'Buat Ringkasan Buku' : 'Ringkas'}
                            </button>
                        </div>
                        {sumMode === 'book' && storedSummary && !sumBusy && (
                            <p className="mt-2 text-xs font-semibold text-muted dark:text-darkmuted">Ringkasan buku ini sudah tersimpan — tampil langsung tanpa proses ulang.</p>
                        )}
                        {sumBusy && (
                            <p className="mt-3 text-sm font-semibold text-muted dark:text-darkmuted" role="status">
                                {sumMode === 'book' ? 'Sedang merangkum seluruh buku… ini bisa agak lama, jangan tutup halaman ini.' : 'Sedang merangkum…'}
                            </p>
                        )}
                        {sumError && <p className="mt-3 text-sm font-semibold text-primary" role="alert">{sumError}</p>}
                        {sumText && !sumBusy && (
                            <div className="mt-3 max-h-80 overflow-y-auto whitespace-pre-line rounded-xl bg-soft p-4 text-sm leading-relaxed dark:bg-ink-bg">{sumText}</div>
                        )}
                    </div>
                )}

                {listenOpen && (
                    <div className="mt-4 rounded-2xl border border-line bg-white p-3 dark:border-ink-border dark:bg-ink-surface" role="region" aria-label="Kontrol dengarkan buku">
                        {!ttsSupported ? (
                            <p className="text-sm font-semibold">Browser ini tidak mendukung fitur dengar. Gunakan Chrome.</p>
                        ) : (
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                <button onClick={toggleListenPlay} disabled={!pdf} className="btn-primary !px-3 !py-2 disabled:opacity-40">
                                    {listenState === 'playing' ? <Pause size={18} /> : <Play size={18} />} {listenState === 'playing' ? 'Jeda' : listenState === 'paused' ? 'Lanjut' : 'Putar'}
                                </button>
                                <button onClick={stopListening} disabled={listenState === 'idle' || listenState === 'finished'} className="btn-secondary !px-3 !py-2 disabled:opacity-40"><Square size={18} /> Berhenti</button>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => listenNav(-1)} disabled={!pdf || listenNavPage <= 1} className="btn-secondary !px-2 !py-2 disabled:opacity-40" aria-label="Halaman sebelumnya"><ChevronLeft size={18} /></button>
                                    <button onClick={() => listenNav(1)} disabled={!pdf || (total > 0 && listenNavPage >= total)} className="btn-secondary !px-2 !py-2 disabled:opacity-40" aria-label="Halaman berikutnya"><ChevronRight size={18} /></button>
                                </div>
                                <div className="flex items-center gap-1" role="group" aria-label="Kecepatan bicara">
                                    {[0.75, 1, 1.25, 1.5].map((r) => (
                                        <button key={r} onClick={() => setRate(r)} className={`rounded-lg border px-2.5 py-1.5 text-sm font-semibold transition ${rate === r ? 'border-primary bg-primary text-white' : 'border-line hover:border-primary hover:text-primary dark:border-ink-border'}`} aria-pressed={rate === r}>{r}×</button>
                                    ))}
                                </div>
                                <span className="text-sm font-semibold text-muted dark:text-darkmuted" role="status">{listenStatus}</span>
                            </div>
                        )}
                    </div>
                )}

                <div className="mt-4">
                    <div className="mb-1 flex justify-between text-sm font-semibold"><span>Halaman {page} dari {total || '-'}</span><span>{percent}%</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-line dark:bg-ink-border">
                        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
                    </div>
                </div>

                <div ref={wrapRef} className={`mt-4 flex justify-center overflow-auto rounded-2xl p-2 sm:p-4 [&_canvas]:h-auto [&_canvas]:max-w-full ${night ? 'bg-black' : 'bg-soft dark:bg-ink-surface'}`}>
                    {pdfUrl && loadError ? (
                        <div className="max-w-md py-16 text-center">
                            <p className="font-bold">PDF gagal dimuat di penampil</p>
                            <p className="mt-1 text-sm text-muted dark:text-darkmuted">{loadError}</p>
                            <a href={pdfUrl} target="_blank" rel="noreferrer" className="btn-primary mt-4 inline-flex">Buka PDF langsung</a>
                        </div>
                    ) : pdfUrl ? (
                        mode === 'single' ? (
                            <div className="flex flex-col items-center">
                                {loading && <p className="py-10 text-sm font-semibold text-muted dark:text-darkmuted">Memuat PDF...</p>}
                                <canvas ref={canvasRef} className={night ? 'invert' : ''} />
                            </div>
                        ) : (
                            <div className="flex w-full flex-col items-center">
                                {loading && <p className="py-10 text-sm font-semibold text-muted dark:text-darkmuted">Memuat PDF...</p>}
                                {pdf && Array.from({ length: total }, (_, i) => i + 1).map((n) => (
                                    <div
                                        key={n}
                                        ref={setWrapRef(n)}
                                        data-page={n}
                                        className="relative mb-4 scroll-mt-24 bg-white shadow last:mb-0"
                                        style={pageSize ? { width: pageSize.width * scale, maxWidth: '100%', aspectRatio: `${pageSize.width} / ${pageSize.height}` } : { width: '100%', aspectRatio: '1 / 1.414' }}
                                    >
                                        <canvas ref={setCanvasRef(n)} className={night ? 'invert' : ''} style={{ display: 'block', width: '100%', height: '100%' }} />
                                        <span className="absolute bottom-2 right-3 rounded bg-black/50 px-2 py-0.5 text-xs font-semibold text-white">{n}</span>
                                    </div>
                                ))}
                            </div>
                        )
                    ) : (
                        <div className="max-w-md py-16 text-center">
                            <p className="font-bold">File PDF belum tersedia</p>
                            <p className="mt-1 text-sm text-muted dark:text-darkmuted">Admin dapat mengunggah PDF buku ini melalui dashboard Filament. Progress, bookmark, dan catatan tetap bisa dipakai setelah PDF tersedia.</p>
                        </div>
                    )}
                </div>

                {mode === 'single' && (
                    <div className="mt-4 flex items-center justify-center gap-3">
                        <button onClick={() => goTo(page - 1)} disabled={page <= 1} className="btn-secondary disabled:opacity-40"><ChevronLeft size={18} /> Sebelumnya</button>
                        <button onClick={() => goTo(page + 1)} disabled={total > 0 && page >= total} className="btn-primary disabled:opacity-40">Selanjutnya <ChevronRight size={18} /></button>
                    </div>
                )}

                {bookmarks?.length > 0 && (
                    <div className="mt-6 flex flex-wrap gap-2">
                        {bookmarks.map((b) => (
                            <button key={b.id} onClick={() => goTo(b.page)} className="rounded-full border border-line px-3 py-1.5 text-sm font-medium transition hover:border-primary hover:text-primary dark:border-ink-border">
                                <Bookmark size={14} className="mr-1 inline" /> Hal. {b.page}{b.label ? ` - ${b.label}` : ''}
                            </button>
                        ))}
                    </div>
                )}

                <form
                    onSubmit={(e) => { e.preventDefault(); router.post(route('books.notes.store', book.id), { page, body: note, title: `Catatan halaman ${page}` }, { preserveScroll: true }); }}
                    className="card mt-6 p-5"
                >
                    <label className="flex items-center gap-2 font-bold"><NotebookPen className="text-primary" size={18} /> Catatan pribadi - halaman {page}</label>
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} className="input mt-3" rows={3} placeholder="Tulis catatanmu untuk halaman ini..." />
                    <button className="btn-primary mt-3" disabled={!note.trim()}>Simpan Catatan</button>
                </form>

                {notes?.length > 0 && (
                    <div className="card mt-6 p-5">
                        <p className="flex items-center gap-2 font-bold"><NotebookPen className="text-primary" size={18} /> Catatan tersimpan di buku ini</p>
                        <div className="mt-3 space-y-3">
                            {notes.map((n) => (
                                <div key={n.id} className="flex items-start justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0 dark:border-ink-border">
                                    <div>
                                        <button onClick={() => goTo(n.page)} className="text-sm font-semibold text-primary transition hover:underline">Halaman {n.page}</button>
                                        <p className="mt-1 text-sm text-muted dark:text-darkmuted">{n.body}</p>
                                    </div>
                                    <button onClick={() => router.delete(route('notes.destroy', n.id), { preserveScroll: true })} className="rounded-full p-2 text-primary transition hover:bg-soft dark:hover:bg-ink-bg" aria-label="Hapus catatan"><Trash2 size={16} /></button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
