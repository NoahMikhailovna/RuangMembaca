import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Bookmark as BookmarkIcon, CheckCircle2, Clock, DoorOpen, FolderOpen, Heart, History, Home, LibraryBig, LogIn, Maximize, Minimize, MousePointerClick, PenLine, Search, Sparkles, Upload, X, XCircle } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';

const SPINE_COLORS = ['#7F1D1D', '#1F2937', '#78350F', '#14532D', '#1E3A8A', '#581C87', '#374151', '#991B1B', '#0F766E', '#9A3412'];

function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = word;
            if (lines.length >= maxLines) break;
        } else {
            line = test;
        }
    }
    if (line && lines.length < maxLines) lines.push(line);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
        lines[maxLines - 1] = lines[maxLines - 1].replace(/…?$/, '…');
    }
    return lines;
}

function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return [canvas, canvas.getContext('2d')];
}

/** Tekstur plakat label zona (papan gelap, teks putih + aksen merah). */
function makePlaqueTexture(THREE, title, sub) {
    const [canvas, ctx] = makeCanvas(512, 224);
    ctx.fillStyle = '#171210';
    ctx.fillRect(0, 0, 512, 224);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 210, 512, 14);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 54px Inter, Arial, sans-serif';
    const titleLines = wrapLines(ctx, title, 460, 2);
    const startY = sub ? 92 : 128;
    titleLines.forEach((l, i) => ctx.fillText(l, 256, startY + i * 58));
    if (sub) {
        ctx.fillStyle = '#FCA5A5';
        ctx.font = '500 30px Inter, Arial, sans-serif';
        wrapLines(ctx, sub, 460, 1).forEach((l) => ctx.fillText(l, 256, 196));
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** Tekstur judul kecil di bawah buku pilihan. */
function makeTitleTexture(THREE, title) {
    const [canvas, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = '#241A12';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 40px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    wrapLines(ctx, title, 470, 2).forEach((l, i) => ctx.fillText(l, 256, 56 + i * 44));
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Sampul cadangan (digambar dari judul) selama cover asli dimuat / bila tidak ada. */
function makeFallbackCoverTexture(THREE, book, colorCss) {
    const [canvas, ctx] = makeCanvas(256, 384);
    ctx.fillStyle = colorCss;
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(18, 18, 220, 348);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '800 27px Inter, Arial, sans-serif';
    wrapLines(ctx, book.title, 200, 6).forEach((l, i) => ctx.fillText(l, 128, 92 + i * 34));
    if (book.author) {
        ctx.font = '500 19px Inter, Arial, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        wrapLines(ctx, book.author, 200, 2).forEach((l, i) => ctx.fillText(l, 128, 316 + i * 24));
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Tekstur lantai kayu dari canvas (papan + serat sederhana). */
function makeWoodTexture(THREE) {
    const [canvas, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#9C6B43';
    ctx.fillRect(0, 0, 512, 512);
    const shades = ['#A17147', '#96683F', '#A9794E', '#8F6238'];
    for (let row = 0; row < 8; row++) {
        ctx.fillStyle = shades[row % shades.length];
        ctx.fillRect(0, row * 64, 512, 64);
        ctx.fillStyle = 'rgba(60,35,15,0.55)';
        ctx.fillRect(0, row * 64, 512, 3);
        // sambungan papan
        const joint = ((row * 197) % 380) + 40;
        ctx.fillRect(joint, row * 64, 3, 64);
        // serat kayu
        ctx.strokeStyle = 'rgba(70,45,20,0.18)';
        ctx.lineWidth = 1.4;
        for (let g = 0; g < 5; g++) {
            const gy = row * 64 + 10 + g * 12 + ((row * 31 + g * 17) % 6);
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.bezierCurveTo(150, gy + 3, 330, gy - 3, 512, gy + 2);
            ctx.stroke();
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2.4);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** Tekstur punggung buku: warna dasar + judul vertikal + pita merah brand. */
function makeSpineTexture(THREE, title, colorCss) {
    const [canvas, ctx] = makeCanvas(128, 512);
    ctx.fillStyle = colorCss;
    ctx.fillRect(0, 0, 128, 512);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, 10, 512);
    ctx.fillRect(118, 0, 10, 512);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 0, 128, 30);
    ctx.fillRect(0, 482, 128, 30);
    ctx.strokeStyle = 'rgba(247,241,227,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, 48); ctx.lineTo(114, 48); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 464); ctx.lineTo(114, 464); ctx.stroke();
    ctx.save();
    ctx.translate(82, 452);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '600 29px Inter, Arial, sans-serif';
    ctx.fillStyle = '#F7F1E3';
    ctx.textAlign = 'left';
    let t = String(title || '');
    while (t.length > 1 && ctx.measureText(t).width > 392) t = t.slice(0, -1);
    if (t !== String(title || '')) t = `${t.trimEnd()}…`;
    ctx.fillText(t, 0, 10);
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function webglAvailable() {
    try {
        const canvas = document.createElement('canvas');
        return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
    } catch {
        return false;
    }
}

/**
 * Bangun satu ruangan perpustakaan 3D.
 * Mengembalikan fungsi cleanup. hooks: { onHover(label|null), onReady() }.
 */
function buildRoom(THREE, container, data, hooks) {
    const { shelfBooks, featuredBooks, urls } = data;
    let disposed = false;
    const disposables = [];
    const track = (obj) => { disposables.push(obj); return obj; };

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a120b);

    const camera = new THREE.PerspectiveCamera(68, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 1.65, 1.4);

    scene.add(new THREE.HemisphereLight(0xfff6e8, 0x7a5c3e, 1.05));
    scene.add(new THREE.AmbientLight(0xffffff, 0.25));
    const sun = new THREE.DirectionalLight(0xffe8c4, 1.6);
    sun.position.set(4, 6, 3);
    scene.add(sun);

    const std = (opts) => track(new THREE.MeshStandardMaterial(opts));
    const wood = std({ color: 0x6b4226, roughness: 0.85 });
    const woodDark = std({ color: 0x4a2c17, roughness: 0.9 });
    const pagesMat = std({ color: 0xf1e6ce, roughness: 1 });

    const interactives = [];
    const markInteractive = (mesh, label, url, noZoom = false) => {
        mesh.userData.label = label;
        mesh.userData.url = url;
        mesh.userData.noZoom = noZoom;
        interactives.push(mesh);
    };

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');
    // Kemajuan muat sampul untuk layar loading: ruangan dinyatakan siap
    // bila semua sampul selesai (berhasil/gagal) DAN bingkai pertama
    // sudah digambar.
    let coversTotal = 0;
    let coversSettled = 0;
    let firstFrameDone = false;
    let readySent = false;
    const maybeReady = () => {
        if (readySent || disposed) return;
        if (firstFrameDone && coversSettled >= coversTotal) {
            readySent = true;
            hooks.onReady();
        }
    };
    const loadCover = (url, apply) => {
        if (!url) return;
        coversTotal += 1;
        textureLoader.load(url, (tex) => {
            coversSettled += 1;
            if (hooks.onProgress) hooks.onProgress(coversSettled, coversTotal);
            if (disposed) { tex.dispose(); maybeReady(); return; }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            track(tex);
            apply(tex);
            maybeReady();
        }, undefined, () => {
            coversSettled += 1;
            if (hooks.onProgress) hooks.onProgress(coversSettled, coversTotal);
            maybeReady();
        });
    };

    const makeBook = (book, index, w = 0.52, h = 0.78, t = 0.09) => {
        const spineCss = SPINE_COLORS[index % SPINE_COLORS.length];
        const spine = std({ color: new THREE.Color(spineCss), roughness: 0.85 });
        const coverMat = std({ roughness: 0.55 });
        coverMat.map = track(makeFallbackCoverTexture(THREE, book, spineCss));
        loadCover(book.cover_url, (tex) => { coverMat.map = tex; coverMat.needsUpdate = true; });
        const geo = track(new THREE.BoxGeometry(w, h, t));
        const mesh = new THREE.Mesh(geo, [spine, spine, pagesMat, spine, coverMat, spine]);
        markInteractive(mesh, book.title, urls.book(book.slug));
        return mesh;
    };

    const makeSpineBook = (book, index, h, t) => {
        const spineCss = SPINE_COLORS[index % SPINE_COLORS.length];
        const side = std({ color: new THREE.Color(spineCss), roughness: 0.9 });
        const front = std({ roughness: 0.8 });
        front.map = track(makeSpineTexture(THREE, book.title, spineCss));
        const geo = track(new THREE.BoxGeometry(t, h, 0.19));
        const mesh = new THREE.Mesh(geo, [side, side, pagesMat, side, front, side]);
        markInteractive(mesh, book.title, urls.book(book.slug));
        return mesh;
    };

    const makeGenericBook = (index, w, h, t) => {
        const spine = std({ color: new THREE.Color(SPINE_COLORS[(index * 3 + 1) % SPINE_COLORS.length]), roughness: 0.9 });
        const geo = track(new THREE.BoxGeometry(w, h, t));
        return new THREE.Mesh(geo, [spine, spine, pagesMat, spine, spine, spine]);
    };

    const makePlaque = (title, sub, w, h, label, url) => {
        const mat = std({ roughness: 0.7 });
        mat.map = track(makePlaqueTexture(THREE, title, sub));
        const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), mat);
        if (url) markInteractive(mesh, label || title, url);
        return mesh;
    };

    // ---------- Ruangan ----------
    const room = new THREE.Group();
    scene.add(room);
    const addBox = (w, h, d, mat, x, y, z, parent = room) => {
        const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    };

    const floorMat = std({ roughness: 1 });
    floorMat.map = track(makeWoodTexture(THREE));
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(13, 10)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    room.add(floor);
    const rug = new THREE.Mesh(track(new THREE.CircleGeometry(2.3, 40)), std({ color: 0x991b1b, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.012, 0.4);
    room.add(rug);
    const rugInner = new THREE.Mesh(track(new THREE.CircleGeometry(1.45, 40)), std({ color: 0xf3ead9, roughness: 1 }));
    rugInner.rotation.x = -Math.PI / 2; rugInner.position.set(0, 0.02, 0.4);
    room.add(rugInner);
    const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(13, 10)), std({ color: 0xefe7d7, roughness: 1 }));
    ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 4.4;
    room.add(ceiling);
    [-3, 0, 3].forEach((z) => addBox(13, 0.18, 0.24, woodDark, 0, 4.28, z));

    const wallMat = std({ color: 0xf5eddd, roughness: 1 });
    const mkWall = (w, x, y, z, rotY) => {
        const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, 4.4)), wallMat);
        m.position.set(x, y, z); m.rotation.y = rotY;
        room.add(m);
    };
    mkWall(13, 0, 2.2, -5, 0);
    mkWall(10, -6.5, 2.2, 0, Math.PI / 2);
    mkWall(10, 6.5, 2.2, 0, -Math.PI / 2);
    // Dinding selatan TIDAK utuh: ada lubang pintu keluar selebar
    // x -0.67..0.67, y 0..2.3 di tengah — di baliknya terbentang
    // diorama luar (jalanan & langit). Saat pintu tertutup, daun pintu
    // menutup lubang ini; segmen kiri/kanan + ambang atas menyisakan
    // pemandangan luar hanya lewat pintu yang terbuka.
    const mkSouth = (w, h, x, y) => {
        const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), wallMat);
        m.position.set(x, y, 5); m.rotation.y = Math.PI;
        room.add(m);
    };
    mkSouth(5.83, 4.4, -3.585, 2.2);
    mkSouth(5.83, 4.4, 3.585, 2.2);
    mkSouth(1.34, 2.1, 0, 3.35);
    // Rangka ungkap (reveal) di kedalaman lubang, menutup celah antara
    // kusen pintu dan tepi lubang dinding.
    addBox(0.1, 2.3, 0.18, woodDark, -0.62, 1.15, 5.0);
    addBox(0.1, 2.3, 0.18, woodDark, 0.62, 1.15, 5.0);
    addBox(1.34, 0.12, 0.18, woodDark, 0, 2.33, 5.0);
    // Ambang pintu di lantai.
    addBox(1.3, 0.035, 0.36, woodDark, 0, 0.018, 4.95);
    const trimMat = std({ color: 0xdc2626, roughness: 0.6 });
    addBox(13, 0.16, 0.05, trimMat, 0, 0.08, -4.97);
    addBox(5.83, 0.16, 0.05, trimMat, -3.585, 0.08, 4.97);
    addBox(5.83, 0.16, 0.05, trimMat, 3.585, 0.08, 4.97);
    addBox(0.05, 0.16, 10, trimMat, -6.47, 0.08, 0);
    addBox(0.05, 0.16, 10, trimMat, 6.47, 0.08, 0);

    // Panel bawah dinding (dua tone: kayu hangat di bawah, krem di atas)
    addBox(13, 1.02, 0.04, wood, 0, 0.59, -4.96);
    addBox(5.83, 1.02, 0.04, wood, -3.585, 0.59, 4.96);
    addBox(5.83, 1.02, 0.04, wood, 3.585, 0.59, 4.96);
    addBox(0.04, 1.02, 10, wood, -6.46, 0.59, 0);
    addBox(0.04, 1.02, 10, wood, 6.46, 0.59, 0);
    addBox(13, 0.07, 0.06, woodDark, 0, 1.13, -4.96);
    addBox(5.83, 0.07, 0.06, woodDark, -3.585, 1.13, 4.96);
    addBox(5.83, 0.07, 0.06, woodDark, 3.585, 1.13, 4.96);
    addBox(0.06, 0.07, 10, woodDark, -6.46, 1.13, 0);
    addBox(0.06, 0.07, 10, woodDark, 6.46, 1.13, 0);

    // ---------- Jendela bercahaya (dinding barat, sisi selatan) ----------
    const winCanvas = document.createElement('canvas');
    winCanvas.width = 256; winCanvas.height = 192;
    const wctx = winCanvas.getContext('2d');
    const grad = wctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, '#FFF7DC');
    grad.addColorStop(0.62, '#FDE9B8');
    grad.addColorStop(1, '#F5C97B');
    wctx.fillStyle = grad;
    wctx.fillRect(0, 0, 256, 192);
    wctx.fillStyle = 'rgba(255,214,120,0.9)';
    wctx.beginPath(); wctx.arc(178, 52, 24, 0, Math.PI * 2); wctx.fill();
    wctx.fillStyle = 'rgba(122,154,92,0.75)';
    wctx.beginPath();
    wctx.moveTo(0, 192); wctx.lineTo(0, 148); wctx.quadraticCurveTo(70, 122, 140, 146); wctx.quadraticCurveTo(205, 164, 256, 142); wctx.lineTo(256, 192); wctx.closePath(); wctx.fill();
    wctx.fillStyle = 'rgba(84,120,62,0.85)';
    wctx.beginPath();
    wctx.moveTo(0, 192); wctx.lineTo(0, 168); wctx.quadraticCurveTo(90, 148, 170, 168); wctx.quadraticCurveTo(220, 180, 256, 166); wctx.lineTo(256, 192); wctx.closePath(); wctx.fill();
    const winTex = track(new THREE.CanvasTexture(winCanvas));
    winTex.colorSpace = THREE.SRGBColorSpace;
    const winGlowMat = new THREE.MeshBasicMaterial({ map: winTex });
    disposables.push(winGlowMat);
    const winGlow = new THREE.Mesh(track(new THREE.PlaneGeometry(2.4, 1.7)), winGlowMat);
    winGlow.position.set(-6.47, 2.45, 2.6);
    winGlow.rotation.y = Math.PI / 2;
    room.add(winGlow);
    addBox(0.07, 0.09, 2.56, woodDark, -6.44, 3.34, 2.6);
    addBox(0.07, 0.09, 2.56, woodDark, -6.44, 1.56, 2.6);
    addBox(0.07, 1.86, 0.09, woodDark, -6.44, 2.45, 1.36);
    addBox(0.07, 1.86, 0.09, woodDark, -6.44, 2.45, 3.84);
    addBox(0.05, 1.7, 0.05, woodDark, -6.45, 2.45, 2.6);
    addBox(0.05, 0.05, 2.4, woodDark, -6.45, 2.45, 2.6);
    addBox(0.14, 0.06, 2.7, wood, -6.4, 1.5, 2.6);
    const winLight = new THREE.PointLight(0xffe2ae, 7, 8, 2);
    winLight.position.set(-5.7, 2.4, 2.6);
    scene.add(winLight);

    // ---------- Lampu gantung di tengah ruangan ----------
    const pendantLight = new THREE.PointLight(0xffd9a0, 16, 11, 2);
    pendantLight.position.set(0, 3.35, 0.4);
    scene.add(pendantLight);
    const shadeMat = std({ color: 0x991b1b, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide });
    const bulbMat = std({ color: 0xfff2cf, emissive: 0xffca7a, emissiveIntensity: 2.2, roughness: 0.4 });
    [-2.2, 0, 2.2].forEach((x) => {
        const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8)), woodDark);
        cord.position.set(x, 4.04, 0.4);
        room.add(cord);
        const shade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.3, 0.3, 20, 1, true)), shadeMat);
        shade.position.set(x, 3.6, 0.4);
        room.add(shade);
        const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.075, 14, 12)), bulbMat);
        bulb.position.set(x, 3.48, 0.4);
        room.add(bulb);
    });

    // ---------- Rak Buku (dinding utara) ----------
    const shelf = new THREE.Group();
    shelf.position.set(0, 0, -4.68);
    room.add(shelf);
    const SW = 9.6, SH = 3.3, SD = 0.5;
    addBox(0.12, SH, SD, wood, -(SW / 2 - 0.06), SH / 2, 0, shelf);
    addBox(0.12, SH, SD, wood, SW / 2 - 0.06, SH / 2, 0, shelf);
    addBox(SW, 0.12, SD, wood, 0, SH - 0.06, 0, shelf);
    addBox(SW, 0.18, SD, wood, 0, 0.09, 0, shelf);
    addBox(SW, SH, 0.05, woodDark, 0, SH / 2, -SD / 2 + 0.03, shelf);
    const rowBase = [0.22, 1.24, 2.26];
    rowBase.forEach((y) => addBox(SW - 0.24, 0.07, SD - 0.06, wood, 0, y, 0, shelf));
    const shelfHit = addBox(SW, SH, 0.1, std({ color: 0x000000, roughness: 1, transparent: true, opacity: 0, depthWrite: false }), 0, SH / 2, -0.2, shelf);
    // Area rak TIDAK lagi navigasi ke halaman katalog: membuka panel
    // pilihan buku di dalam pengalaman 3D.
    markInteractive(shelfHit, 'Rak Buku — pilih buku', null, true);
    shelfHit.userData.action = 'catalog';

    // Susunan rak: rapat & natural — per baris ada 1 buku muka-cover asli,
    // 7 buku asli berjajar dari punggung (judul terbaca), dan klaster pengisi
    // (satu kotak bertekstur banyak punggung buku) agar rak penuh tapi ringan.
    let gSeed = 7;
    const nextRand = (mod) => { gSeed = (gSeed * 137 + 61) % 9973; return gSeed % mod; };
    const makeCluster = (w) => {
        const [canvas, ctx] = makeCanvas(512, 256);
        ctx.fillStyle = '#2A1B10';
        ctx.fillRect(0, 0, 512, 256);
        let cx = 0;
        while (cx < 512) {
            const sw = 20 + nextRand(26);
            const top = 6 + nextRand(38);
            const color = SPINE_COLORS[nextRand(SPINE_COLORS.length)];
            ctx.fillStyle = color;
            ctx.fillRect(cx, top, sw, 256 - top);
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.fillRect(cx, top, 3, 256 - top);
            ctx.fillRect(cx + sw - 3, top, 3, 256 - top);
            if (nextRand(3) === 0) {
                ctx.fillStyle = '#DC2626';
                ctx.fillRect(cx, top + 14, sw, 7);
            }
            if (nextRand(2) === 0) {
                ctx.fillStyle = 'rgba(247,241,227,0.5)';
                ctx.fillRect(cx + sw / 2 - 1, top + 44, 2, 60 + nextRand(70));
            }
            cx += sw + 2;
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        track(tex);
        const front = std({ roughness: 0.9 });
        front.map = tex;
        const side = std({ color: 0x3a2415, roughness: 1 });
        const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.8, 0.18)), [side, side, pagesMat, side, front, side]);
        return mesh;
    };
    rowBase.forEach((baseY, r) => {
        const face = shelfBooks[r * 8];
        const spines = shelfBooks.slice(r * 8 + 1, r * 8 + 8);
        const items = [{ kind: 'cluster', w: 2.1 + nextRand(5) / 10 }];
        if (face) items.push({ kind: 'face', book: face, idx: r * 8, w: 0.58 });
        spines.forEach((b, j) => {
            items.push({ kind: 'spine', book: b, idx: r * 8 + 1 + j, w: 0.085 + nextRand(4) * 0.012 });
            if (j % 3 === 1) items.push({ kind: 'gen', w: 0.07 + nextRand(4) * 0.012 });
        });
        items.push({ kind: 'cluster', w: 2.5 + nextRand(5) / 10 });
        items.push({ kind: 'cluster', w: 2.2 + nextRand(5) / 10 });
        let total = items.reduce((s, it) => s + it.w, 0);
        const lastCluster = items[items.length - 1];
        lastCluster.w += Math.max(0, (SW - 1.1) - total);
        total = items.reduce((s, it) => s + it.w, 0);
        let x = -total / 2;
        addBox(0.05, 0.3, 0.2, woodDark, x - 0.06, baseY + 0.035 + 0.15, 0.02, shelf);
        items.forEach((it) => {
            const cx = x + it.w / 2;
            if (it.kind === 'face') {
                const mesh = makeBook(it.book, it.idx, 0.55, 0.82, 0.09);
                mesh.position.set(cx, baseY + 0.035 + 0.41, 0.05);
                shelf.add(mesh);
            } else if (it.kind === 'spine') {
                const h = 0.74 + nextRand(13) / 100;
                const mesh = makeSpineBook(it.book, it.idx, h, it.w);
                mesh.position.set(cx, baseY + 0.035 + h / 2, 0.02);
                shelf.add(mesh);
            } else if (it.kind === 'gen') {
                const h = 0.64 + nextRand(15) / 100;
                const mesh = makeGenericBook(gSeed, it.w, h, 0.18);
                mesh.position.set(cx, baseY + 0.035 + h / 2, 0.02);
                shelf.add(mesh);
            } else {
                const mesh = makeCluster(it.w);
                mesh.position.set(cx, baseY + 0.035 + 0.4, 0.02);
                shelf.add(mesh);
            }
            x += it.w + 0.012;
        });
        addBox(0.05, 0.3, 0.2, woodDark, x + 0.04, baseY + 0.035 + 0.15, 0.02, shelf);
    });
    const shelfPlaque = makePlaque('RAK BUKU', 'Ketuk untuk memilih buku', 3.4, 0.62);
    shelfPlaque.position.set(0, 3.78, -4.72);
    room.add(shelfPlaque);
    markInteractive(shelfPlaque, 'Rak Buku — pilih buku', null);
    shelfPlaque.userData.action = 'catalog';

    // ---------- Dinding Pilihan (dinding timur) ----------
    const wallBooks = featuredBooks.slice(0, 4);
    const frameMat = std({ color: 0x2b2118, roughness: 0.6 });
    wallBooks.forEach((book, i) => {
        const g = new THREE.Group();
        const z = (i - (wallBooks.length - 1) / 2) * 2.05;
        g.position.set(6.42, 2.02, z);
        g.rotation.y = -Math.PI / 2;
        room.add(g);
        const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 1.74, 0.07)), frameMat);
        g.add(frame);
        markInteractive(frame, book.title, urls.book(book.slug));
        const coverMat = std({ roughness: 0.5 });
        coverMat.map = track(makeFallbackCoverTexture(THREE, book, SPINE_COLORS[i % SPINE_COLORS.length]));
        loadCover(book.cover_url, (tex) => { coverMat.map = tex; coverMat.needsUpdate = true; });
        const cover = new THREE.Mesh(track(new THREE.PlaneGeometry(1.06, 1.59)), coverMat);
        cover.position.z = 0.045;
        g.add(cover);
        markInteractive(cover, book.title, urls.book(book.slug));
        const titleMat = std({ roughness: 0.8 });
        titleMat.map = track(makeTitleTexture(THREE, book.title));
        const titlePlane = new THREE.Mesh(track(new THREE.PlaneGeometry(1.24, 0.31)), titleMat);
        titlePlane.position.set(0, -1.06, 0.02);
        g.add(titlePlane);
    });
    const featuredPlaque = makePlaque('DINDING PILIHAN', 'Buku unggulan Ruang Membaca', 3.4, 0.62, 'Dinding Pilihan', wallBooks[0] ? urls.book(wallBooks[0].slug) : urls.catalog);
    featuredPlaque.position.set(6.46, 3.42, 0);
    featuredPlaque.rotation.y = -Math.PI / 2;
    room.add(featuredPlaque);

    // ---------- Galeri Lukisan (dinding barat) ----------
    // Dua lukisan domain publik berbingkai emas di dinding barat
    // (sisi utara dinding barat). Klik lukisan membuka
    // panel keterangannya di dalam ruangan (hooks.onOpenPainting).
    const goldMat = std({ color: 0xa9832f, roughness: 0.45, metalness: 0.55 });
    const makePaintingLabelTexture = (title, artist) => {
        const [canvas, ctx] = makeCanvas(512, 144);
        ctx.fillStyle = '#241A12';
        ctx.fillRect(0, 0, 512, 144);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.font = '700 38px Inter, Arial, sans-serif';
        wrapLines(ctx, title, 470, 1).forEach((l) => ctx.fillText(l, 256, 58));
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '500 29px Inter, Arial, sans-serif';
        wrapLines(ctx, artist, 470, 1).forEach((l) => ctx.fillText(l, 256, 106));
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    };
    const addPainting = ({ id, title, artist, img, w, h, z }) => {
        const g = new THREE.Group();
        g.position.set(-6.44, 2.28, z);
        g.rotation.y = Math.PI / 2;
        room.add(g);
        const frame = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.07)), goldMat);
        g.add(frame);
        const artMat = std({ roughness: 0.6 });
        artMat.map = track(makeFallbackCoverTexture(THREE, { title, author: artist }, '#3B2F4A'));
        loadCover(img, (tex) => { artMat.map = tex; artMat.needsUpdate = true; });
        const art = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), artMat);
        art.position.z = 0.045;
        g.add(art);
        [frame, art].forEach((m) => {
            markInteractive(m, `${title} — ${artist}`, null);
            m.userData.action = 'painting';
            m.userData.paintingId = id;
        });
        const labelMat = std({ roughness: 0.8 });
        labelMat.map = track(makePaintingLabelTexture(title, artist));
        const label = new THREE.Mesh(track(new THREE.PlaneGeometry(Math.min(w, 1.15), 0.32)), labelMat);
        label.position.set(0, -(h / 2) - 0.27, 0.02);
        g.add(label);
    };
    addPainting({ id: 'starry', title: 'Malam Berbintang', artist: 'Vincent van Gogh', img: '/images/paintings/malam-berbintang.jpg', w: 1.5, h: 1.19, z: -0.55 });
    addPainting({ id: 'mona', title: 'Mona Lisa', artist: 'Leonardo da Vinci', img: '/images/paintings/mona-lisa.jpg', w: 0.86, h: 1.28, z: -2.85 });

    // ---------- Meja Penulis (dinding selatan, barat) ----------
    const authorPlaque = makePlaque('MEJA PENULIS', 'Jadi penulis & terbitkan karyamu', 2.6, 0.95);
    authorPlaque.position.set(-3.4, 2.55, 4.96);
    authorPlaque.rotation.y = Math.PI;
    room.add(authorPlaque);
    markInteractive(authorPlaque, 'Meja Penulis', null);
    authorPlaque.userData.action = 'author';
    const desk = new THREE.Group();
    desk.position.set(-3.4, 0, 4.3);
    room.add(desk);
    const deskParts = [
        addBox(2.0, 0.09, 0.85, wood, 0, 0.76, 0, desk),
        addBox(0.07, 0.72, 0.8, woodDark, -0.93, 0.38, 0, desk),
        addBox(0.07, 0.72, 0.8, woodDark, 0.93, 0.38, 0, desk),
    ];
    const laptopBase = addBox(0.54, 0.03, 0.37, std({ color: 0x1f2937, roughness: 0.5 }), 0, 0.82, 0.02, desk);
    const laptopScreen = addBox(0.54, 0.35, 0.02, std({ color: 0x111827, roughness: 0.4, emissive: 0x1e3a8a, emissiveIntensity: 0.35 }), 0, 0.98, -0.18, desk);
    laptopScreen.rotation.x = -0.28;
    const paper = addBox(0.3, 0.015, 0.42, std({ color: 0xffffff, roughness: 1 }), 0.62, 0.815, 0.05, desk);
    paper.rotation.y = 0.25;
    deskParts.push(laptopBase, laptopScreen, paper);
    deskParts.forEach((p) => { markInteractive(p, 'Meja Penulis', null, true); p.userData.action = 'author'; });

    // ---------- Rak Saya (dinding selatan, timur) ----------
    const myPlaque = makePlaque('RAK SAYA', 'Bookmark, riwayat & favoritmu', 2.6, 0.95);
    myPlaque.position.set(3.4, 2.55, 4.96);
    myPlaque.rotation.y = Math.PI;
    room.add(myPlaque);
    markInteractive(myPlaque, 'Rak Saya', null);
    myPlaque.userData.action = 'shelf';
    const mini = new THREE.Group();
    mini.position.set(3.4, 0, 4.72);
    room.add(mini);
    const MW = 2.2, MH = 1.9;
    addBox(0.09, MH, 0.34, wood, -(MW / 2 - 0.045), MH / 2, 0, mini);
    addBox(0.09, MH, 0.34, wood, MW / 2 - 0.045, MH / 2, 0, mini);
    addBox(MW, 0.09, 0.34, wood, 0, MH - 0.045, 0, mini);
    addBox(MW, 0.12, 0.34, wood, 0, 0.06, 0, mini);
    addBox(MW, MH, 0.04, woodDark, 0, MH / 2, 0.15, mini);
    [0.14, 0.98].forEach((y) => addBox(MW - 0.18, 0.06, 0.3, wood, 0, y, 0, mini));
    const miniHit = addBox(MW, MH, 0.1, std({ color: 0x000000, roughness: 1, transparent: true, opacity: 0, depthWrite: false }), 0, MH / 2, 0.1, mini);
    markInteractive(miniHit, 'Rak Saya', null, true);
    miniHit.userData.action = 'shelf';
    let gi = 0;
    [0.17, 1.01].forEach((baseY) => {
        let x = -MW / 2 + 0.22;
        while (x < MW / 2 - 0.3) {
            const h = 0.52 + ((gi * 37) % 14) / 100;
            const t = 0.07 + ((gi * 13) % 4) / 100;
            const b = makeGenericBook(gi, t, h, 0.24);
            b.position.set(x + t / 2, baseY + 0.03 + h / 2, 0);
            mini.add(b);
            markInteractive(b, 'Rak Saya', null);
            b.userData.action = 'shelf';
            x += t + 0.025;
            gi += 1;
        }
    });

    // ---------- Pintu Keluar (dinding selatan, tengah) ----------
    // Di antara Meja Penulis (barat) dan Rak Saya (timur); terlihat saat
    // pengunjung memutar pandangan ke belakang. Diklik → animasi keluar.
    let doorPivot = null;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0, 0, 4.93);
    room.add(doorGroup);
    // Kusen pintu
    addBox(0.14, 2.34, 0.12, woodDark, -0.6, 1.17, 0, doorGroup);
    addBox(0.14, 2.34, 0.12, woodDark, 0.6, 1.17, 0, doorGroup);
    addBox(1.34, 0.14, 0.12, woodDark, 0, 2.36, 0, doorGroup);
    // Daun pintu berengsel di sisi kiri (pivot), membuka ke dalam ruangan.
    doorPivot = new THREE.Group();
    doorPivot.position.set(-0.52, 0, 0);
    doorGroup.add(doorPivot);
    const leaf = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.04, 2.2, 0.07)),
        std({ color: 0x7c2d12, roughness: 0.7 })
    );
    leaf.position.set(0.52, 1.12, 0);
    doorPivot.add(leaf);
    const panelGeo = track(new THREE.BoxGeometry(0.78, 0.82, 0.03));
    const panelTop = new THREE.Mesh(panelGeo, wood);
    panelTop.position.set(0.52, 1.6, -0.05);
    doorPivot.add(panelTop);
    const panelBottom = new THREE.Mesh(panelGeo, wood);
    panelBottom.position.set(0.52, 0.62, -0.05);
    doorPivot.add(panelBottom);
    const knob = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.05, 12, 10)),
        std({ color: 0xd4af37, roughness: 0.35, metalness: 0.8 })
    );
    knob.position.set(0.92, 1.05, -0.08);
    doorPivot.add(knob);
    [leaf, panelTop, panelBottom, knob].forEach((m) => {
        markInteractive(m, 'Pintu Keluar', null);
        m.userData.action = 'exit';
    });
    const exitPlaque = makePlaque('KELUAR', null, 1.5, 0.52);
    exitPlaque.position.set(0, 2.78, 4.94);
    exitPlaque.rotation.y = Math.PI;
    room.add(exitPlaque);
    markInteractive(exitPlaque, 'Pintu Keluar', null);
    exitPlaque.userData.action = 'exit';

    // ---------- Diorama luar: jalanan di balik pintu keluar ----------
    // Langit, jalan setapak, pepohonan, tiang lampu, semak, dan siluet
    // bangunan di kejauhan — semua primitif murah. Terlihat saat pintu
    // membuka dan kamera melangkah keluar melewati ambang.
    const outside = new THREE.Group();
    scene.add(outside);
    const [skyCanvas, skyCtx] = makeCanvas(1024, 384);
    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 384);
    skyGrad.addColorStop(0, '#6FA8CF');
    skyGrad.addColorStop(0.55, '#A8CCE8');
    skyGrad.addColorStop(0.85, '#E8F3FB');
    skyGrad.addColorStop(1, '#FDF6E0');
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, 1024, 384);
    const sunGrad = skyCtx.createRadialGradient(790, 82, 8, 790, 82, 95);
    sunGrad.addColorStop(0, 'rgba(255,246,200,1)');
    sunGrad.addColorStop(0.35, 'rgba(255,238,170,0.85)');
    sunGrad.addColorStop(1, 'rgba(255,238,170,0)');
    skyCtx.fillStyle = sunGrad;
    skyCtx.fillRect(640, 0, 320, 250);
    skyCtx.fillStyle = 'rgba(255,255,255,0.92)';
    [[180, 84, 62, 20], [238, 76, 44, 16], [520, 130, 74, 22], [586, 122, 50, 17], [880, 168, 58, 18]].forEach(([cx, cy, rx, ry]) => {
        skyCtx.beginPath(); skyCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); skyCtx.fill();
    });
    const skyTex = track(new THREE.CanvasTexture(skyCanvas));
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex });
    disposables.push(skyMat);
    const sky = new THREE.Mesh(track(new THREE.PlaneGeometry(95, 34)), skyMat);
    sky.position.set(0, 11, 36);
    sky.rotation.y = Math.PI;
    outside.add(sky);
    const [grassCanvas, grassCtx] = makeCanvas(512, 512);
    grassCtx.fillStyle = '#7CA653';
    grassCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
        const gx = (i * 173) % 512, gy = (i * 291) % 512, gr = 14 + (i * 37) % 40;
        grassCtx.fillStyle = i % 2 ? 'rgba(96,138,62,0.35)' : 'rgba(146,178,102,0.35)';
        grassCtx.beginPath(); grassCtx.ellipse(gx, gy, gr, gr * 0.6, i % 7, 0, Math.PI * 2); grassCtx.fill();
    }
    const grassTex = track(new THREE.CanvasTexture(grassCanvas));
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(7, 3);
    grassTex.colorSpace = THREE.SRGBColorSpace;
    const grassMat = std({ roughness: 1 });
    grassMat.map = grassTex;
    const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(95, 34)), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, 21.5);
    outside.add(ground);
    const [pathCanvas, pathCtx] = makeCanvas(256, 256);
    pathCtx.fillStyle = '#C4B294';
    pathCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
        const px = (i * 67) % 256, py = (i * 113) % 256;
        pathCtx.fillStyle = i % 3 ? 'rgba(140,124,94,0.5)' : 'rgba(226,214,182,0.5)';
        pathCtx.fillRect(px, py, 3, 3);
    }
    const pathTex = track(new THREE.CanvasTexture(pathCanvas));
    pathTex.wrapS = THREE.RepeatWrapping;
    pathTex.wrapT = THREE.RepeatWrapping;
    pathTex.repeat.set(1, 8);
    pathTex.colorSpace = THREE.SRGBColorSpace;
    const pathMat = std({ roughness: 1 });
    pathMat.map = pathTex;
    const pathMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1.9, 22)), pathMat);
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.position.set(0, 0.004, 15.8);
    outside.add(pathMesh);
    const edgeMat = std({ color: 0x8f7f5f, roughness: 1 });
    [-1.03, 1.03].forEach((x) => {
        const edge = new THREE.Mesh(track(new THREE.PlaneGeometry(0.14, 22)), edgeMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(x, 0.006, 15.8);
        outside.add(edge);
    });
    [[-16, 7, 9], [-5.5, 5, 6], [4, 8, 7], [13.5, 5.5, 8], [22, 6.5, 6]].forEach(([bx, bh, bw], i) => {
        const bMat = new THREE.MeshBasicMaterial({ color: [0x93a9bd, 0x8299ae, 0xa7bccd][i % 3] });
        disposables.push(bMat);
        const b = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, 2)), bMat);
        b.position.set(bx, bh / 2 - 0.02, 30 + (i % 2) * 1.5);
        outside.add(b);
    });
    const trunkMat = std({ color: 0x6d4c2f, roughness: 1 });
    const leafMats = [std({ color: 0x4e7d3a, roughness: 1 }), std({ color: 0x5d8f43, roughness: 1 })];
    const mkTree = (x, z, sc) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        outside.add(g);
        const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09 * sc, 0.13 * sc, 1.1 * sc, 8)), trunkMat);
        trunk.position.y = 0.55 * sc;
        g.add(trunk);
        [[0, 1.75, 0, 0.85], [0.45, 1.35, 0.15, 0.6], [-0.42, 1.42, -0.1, 0.55]].forEach(([px, py, pz, r], i) => {
            const f = new THREE.Mesh(track(new THREE.SphereGeometry(r * sc, 12, 10)), leafMats[i % 2]);
            f.position.set(px * sc, py * sc, pz * sc);
            g.add(f);
        });
    };
    mkTree(-3.4, 9.5, 1.1);
    mkTree(3.6, 11, 1.3);
    mkTree(-4.6, 15, 1.45);
    mkTree(4.4, 17.5, 1.05);
    mkTree(-3.1, 21, 1.2);
    mkTree(6.2, 14, 1.55);
    [[-1.55, 7.5], [1.6, 12.5], [-1.6, 18], [1.55, 22]].forEach(([x, z], i) => {
        const bush = new THREE.Mesh(track(new THREE.SphereGeometry(0.3, 10, 8)), leafMats[i % 2]);
        bush.position.set(x, 0.2, z);
        outside.add(bush);
    });
    const poleMat = std({ color: 0x33302b, roughness: 0.7, metalness: 0.4 });
    const lampHeadMat = std({ color: 0xfff6da, emissive: 0xffe9a8, emissiveIntensity: 0.55, roughness: 0.4 });
    [[-1.7, 9], [1.7, 14.5], [-1.7, 20]].forEach(([x, z]) => {
        const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.06, 2.7, 8)), poleMat);
        pole.position.set(x, 1.35, z);
        outside.add(pole);
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 12, 10)), lampHeadMat);
        head.position.set(x, 2.78, z);
        outside.add(head);
    });

    // ---------- Tanaman hias ----------
    const mkPlant = (x, z) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        room.add(g);
        const pot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.28, 0.42, 14)), std({ color: 0xb45309, roughness: 1 }));
        pot.position.y = 0.21;
        g.add(pot);
        const leafMat = std({ color: 0x2f7d32, roughness: 1 });
        [[0, 0.78, 0, 0.34], [0.18, 0.98, 0.08, 0.26], [-0.17, 0.94, -0.06, 0.24], [0.02, 1.12, -0.12, 0.22]].forEach(([px, py, pz, r]) => {
            const s = new THREE.Mesh(track(new THREE.SphereGeometry(r, 12, 10)), leafMat);
            s.position.set(px, py, pz);
            g.add(s);
        });
    };
    mkPlant(6.0, 4.35);
    mkPlant(-6.0, 1.6);

    // ---------- Interaksi: lihat sekeliling + klik/ketuk ----------
    let yaw = 0;
    let pitch = 0;
    let dragging = false;
    let dragDist = 0;
    let lastPX = 0;
    let lastPY = 0;
    let mouseIn = false;
    let mouseX = 0;
    let mouseY = 0;
    let hovered = null;
    let lastTapMesh = null;
    let lastTapTime = 0;

    // ---------- Gerakan berjalan (WASD / panah / joystick virtual) ----------
    // Kamera berjalan di bidang XZ mengikuti yaw terkini, dengan
    // akselerasi + redaman (kecepatan dikejar secara eksponensial,
    // bukan teleport). Input diblokir total saat: user sedang mengetik
    // di form mana pun, panel 3D terbuka / layar loading tampil (lewat
    // hooks.isMovementBlocked dari komponen React), animasi keluar
    // berjalan, atau panggung 3D sedang tidak terlihat di viewport.
    const EYE_Y = 1.65;
    const HOME_POS = { x: 0, z: 1.4 };
    const keysDown = new Set();
    let velX = 0;
    let velZ = 0;
    const joyVec = { x: 0, y: 0 };
    let resetAnim = null;
    const MOVE_CODES = new Set([
        'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'ShiftLeft', 'ShiftRight',
    ]);
    // Tabrakan sederhana (AABB bidang XZ) untuk furnitur besar.
    const COLLIDERS = [
        { minX: -4.9, maxX: 4.9, minZ: -5.0, maxZ: -4.35 }, // Rak Buku (utara)
        { minX: -4.45, maxX: -2.35, minZ: 3.82, maxZ: 4.78 }, // Meja Penulis
        { minX: 2.25, maxX: 4.55, minZ: 4.5, maxZ: 4.95 }, // Rak Saya
    ];
    const PLAYER_R = 0.35;
    const isTypingTarget = (t) => {
        if (!t) return false;
        const tag = t.tagName || '';
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!t.isContentEditable;
    };
    const uiBlocked = () => (hooks.isMovementBlocked ? !!hooks.isMovementBlocked() : false);
    const stageInView = () => {
        const r = container.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    };
    const resetPosition = () => {
        if (exiting || disposed) return;
        keysDown.clear();
        velX = 0;
        velZ = 0;
        joyVec.x = 0;
        joyVec.y = 0;
        // Putar ke yaw 0 lewat ekuivalen terdekat (tidak muter jauh).
        let targetYaw = 0;
        while (targetYaw - yaw > Math.PI) targetYaw -= Math.PI * 2;
        while (yaw - targetYaw > Math.PI) targetYaw += Math.PI * 2;
        resetAnim = {
            start: performance.now(),
            fromX: camera.position.x,
            fromZ: camera.position.z,
            fromYaw: yaw,
            fromPitch: pitch,
            targetYaw,
        };
    };
    const onMoveKeyDown = (e) => {
        if (disposed || exiting) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (isTypingTarget(e.target) || uiBlocked() || !stageInView()) return;
        if (e.code === 'KeyR') {
            e.preventDefault();
            resetPosition();
            return;
        }
        if (!MOVE_CODES.has(e.code)) return;
        e.preventDefault();
        keysDown.add(e.code);
        resetAnim = null;
    };
    const onMoveKeyUp = (e) => { keysDown.delete(e.code); };
    const onWindowBlur = () => {
        keysDown.clear();
        joyVec.x = 0;
        joyVec.y = 0;
    };
    window.addEventListener('keydown', onMoveKeyDown);
    window.addEventListener('keyup', onMoveKeyUp);
    window.addEventListener('blur', onWindowBlur);

    const stepMovement = (dt) => {
        // Animasi meluncur kembali ke titik awal (tombol/R).
        if (resetAnim) {
            const t = Math.min(1, (performance.now() - resetAnim.start) / 850);
            const e = t * t * (3 - 2 * t);
            camera.position.x = resetAnim.fromX + (HOME_POS.x - resetAnim.fromX) * e;
            camera.position.z = resetAnim.fromZ + (HOME_POS.z - resetAnim.fromZ) * e;
            camera.position.y = EYE_Y;
            yaw = resetAnim.fromYaw + (resetAnim.targetYaw - resetAnim.fromYaw) * e;
            pitch = resetAnim.fromPitch + (0 - resetAnim.fromPitch) * e;
            if (t >= 1) resetAnim = null;
            return;
        }
        let ix = 0;
        let iz = 0;
        if (!uiBlocked()) {
            if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) iz += 1;
            if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) iz -= 1;
            if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) ix += 1;
            if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) ix -= 1;
            ix += joyVec.x;
            iz += -joyVec.y;
        }
        const len = Math.hypot(ix, iz);
        if (len > 1) { ix /= len; iz /= len; }
        const fast = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
        const speed = fast ? 3.5 : 2.0;
        const sin = Math.sin(yaw);
        const cos = Math.cos(yaw);
        // Maju = (-sin yaw, -cos yaw) di XZ; kanan = (cos yaw, -sin yaw).
        const tx = ((-sin) * iz + cos * ix) * speed;
        const tz = ((-cos) * iz + (-sin) * ix) * speed;
        // Akselerasi + redaman: kecepatan aktual mengejar target.
        const blend = Math.min(1, dt * 7);
        velX += (tx - velX) * blend;
        velZ += (tz - velZ) * blend;
        if (tx === 0 && Math.abs(velX) < 0.002) velX = 0;
        if (tz === 0 && Math.abs(velZ) < 0.002) velZ = 0;
        camera.position.x += velX * dt;
        camera.position.z += velZ * dt;
        camera.position.y = EYE_Y;
        // Clamp dinding: ruangan 13×10 (x ±6,5; z -5..5), margin 0,6.
        camera.position.x = Math.max(-5.9, Math.min(5.9, camera.position.x));
        camera.position.z = Math.max(-4.4, Math.min(4.4, camera.position.z));
        // Tabrakan furnitur: dorong keluar lewat sisi penetrasi terkecil.
        for (const c of COLLIDERS) {
            const minX = c.minX - PLAYER_R;
            const maxX = c.maxX + PLAYER_R;
            const minZ = c.minZ - PLAYER_R;
            const maxZ = c.maxZ + PLAYER_R;
            const px = camera.position.x;
            const pz = camera.position.z;
            if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
                const dL = px - minX;
                const dR = maxX - px;
                const dB = pz - minZ;
                const dF = maxZ - pz;
                const m = Math.min(dL, dR, dB, dF);
                if (m === dL) camera.position.x = minX;
                else if (m === dR) camera.position.x = maxX;
                else if (m === dB) camera.position.z = minZ;
                else camera.position.z = maxZ;
            }
        }
        // Clamp ulang untuk berjaga-jaga setelah dorongan tabrakan.
        camera.position.x = Math.max(-5.9, Math.min(5.9, camera.position.x));
        camera.position.z = Math.max(-4.4, Math.min(4.4, camera.position.z));
    };

    // ---------- Animasi keluar lewat pintu ----------
    let exiting = false;
    let exitDoneSent = false;
    let exitStart = 0;
    let exitFrom = null;
    const EXIT_DURATION = 2400;
    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const startExit = () => {
        if (exiting || disposed) return;
        exiting = true;
        dragging = false;
        keysDown.clear();
        velX = 0;
        velZ = 0;
        joyVec.x = 0;
        joyVec.y = 0;
        resetAnim = null;
        setHovered(null, 0, 0);
        exitStart = performance.now();
        // Arah target: menghadap pintu (selatan, +z) → yaw π, ambil
        // ekuivalen terdekat supaya putaran kamera tidak muter jauh.
        let targetYaw = Math.PI;
        while (targetYaw - yaw > Math.PI) targetYaw -= Math.PI * 2;
        while (yaw - targetYaw > Math.PI) targetYaw += Math.PI * 2;
        exitFrom = {
            x: camera.position.x, y: camera.position.y, z: camera.position.z,
            yaw, pitch, targetYaw,
        };
        if (hooks.onExitStart) hooks.onExitStart();
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';
    dom.style.display = 'block';

    const setHovered = (mesh, clientX, clientY) => {
        if (hovered !== mesh) {
            if (hovered && !hovered.userData.noZoom) hovered.scale.setScalar(1);
            hovered = mesh;
            if (hovered && !hovered.userData.noZoom) hovered.scale.setScalar(1.05);
            dom.style.cursor = hovered ? 'pointer' : 'grab';
        }
        if (hovered) {
            const rect = container.getBoundingClientRect();
            hooks.onHover(hovered.userData.label, clientX - rect.left, clientY - rect.top);
        } else {
            hooks.onHover(null, 0, 0);
        }
    };

    const pick = (clientX, clientY) => {
        const rect = dom.getBoundingClientRect();
        ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(interactives, false);
        return hits.length ? hits[0].object : null;
    };

    const onPointerDown = (e) => {
        if (exiting) return;
        resetAnim = null;
        dragging = true;
        dragDist = 0;
        lastPX = e.clientX;
        lastPY = e.clientY;
        dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
        if (exiting) return;
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (dragging) {
            const dx = e.clientX - lastPX;
            const dy = e.clientY - lastPY;
            dragDist += Math.abs(dx) + Math.abs(dy);
            yaw -= dx * 0.0032;
            pitch -= dy * 0.0032;
            pitch = Math.max(-1.05, Math.min(1.05, pitch));
            lastPX = e.clientX;
            lastPY = e.clientY;
            if (dragDist > 8 && hovered) setHovered(null, e.clientX, e.clientY);
        }
    };
    const onPointerUp = (e) => {
        if (exiting) return;
        const wasDrag = dragDist > 8;
        dragging = false;
        if (wasDrag) return;
        const mesh = pick(e.clientX, e.clientY);
        if (!mesh) {
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            return;
        }
        if (mesh.userData.action === 'exit') {
            // Pintu keluar: satu ketuk langsung memicu animasi keluar
            // (tanpa aturan dua ketuk seperti buku).
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            startExit();
            return;
        }
        if (mesh.userData.action === 'author') {
            // Meja Penulis: buka panel penulis di dalam ruangan.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenAuthor) hooks.onOpenAuthor();
            return;
        }
        if (mesh.userData.action === 'shelf') {
            // Rak Saya: buka panel rak pribadi di dalam ruangan.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenShelf) hooks.onOpenShelf();
            return;
        }
        if (mesh.userData.action === 'painting') {
            // Lukisan: buka panel keterangan lukisan itu.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenPainting) hooks.onOpenPainting(mesh.userData.paintingId);
            return;
        }
        if (mesh.userData.action === 'catalog') {
            // Rak Buku: buka panel katalog di dalam ruangan (overlay
            // tetap di dalam mode layar penuh), bukan navigasi keluar.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenCatalog) hooks.onOpenCatalog();
            return;
        }
        const isTouch = e.pointerType === 'touch';
        const now = Date.now();
        if (isTouch && (lastTapMesh !== mesh || now - lastTapTime > 2600)) {
            // Ketukan pertama di HP: tampilkan nama dulu, ketuk lagi untuk masuk.
            lastTapMesh = mesh;
            lastTapTime = now;
            setHovered(mesh, e.clientX, e.clientY);
            return;
        }
        lastTapMesh = null;
        setHovered(null, e.clientX, e.clientY);
        hooks.onNavigate(mesh.userData.url);
    };
    const onPointerEnter = () => { mouseIn = true; };
    const onPointerLeave = () => { mouseIn = false; setHovered(null, 0, 0); };
    const onResize = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerenter', onPointerEnter);
    dom.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', onResize);

    const lookTarget = new THREE.Vector3();
    let raf = 0;
    let lastFrameAt = performance.now();
    const animate = () => {
        raf = requestAnimationFrame(animate);
        const frameNow = performance.now();
        const dt = Math.min(0.1, Math.max(0.0005, (frameNow - lastFrameAt) / 1000));
        lastFrameAt = frameNow;
        // Berjalan hanya di luar animasi keluar; animasi keluar tetap
        // berangkat dari posisi kamera saat ini (di mana pun user
        // sedang berdiri) lewat exitFrom yang ditangkap di startExit.
        if (!exiting) stepMovement(dt);
        if (exiting && exitFrom) {
            const t = Math.min(1, (performance.now() - exitStart) / EXIT_DURATION);
            const sCurve = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
            // Fase A (0-0,38): kamera meluncur mendekati pintu.
            // Fase B (0,38-0,85): melewati ambang & melangkah ke jalan
            // luar. Fase C (0,85-1): berhenti sejenak memandang jalanan
            // & langit, lalu layar memudar.
            if (t < 0.38) {
                const e = sCurve(t / 0.38);
                camera.position.set(
                    exitFrom.x + (0 - exitFrom.x) * e,
                    exitFrom.y + (1.62 - exitFrom.y) * e,
                    exitFrom.z + (3.45 - exitFrom.z) * e
                );
            } else if (t < 0.85) {
                const e = sCurve((t - 0.38) / 0.47);
                camera.position.set(0, 1.62 + (1.58 - 1.62) * e, 3.45 + (8.8 - 3.45) * e);
            } else {
                camera.position.set(0, 1.58, 8.8);
            }
            const ye = easeInOutCubic(Math.min(1, t / 0.45));
            yaw = exitFrom.yaw + (exitFrom.targetYaw - exitFrom.yaw) * ye;
            pitch = exitFrom.pitch + (0 - exitFrom.pitch) * ye;
            // Daun pintu membuka (engsel) selagi kamera mendekat.
            const dt = Math.max(0, Math.min(1, (t - 0.1) / 0.4));
            const de = 1 - Math.pow(1 - dt, 3);
            if (doorPivot) doorPivot.rotation.y = de * 1.95;
            // Akhir perjalanan: layar memudar ke putih hangat.
            const ft = Math.max(0, Math.min(1, (t - 0.74) / 0.26));
            if (hooks.onExitFade) hooks.onExitFade(ft * ft);
            if (t >= 1 && !exitDoneSent) {
                exitDoneSent = true;
                if (hooks.onExitComplete) hooks.onExitComplete();
            }
        }
        lookTarget.set(
            camera.position.x - Math.sin(yaw) * Math.cos(pitch),
            camera.position.y + Math.sin(pitch),
            camera.position.z - Math.cos(yaw) * Math.cos(pitch)
        );
        camera.lookAt(lookTarget);
        if (!dragging && mouseIn && !exiting) {
            setHovered(pick(mouseX, mouseY), mouseX, mouseY);
        }
        renderer.render(scene, camera);
        if (!firstFrameDone) {
            firstFrameDone = true;
            maybeReady();
        }
    };
    animate();

    // ---------- Cleanup total saat halaman ditinggalkan ----------
    const cleanup = () => {
        disposed = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('keydown', onMoveKeyDown);
        window.removeEventListener('keyup', onMoveKeyUp);
        window.removeEventListener('blur', onWindowBlur);
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointerenter', onPointerEnter);
        dom.removeEventListener('pointerleave', onPointerLeave);
        scene.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                    if (m.map) m.map.dispose();
                    m.dispose();
                });
            }
        });
        disposables.forEach((d) => { if (d && d.dispose) d.dispose(); });
        renderer.dispose();
        if (renderer.forceContextLoss) renderer.forceContextLoss();
        if (dom.parentNode === container) container.removeChild(dom);
    };
    return {
        cleanup,
        playExit: startExit,
        resetPosition,
        setJoystick: (x, y) => { joyVec.x = x; joyVec.y = y; },
        getState: () => ({
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z,
            yaw,
            pitch,
            exiting,
        }),
    };
}

const PAINTINGS = {
    mona: {
        title: 'Mona Lisa',
        artist: 'Leonardo da Vinci',
        year: '1503–1506',
        img: '/images/paintings/mona-lisa.jpg',
        desc: 'Potret Lisa del Giocondo ini dilukis Leonardo da Vinci dengan teknik sfumato — peralihan warna yang sangat halus — sehingga senyumnya tampak berubah-ubah tergantung sudut pandang. Karya ini dianggap lukisan paling terkenal di dunia dan kini disimpan di Museum Louvre, Paris.',
    },
    starry: {
        title: 'Malam Berbintang',
        artist: 'Vincent van Gogh',
        year: '1889',
        img: '/images/paintings/malam-berbintang.jpg',
        desc: 'Vincent van Gogh melukis langit malam berputar ini dari jendela kamar sanatorium Saint-Rémy-de-Provence, Prancis, setahun sebelum ia wafat. Sapuan kuasnya yang dramatis dan berenergi menjadikannya salah satu lukisan paling ikonik dalam sejarah seni modern; kini menjadi koleksi Museum of Modern Art (MoMA), New York.',
    },
};

/** Kerangka panel overlay di dalam pengalaman 3D (di atas canvas,
    tetap di dalam elemen layar penuh bila sedang fullscreen). */
function PanelShell({ title, sub, onClose, maxW = 'max-w-3xl', children }) {
    return (
        <div
            className="absolute inset-0 z-[35] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
            onClick={onClose}
        >
            <div
                className={`flex max-h-full w-full ${maxW} flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#171210] text-white shadow-2xl`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
                    <div>
                        <p className="text-lg font-extrabold">{title}</p>
                        {sub && <p className="text-xs text-white/55">{sub}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup panel"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition hover:bg-primary"
                    >
                        <X size={18} />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

export default function Index({ shelfBooks = [], featuredBooks = [], allBooks = [], totalBooks = 0, authorPanel = null, myShelf = null }) {
    const { auth } = usePage().props;
    const mountRef = useRef(null);
    const stageRef = useRef(null);
    const tooltipRef = useRef(null);
    const fadeRef = useRef(null);
    const roomRef = useRef(null);
    const [failed, setFailed] = useState(false);
    const [ready, setReady] = useState(false);
    const [progress, setProgress] = useState(0);
    // Layar loading: 'show' selama memuat, lalu 'fading' (memudar
    // menampakkan ruangan yang tertanam di halaman), lalu 'gone'.
    const [overlay, setOverlay] = useState('show');
    const [isFs, setIsFs] = useState(false);
    const [pseudoFs, setPseudoFs] = useState(false);
    const [showHint, setShowHint] = useState(false);
    // Panel di dalam 3D: null | 'catalog' | 'author' | 'shelf' | 'painting'
    const [panel, setPanel] = useState(null);
    const [paintingId, setPaintingId] = useState('mona');
    const [catalogQuery, setCatalogQuery] = useState('');
    const exitCompleteRef = useRef(() => {});
    const hintTimer = useRef(null);
    // Status UI yang dibaca mesin gerak 3D (guard input): panel terbuka
    // atau layar loading tampil = WASD/joystick diblokir supaya mengetik
    // di form panel tidak ikut menggerakkan kamera.
    const uiRef = useRef({ panelOpen: false, loading: true });
    const [isTouch, setIsTouch] = useState(false);
    const joyBaseRef = useRef(null);
    const joyKnobRef = useRef(null);
    const joyPointerRef = useRef(null);

    // Form pengajuan Jadi Penulis di panel Meja Penulis (field sama
    // persis dengan halaman Author/Apply).
    const applyForm = useForm({ pen_name: '', bio: '', genres: '', sample_url: '', agreed: false });
    const [applyState, setApplyState] = useState('idle'); // idle | sending | sent | error
    const [applyErrors, setApplyErrors] = useState({});

    const immersive = isFs || pseudoFs;
    const closePanel = () => setPanel(null);

    const urls = {
        catalog: route('catalog.index'),
        // Klik buku: user login langsung masuk ruang baca; tamu ke
        // halaman detail (reader memang khusus user login).
        book: (slug) => (auth.user ? route('reader.show', slug) : route('books.show', slug)),
        author: auth.user
            ? (auth.user.is_author ? route('author.upload') : route('author.apply'))
            : route('login'),
        myShelf: auth.user ? route('bookmarks.index') : route('login'),
    };
    const dataRef = useRef({ shelfBooks, featuredBooks, urls });
    dataRef.current = { shelfBooks, featuredBooks, urls };

    useEffect(() => {
        let cleanup = null;
        let cancelled = false;
        // Pengaman: bila ada sampul yang muatnya menggantung, ruangan
        // tetap ditampilkan setelah 7 detik (tekstur cadangan tampil).
        const safetyTimer = window.setTimeout(() => {
            if (!cancelled) setReady(true);
        }, 7000);
        (async () => {
            if (!webglAvailable()) {
                window.clearTimeout(safetyTimer);
                setFailed(true);
                return;
            }
            try {
                const THREE = await import('three');
                if (cancelled || !mountRef.current) return;
                const api = buildRoom(THREE, mountRef.current, dataRef.current, {
                    onHover: (label, x, y) => {
                        const tip = tooltipRef.current;
                        if (!tip) return;
                        if (label) {
                            tip.textContent = label;
                            tip.style.opacity = '1';
                            tip.style.transform = `translate(${Math.round(x) + 14}px, ${Math.round(y) + 16}px)`;
                        } else {
                            tip.style.opacity = '0';
                        }
                    },
                    onNavigate: (url) => { if (url) router.visit(url); },
                    onProgress: (done, total) => {
                        if (total > 0) setProgress(Math.round((done / total) * 100));
                    },
                    onReady: () => {
                        window.clearTimeout(safetyTimer);
                        setProgress(100);
                        setReady(true);
                    },
                    onOpenCatalog: () => setPanel('catalog'),
                    onOpenAuthor: () => setPanel('author'),
                    onOpenShelf: () => setPanel('shelf'),
                    onOpenPainting: (id) => { setPaintingId(id); setPanel('painting'); },
                    onExitStart: () => {},
                    isMovementBlocked: () => uiRef.current.panelOpen || uiRef.current.loading,
                    onExitFade: (opacity) => {
                        if (fadeRef.current) fadeRef.current.style.opacity = String(opacity);
                    },
                    onExitComplete: () => exitCompleteRef.current(),
                });
                roomRef.current = api;
                window.__room3d = api;
                cleanup = api.cleanup;
            } catch {
                window.clearTimeout(safetyTimer);
                if (!cancelled) setFailed(true);
            }
        })();
        return () => {
            cancelled = true;
            window.clearTimeout(safetyTimer);
            if (window.__room3d) delete window.__room3d;
            if (cleanup) cleanup();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Layar loading memudar begitu ruangan siap — ruangan kini tampil
    // TERTANAM di halaman (bukan gerbang yang memaksa layar penuh).
    useEffect(() => {
        if (!ready) return undefined;
        const t1 = window.setTimeout(() => setOverlay('fading'), 300);
        const t2 = window.setTimeout(() => setOverlay('gone'), 1050);
        return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    }, [ready]);

    // Sinkronkan status UI untuk guard gerakan 3D; panel yang terbuka
    // juga langsung menghentikan joystick yang sedang ditahan.
    useEffect(() => {
        uiRef.current = { panelOpen: panel !== null, loading: overlay !== 'gone' };
        if (panel !== null && roomRef.current) roomRef.current.setJoystick(0, 0);
    }, [panel, overlay]);

    // Deteksi perangkat sentuh untuk joystick virtual & teks petunjuk.
    useEffect(() => {
        const mq = window.matchMedia('(pointer: coarse)');
        const update = () => setIsTouch(mq.matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
        update();
        if (mq.addEventListener) mq.addEventListener('change', update);
        return () => { if (mq.removeEventListener) mq.removeEventListener('change', update); };
    }, []);

    // ---------- Joystick virtual (HP) ----------
    const JOY_R = 36;
    const setKnob = (dx, dy) => {
        if (joyKnobRef.current) {
            joyKnobRef.current.style.transform = `translate(calc(-50% + ${Math.round(dx)}px), calc(-50% + ${Math.round(dy)}px))`;
        }
    };
    const joyMove = (clientX, clientY) => {
        const base = joyBaseRef.current;
        if (!base) return;
        const rect = base.getBoundingClientRect();
        let dx = clientX - (rect.left + rect.width / 2);
        let dy = clientY - (rect.top + rect.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > JOY_R) { dx = (dx / len) * JOY_R; dy = (dy / len) * JOY_R; }
        setKnob(dx, dy);
        if (roomRef.current) roomRef.current.setJoystick(dx / JOY_R, dy / JOY_R);
    };
    const joyEnd = () => {
        joyPointerRef.current = null;
        setKnob(0, 0);
        if (roomRef.current) roomRef.current.setJoystick(0, 0);
    };

    const syncResize = () => window.setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
    const flashHint = () => {
        setShowHint(true);
        if (hintTimer.current) window.clearTimeout(hintTimer.current);
        hintTimer.current = window.setTimeout(() => setShowHint(false), 5000);
    };

    // Layar penuh adalah PILIHAN: tombol "Layar penuh (F)" / tombol F.
    const enterFullscreen = async () => {
        const el = stageRef.current;
        let fsOk = false;
        const request = el && (el.requestFullscreen || el.webkitRequestFullscreen);
        if (el && request) {
            try {
                await request.call(el, { navigationUI: 'hide' });
                fsOk = true;
            } catch {
                try {
                    await request.call(el);
                    fsOk = true;
                } catch {
                    fsOk = false;
                }
            }
        }
        if (!fsOk) {
            // Mode semu: panggung fixed menutupi UI situs (mis. iPhone).
            setPseudoFs(true);
            syncResize();
        }
        flashHint();
    };
    const exitFullscreen = () => {
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }
        setPseudoFs(false);
        syncResize();
    };
    const toggleFullscreen = () => {
        if (document.fullscreenElement || pseudoFs) exitFullscreen();
        else enterFullscreen();
    };

    // Sinkronisasi dua arah: masuk/keluar layar penuh (termasuk Esc di
    // Fullscreen asli) hanya mengubah ukuran panggung — scene tetap
    // hidup dan halaman tetap sama, tanpa layar penutup.
    useEffect(() => {
        const onFsChange = () => {
            setIsFs(!!document.fullscreenElement);
            syncResize();
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Mode semu: kunci gulir badan halaman.
    useEffect(() => {
        if (!pseudoFs) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prevOverflow; };
    }, [pseudoFs]);

    // Keyboard: F memutar layar penuh; Esc menutup panel dulu, lalu
    // keluar dari mode semu. (Esc di Fullscreen asli ditangani browser
    // dan tersinkron lewat fullscreenchange.)
    useEffect(() => {
        const onKey = (e) => {
            const target = e.target;
            const tag = (target && target.tagName) || '';
            const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!(target && target.isContentEditable);
            if (e.key === 'Escape') {
                if (panel) { setPanel(null); return; }
                if (pseudoFs) exitFullscreen();
                return;
            }
            if ((e.key === 'f' || e.key === 'F') && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !failed) {
                e.preventDefault();
                toggleFullscreen();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    });

    // Animasi pintu selesai → keluar dari layar penuh (bila sedang)
    // lalu kembali ke halaman sebelumnya (atau Beranda).
    exitCompleteRef.current = () => {
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }
        setPseudoFs(false);
        if (window.history.length > 1) {
            window.history.back();
        } else {
            router.visit(route('home'));
        }
    };

    // Navigasi keluar ruangan dari panel/tombol: keluar layar penuh
    // dengan rapi dulu, lalu kunjungi tujuannya.
    const goTo = (url) => {
        setPanel(null);
        exitFullscreen();
        router.visit(url);
    };
    const selectFromCatalog = (slug) => goTo(urls.book(slug));

    const catalogList = catalogQuery.trim()
        ? allBooks.filter((b) => {
            const q = catalogQuery.trim().toLowerCase();
            return b.title.toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q);
        })
        : allBooks;

    // Kirim pengajuan penulis dari panel. Memakai fetch JSON (bukan
    // kunjungan Inertia) supaya user TIDAK terlempar keluar ruangan:
    // sukses/422 dari server dibaca sebagai data, hasilnya tampil di
    // panel. Aturan validasi & field sama persis dengan applyStore.
    const submitApply = async (e) => {
        e.preventDefault();
        if (applyState === 'sending') return;
        setApplyState('sending');
        setApplyErrors({});
        try {
            const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
            const xsrf = match ? decodeURIComponent(match[1]) : '';
            const res = await fetch(route('author.apply.store'), {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': xsrf,
                },
                body: JSON.stringify(applyForm.data),
            });
            if (res.status === 422) {
                const json = await res.json().catch(() => ({}));
                const errs = {};
                Object.entries(json.errors || {}).forEach(([k, v]) => { errs[k] = Array.isArray(v) ? v[0] : v; });
                setApplyErrors(errs);
                setApplyState('error');
                return;
            }
            if (res.ok) {
                setApplyState('sent');
                return;
            }
            setApplyState('error');
            setApplyErrors({ form: 'Pengajuan gagal dikirim. Silakan coba lagi.' });
        } catch {
            setApplyState('error');
            setApplyErrors({ form: 'Koneksi bermasalah. Silakan coba lagi.' });
        }
    };

    const zones = [
        { label: 'Rak Buku', desc: 'Pilih buku di dalam ruangan', href: urls.catalog, Icon: LibraryBig, panel: 'catalog' },
        { label: 'Dinding Pilihan', desc: 'Buku unggulan', href: featuredBooks[0] ? urls.book(featuredBooks[0].slug) : urls.catalog, Icon: Sparkles },
        { label: 'Meja Penulis', desc: auth.user ? 'Pengajuan & karya penulis' : 'Masuk untuk jadi penulis', href: urls.author, Icon: PenLine, panel: 'author' },
        { label: 'Rak Saya', desc: auth.user ? 'Bookmark, favorit & riwayat' : 'Masuk untuk rak pribadi', href: urls.myShelf, Icon: BookOpen, panel: 'shelf' },
    ];

    const fallbackBooks = [...featuredBooks, ...shelfBooks.filter((s) => !featuredBooks.some((f) => f.slug === s.slug))];
    const painting = PAINTINGS[paintingId] || PAINTINGS.mona;
    const inputCls = 'w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-primary focus:outline-none';

    const ShelfSection = ({ title, Icon, items, emptyText, allHref, meta }) => (
        <div className="mb-5 last:mb-0">
            <div className="mb-2 flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-bold"><Icon size={17} className="text-primary" /> {title}</p>
                <button type="button" onClick={() => goTo(allHref)} className="text-xs font-semibold text-white/60 transition hover:text-primary">Lihat semua</button>
            </div>
            {items.length === 0 ? (
                <p className="rounded-xl bg-white/5 px-4 py-3 text-sm text-white/50">{emptyText}</p>
            ) : (
                <div className="flex gap-3 overflow-x-auto pb-1">
                    {items.map((b) => (
                        <button key={b.slug} type="button" onClick={() => goTo(urls.book(b.slug))} className="group w-[86px] shrink-0 text-left">
                            <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-lg bg-gradient-to-br from-primary to-primary-dark shadow">
                                {b.cover_url ? (
                                    <img src={b.cover_url} alt={b.title} loading="lazy" className="h-full w-full object-cover" />
                                ) : (
                                    <span className="flex h-full w-full items-center justify-center p-1.5 text-center text-[10px] font-bold leading-snug text-white">{b.title}</span>
                                )}
                            </span>
                            <span className="mt-1.5 line-clamp-2 block text-[11px] font-semibold leading-snug group-hover:text-primary">{b.title}</span>
                            <span className="line-clamp-1 block text-[11px] text-white/55">{meta(b)}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );

    return (
        <AppLayout>
            <Head title="Ruang 3D" />
            <div className="mx-auto max-w-7xl px-4 py-8">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <Link href={route('home')} className="inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-primary dark:text-darkmuted">
                            <ArrowLeft size={16} /> Kembali
                        </Link>
                        <h1 className="mt-1 text-3xl font-extrabold">Ruang <span className="text-primary">3D</span></h1>
                        <p className="mt-1 text-muted dark:text-darkmuted">
                            Jelajahi perpustakaan dalam 3D — {totalBooks} buku menunggumu di rak.
                        </p>
                    </div>
                    <p className="flex items-center gap-2 rounded-full bg-soft px-4 py-2 text-sm font-medium text-muted dark:bg-ink-surface dark:text-darkmuted">
                        <MousePointerClick size={16} className="text-primary" />
                        {isTouch
                            ? 'Joystick untuk berjalan · Seret untuk melihat sekeliling · Ketuk untuk berinteraksi'
                            : 'WASD/panah untuk berjalan · Seret untuk melihat sekeliling · Klik untuk berinteraksi'}
                    </p>
                </div>

                {!failed && (
                    <div className="mt-6 flex items-center justify-between gap-3">
                        <p className="hidden text-sm text-muted dark:text-darkmuted sm:block">
                            Ruangan tampil menyatu dengan halaman — perbesar bila mau fokus menjelajah.
                        </p>
                        <div className="ml-auto flex shrink-0 gap-2">
                            <button
                                type="button"
                                onClick={() => { if (roomRef.current) roomRef.current.resetPosition(); }}
                                className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold shadow-sm transition hover:border-primary hover:text-primary dark:border-ink-border dark:bg-ink-surface"
                            >
                                <Home size={16} /> Posisi awal
                            </button>
                            <button
                                type="button"
                                onClick={enterFullscreen}
                                className="flex items-center gap-2 rounded-full border border-black/10 bg-[#F7F1E3] px-4 py-2 text-sm font-semibold text-[#171210] shadow-sm transition hover:bg-[#EFE3C6]"
                            >
                                <Maximize size={16} /> Layar penuh (F)
                            </button>
                        </div>
                    </div>
                )}

                {!failed && (
                    <div
                        ref={stageRef}
                        className={
                            pseudoFs
                                ? 'fixed inset-0 z-[85] h-full w-full overflow-hidden bg-[#1a120b]'
                                : 'relative mt-3 h-[68vh] min-h-[430px] overflow-hidden rounded-2xl border border-line bg-[#1a120b] shadow-card dark:border-ink-border [&:fullscreen]:h-full [&:fullscreen]:w-full [&:fullscreen]:rounded-none [&:fullscreen]:border-0'
                        }
                    >
                        <div ref={mountRef} className="absolute inset-0" />
                        <div
                            ref={tooltipRef}
                            className="pointer-events-none absolute left-0 top-0 z-10 max-w-[240px] rounded-lg bg-black/85 px-3 py-1.5 text-sm font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150"
                        />
                        {isTouch && overlay === 'gone' && !panel && (
                            <div
                                ref={joyBaseRef}
                                className="absolute bottom-5 left-5 z-20 h-28 w-28 touch-none rounded-full border border-white/25 bg-black/35 backdrop-blur-sm"
                                onPointerDown={(e) => {
                                    joyPointerRef.current = e.pointerId;
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                    joyMove(e.clientX, e.clientY);
                                }}
                                onPointerMove={(e) => { if (joyPointerRef.current === e.pointerId) joyMove(e.clientX, e.clientY); }}
                                onPointerUp={joyEnd}
                                onPointerCancel={joyEnd}
                            >
                                <div
                                    ref={joyKnobRef}
                                    className="pointer-events-none absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-white/70 shadow-lg"
                                    style={{ transform: 'translate(-50%, -50%)' }}
                                />
                            </div>
                        )}
                        {immersive && (
                            <div className="absolute right-3 top-3 z-30 flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => { if (roomRef.current) roomRef.current.resetPosition(); }}
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    <Home size={16} /> Posisi awal
                                </button>
                                <button
                                    type="button"
                                    onClick={exitFullscreen}
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    <Minimize size={16} /> Keluar layar penuh
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { if (roomRef.current) roomRef.current.playExit(); }}
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    <DoorOpen size={16} /> Keluar
                                </button>
                            </div>
                        )}
                        <div
                            className={`pointer-events-none absolute bottom-3 left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-center text-xs font-medium text-white transition-opacity duration-700 sm:text-sm ${immersive && showHint ? 'opacity-100' : 'opacity-0'}`}
                        >
                            {isTouch
                                ? 'Joystick untuk berjalan · Seret untuk melihat · Keluar lewat pintu di belakangmu'
                                : 'WASD/panah untuk berjalan · Seret untuk melihat · R = posisi awal · Keluar lewat pintu di belakangmu'}
                        </div>
                        <div
                            ref={fadeRef}
                            className="pointer-events-none absolute inset-0 z-40 bg-[#FFF8EC] opacity-0"
                        />

                        {panel === 'catalog' && (
                            <PanelShell
                                title={<>Katalog <span className="text-primary">Buku</span></>}
                                sub={`${allBooks.length} buku — ketuk bukunya untuk langsung membaca`}
                                onClose={closePanel}
                            >
                                <div className="border-b border-white/10 px-4 py-3 sm:px-5">
                                    <div className="relative">
                                        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                                        <input
                                            type="text"
                                            value={catalogQuery}
                                            onChange={(e) => setCatalogQuery(e.target.value)}
                                            placeholder="Cari judul atau penulis…"
                                            className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-white/35 focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="overflow-y-auto p-4 sm:p-5">
                                    {catalogList.length === 0 ? (
                                        <p className="py-8 text-center text-sm text-white/60">Tidak ada buku yang cocok dengan pencarianmu.</p>
                                    ) : (
                                        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5">
                                            {catalogList.map((book) => (
                                                <button key={book.slug} type="button" onClick={() => selectFromCatalog(book.slug)} className="group text-left">
                                                    <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-lg bg-gradient-to-br from-primary to-primary-dark shadow">
                                                        {book.cover_url ? (
                                                            <img src={book.cover_url} alt={book.title} loading="lazy" className="h-full w-full object-cover" />
                                                        ) : (
                                                            <span className="flex h-full w-full items-center justify-center p-2 text-center text-[11px] font-bold leading-snug text-white">{book.title}</span>
                                                        )}
                                                    </span>
                                                    <span className="mt-1.5 line-clamp-2 block text-xs font-semibold leading-snug group-hover:text-primary">{book.title}</span>
                                                    <span className="line-clamp-1 block text-[11px] text-white/55">{book.author}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </PanelShell>
                        )}

                        {panel === 'author' && (
                            <PanelShell
                                title={<>Meja <span className="text-primary">Penulis</span></>}
                                sub="Jadi penulis & terbitkan karyamu di Ruang Membaca"
                                onClose={closePanel}
                                maxW="max-w-2xl"
                            >
                                <div className="overflow-y-auto p-4 sm:p-5">
                                    {!auth.user ? (
                                        <div className="py-4 text-center">
                                            <PenLine className="mx-auto text-primary" size={44} />
                                            <p className="mt-3 text-lg font-bold">Masuk dulu untuk jadi penulis</p>
                                            <p className="mx-auto mt-1 max-w-md text-sm text-white/60">
                                                Dengan akun Ruang Membaca kamu bisa mengajukan diri sebagai penulis dan menerbitkan karyamu di katalog.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => goTo(route('login'))}
                                                className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-bold text-white transition hover:bg-primary-dark"
                                            >
                                                <LogIn size={16} /> Masuk
                                            </button>
                                        </div>
                                    ) : authorPanel?.is_author ? (
                                        <div className="py-4 text-center">
                                            <CheckCircle2 className="mx-auto text-green-500" size={44} />
                                            <p className="mt-3 text-lg font-bold">Kamu sudah menjadi Penulis</p>
                                            <p className="mt-1 text-sm text-white/60">
                                                Nama pena kamu: <span className="font-semibold text-white">{authorPanel.pen_name}</span>. Kamu bisa langsung mengupload karya dan memantau statusnya di Karya Saya.
                                            </p>
                                            <div className="mt-4 flex flex-wrap justify-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => goTo(route('author.upload'))}
                                                    className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-bold text-white transition hover:bg-primary-dark"
                                                >
                                                    <Upload size={16} /> Upload Karya
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => goTo(route('author.works'))}
                                                    className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 font-bold text-white transition hover:bg-white/20"
                                                >
                                                    <FolderOpen size={16} /> Karya Saya
                                                </button>
                                            </div>
                                        </div>
                                    ) : applyState === 'sent' ? (
                                        <div className="py-4 text-center">
                                            <CheckCircle2 className="mx-auto text-green-500" size={44} />
                                            <p className="mt-3 text-lg font-bold">Pengajuan terkirim!</p>
                                            <p className="mx-auto mt-1 max-w-md text-sm text-white/60">
                                                Admin akan meninjaunya, dan kamu akan menerima notifikasi setelah pengajuan diproses.
                                            </p>
                                        </div>
                                    ) : authorPanel?.application?.status === 'pending' ? (
                                        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                                            <Clock className="mt-0.5 shrink-0 text-amber-400" />
                                            <div>
                                                <p className="font-bold">Pengajuanmu sedang menunggu review admin</p>
                                                <p className="mt-1 text-sm text-white/60">
                                                    Nama pena: {authorPanel.application.pen_name} · Genre: {authorPanel.application.genres}. Kamu akan menerima notifikasi setelah pengajuan diproses.
                                                </p>
                                            </div>
                                        </div>
                                    ) : (
                                        <form onSubmit={submitApply} className="grid gap-4">
                                            {authorPanel?.application?.status === 'rejected' && (
                                                <div className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4">
                                                    <XCircle className="mt-0.5 shrink-0 text-red-400" />
                                                    <div>
                                                        <p className="font-bold">Pengajuan sebelumnya belum disetujui</p>
                                                        <p className="mt-0.5 text-sm text-white/60">Kamu bisa mengajukan lagi dengan mengisi form di bawah ini.</p>
                                                    </div>
                                                </div>
                                            )}
                                            {applyErrors.form && (
                                                <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{applyErrors.form}</p>
                                            )}
                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Nama Pena</label>
                                                <input value={applyForm.data.pen_name} onChange={(e) => applyForm.setData('pen_name', e.target.value)} className={inputCls} placeholder="Nama yang tampil sebagai penulis" />
                                                {applyErrors.pen_name && <p className="mt-1 text-sm text-red-400">{applyErrors.pen_name}</p>}
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Bio Singkat</label>
                                                <textarea value={applyForm.data.bio} onChange={(e) => applyForm.setData('bio', e.target.value)} className={inputCls} rows={3} placeholder="Ceritakan sedikit tentang dirimu sebagai penulis..." />
                                                {applyErrors.bio && <p className="mt-1 text-sm text-red-400">{applyErrors.bio}</p>}
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Genre yang Ditulis</label>
                                                <input value={applyForm.data.genres} onChange={(e) => applyForm.setData('genres', e.target.value)} className={inputCls} placeholder="Contoh: Novel, Cerpen, Puisi, Nonfiksi" />
                                                {applyErrors.genres && <p className="mt-1 text-sm text-red-400">{applyErrors.genres}</p>}
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Contoh Karya (opsional)</label>
                                                <input value={applyForm.data.sample_url} onChange={(e) => applyForm.setData('sample_url', e.target.value)} className={inputCls} placeholder="https://... (tautan ke contoh tulisanmu)" />
                                                {applyErrors.sample_url && <p className="mt-1 text-sm text-red-400">{applyErrors.sample_url}</p>}
                                            </div>
                                            <label className="flex cursor-pointer items-start gap-2 text-sm text-white/80">
                                                <input type="checkbox" checked={applyForm.data.agreed} onChange={(e) => applyForm.setData('agreed', e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
                                                <span>Saya menyatakan karya yang saya upload adalah karya orisinal saya sendiri, atau saya memiliki hak/izin untuk menerbitkannya di Ruang Membaca.</span>
                                            </label>
                                            {applyErrors.agreed && <p className="text-sm text-red-400">{applyErrors.agreed}</p>}
                                            <div>
                                                <button type="submit" disabled={applyState === 'sending'} className="rounded-full bg-primary px-6 py-2.5 font-bold text-white transition hover:bg-primary-dark disabled:opacity-60">
                                                    {applyState === 'sending' ? 'Mengirim...' : 'Kirim Pengajuan'}
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            </PanelShell>
                        )}

                        {panel === 'shelf' && (
                            <PanelShell
                                title={<>Rak <span className="text-primary">Saya</span></>}
                                sub="Bookmark, favorit & riwayat bacaanmu"
                                onClose={closePanel}
                            >
                                <div className="overflow-y-auto p-4 sm:p-5">
                                    {!auth.user ? (
                                        <div className="py-4 text-center">
                                            <BookOpen className="mx-auto text-primary" size={44} />
                                            <p className="mt-3 text-lg font-bold">Masuk dulu untuk melihat Rak Saya</p>
                                            <p className="mx-auto mt-1 max-w-md text-sm text-white/60">
                                                Bookmark, buku favorit, dan riwayat bacaanmu tersimpan di akunmu dan bisa dibuka dari ruangan ini.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => goTo(route('login'))}
                                                className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-bold text-white transition hover:bg-primary-dark"
                                            >
                                                <LogIn size={16} /> Masuk
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <ShelfSection
                                                title="Bookmark"
                                                Icon={BookmarkIcon}
                                                items={myShelf?.bookmarks || []}
                                                emptyText="Belum ada bookmark. Tandai halaman dari ruang baca, nanti muncul di sini."
                                                allHref={route('bookmarks.index')}
                                                meta={(b) => (b.label ? `${b.label} · Hal. ${b.page}` : `Hal. ${b.page}`)}
                                            />
                                            <ShelfSection
                                                title="Favorit"
                                                Icon={Heart}
                                                items={myShelf?.favorites || []}
                                                emptyText="Belum ada buku favorit."
                                                allHref={route('favorites.index')}
                                                meta={(b) => b.author || ''}
                                            />
                                            <ShelfSection
                                                title="Riwayat Bacaan"
                                                Icon={History}
                                                items={myShelf?.history || []}
                                                emptyText="Belum ada riwayat bacaan. Buku yang kamu baca akan tercatat di sini."
                                                allHref={route('history.index')}
                                                meta={(b) => (b.is_finished ? 'Selesai dibaca' : `Hal. ${b.current_page} dari ${b.total_pages}`)}
                                            />
                                        </>
                                    )}
                                </div>
                            </PanelShell>
                        )}

                        {panel === 'painting' && (
                            <PanelShell
                                title={painting.title}
                                sub={`${painting.artist} · ${painting.year}`}
                                onClose={closePanel}
                                maxW="max-w-lg"
                            >
                                <div className="overflow-y-auto p-4 sm:p-5">
                                    <img src={painting.img} alt={painting.title} className="w-full rounded-lg border-4 border-[#A9832F] object-cover shadow-lg" />
                                    <p className="mt-4 text-sm leading-relaxed text-white/80">{painting.desc}</p>
                                    <p className="mt-3 text-xs text-white/40">Karya domain publik · Reproduksi: Wikimedia Commons</p>
                                </div>
                            </PanelShell>
                        )}
                    </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                    {zones.map(({ label, desc, href, Icon, panel: zonePanel }) => (
                        <Link
                            key={label}
                            href={href}
                            onClick={zonePanel && !failed
                                ? (e) => { e.preventDefault(); setPanel(zonePanel); }
                                : undefined}
                            className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-sm transition hover:border-primary hover:text-primary dark:border-ink-border dark:bg-ink-surface"
                        >
                            <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon size={20} /></span>
                            <span className="text-left">
                                <span className="block font-bold leading-tight">{label}</span>
                                <span className="block text-xs text-muted dark:text-darkmuted">{desc}</span>
                            </span>
                        </Link>
                    ))}
                </div>

                {failed && (
                    <div className="mt-8">
                        <div className="card p-5">
                            <p className="font-bold">Mode 3D tidak tersedia di perangkat ini</p>
                            <p className="mt-1 text-sm text-muted dark:text-darkmuted">
                                Browser/perangkatmu tidak mendukung WebGL. Tenang — semua isi ruangan tetap bisa dijelajahi lewat daftar di bawah ini.
                            </p>
                        </div>
                        <h2 className="mt-8 text-xl font-extrabold">Buku Pilihan & Rak Buku</h2>
                        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                            {fallbackBooks.map((book) => (
                                <Link key={book.slug} href={urls.book(book.slug)} className="card overflow-hidden">
                                    <div className="relative flex aspect-[2/3] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-primary to-primary-dark text-white">
                                        {book.cover_url ? (
                                            <img src={book.cover_url} alt={book.title} className="h-full w-full object-cover" loading="lazy" />
                                        ) : (
                                            <div className="px-4 text-center">
                                                <BookOpen className="mx-auto mb-2" size={36} />
                                                <p className="font-bold leading-snug">{book.title}</p>
                                                <p className="mt-1 text-xs opacity-80">{book.author}</p>
                                            </div>
                                        )}
                                    </div>
                                    <div className="p-3">
                                        <h3 className="line-clamp-1 font-bold">{book.title}</h3>
                                        <p className="text-sm text-muted dark:text-darkmuted">{book.author}</p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Layar loading bergaya brand: tampil selama ruangan &
                sampul dimuat, lalu MEMUDAR menampakkan ruangan yang
                tertanam di halaman (tidak lagi gerbang yang memaksa
                masuk layar penuh). */}
            {!failed && overlay !== 'gone' && (
                <div
                    className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-[#0B0705] px-6 text-center text-white transition-opacity duration-700 ${overlay === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
                >
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary shadow-lg">
                        <LibraryBig size={34} className="text-white" />
                    </span>
                    <div>
                        <p className="text-2xl font-extrabold">Ruang <span className="text-primary">Membaca</span></p>
                        <p className="mt-1 text-sm font-medium tracking-wide text-white/60">Ruang 3D — Perpustakaan Virtual</p>
                    </div>
                    <span className="mt-2 h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-primary" />
                    <p className="animate-pulse font-medium">Memasuki Ruang 3D…</p>
                    <div className="h-1.5 w-56 overflow-hidden rounded-full bg-white/15">
                        <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="text-xs text-white/50">Menyiapkan ruangan & sampul buku…</p>
                </div>
            )}
        </AppLayout>
    );
}
