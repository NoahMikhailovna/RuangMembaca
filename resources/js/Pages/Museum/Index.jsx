import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Bookmark as BookmarkIcon, CheckCircle2, Clock, DoorOpen, FolderOpen, Heart, History, Home, Layers, LibraryBig, LogIn, Maximize, Minimize, MousePointerClick, Newspaper, PenLine, RotateCcw, Search, Sparkles, Target, Upload, Volume2, VolumeX, X, XCircle } from 'lucide-react';
import AppLayout from '../../Layouts/AppLayout';

const SPINE_COLORS = ['#6E2C32', '#2F3A40', '#70492F', '#3F5240', '#2E4058', '#8A7352', '#4A4540', '#7E3B30', '#56685A', '#9B8663'];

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

/**
 * Tekstur penanda zona gaya lettering kuningan: TANPA papan hitam —
 * huruf serif timbul warna perunggu/kuningan + garis rambut & belah
 * ketupat kecil, latar transparan menyatu dengan dinding. tone
 * 'dark' = huruf perunggu gelap untuk dinding krem; 'light' = huruf
 * kuningan terang untuk latar kayu gelap (meja resepsionis/gerbang).
 */
function makePlaqueTexture(THREE, title, sub, w = 2.6, h = 0.62, tone = 'dark') {
    const W = 1024;
    const H = Math.max(96, Math.round(1024 * h / w));
    const [canvas, ctx] = makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);
    const main = tone === 'light' ? '#E7C98F' : '#5C3D16';
    const subCol = tone === 'light' ? 'rgba(243,234,216,0.88)' : '#4A3115';
    const rule = tone === 'light' ? 'rgba(231,201,143,0.75)' : 'rgba(140,100,45,0.65)';
    const spaced = (text, ls) => String(text).split('').join('\u2009'.repeat(ls));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Pusat VISUAL teks (batas tinta huruf pertama–terakhir) harus
    // tepat di tengah bidang, bukan sekadar pusat advance-width:
    // side-bearing huruf pertama/terakhir tidak simetris, sehingga
    // fillText di W/2 membuat tinta bergeser dari pusat mesh
    // (lettering archway terbaca tidak tengah & huruf terakhir
    // mepet tiang sudut). Kompensasi memakai actualBoundingBox.
    const inkCenterX = (text) => {
        const m = ctx.measureText(text);
        const l = m.actualBoundingBoxLeft;
        const r = m.actualBoundingBoxRight;
        if (typeof l !== 'number' || typeof r !== 'number') return W / 2;
        return W / 2 + (l - r) / 2;
    };
    const inkWidth = (text) => {
        const m = ctx.measureText(text);
        const l = m.actualBoundingBoxLeft;
        const r = m.actualBoundingBoxRight;
        return (typeof l === 'number' && typeof r === 'number') ? l + r : m.width;
    };
    const titleText = spaced(title, 2);
    let fs = Math.min(H * (sub ? 0.40 : 0.52), 150);
    ctx.font = `700 ${fs}px Georgia, 'Times New Roman', serif`;
    // Tinta judul dibatasi 78% lebar bidang: margin kiri-kanan
    // nyata (>=11% tiap sisi) agar huruf ujung bebas dari tiang
    // sudut/kusen di samping lettering.
    while (inkWidth(titleText) > W * 0.78 && fs > 20) {
        fs -= 4;
        ctx.font = `700 ${fs}px Georgia, 'Times New Roman', serif`;
    }
    const titleY = sub ? H * 0.34 : H * 0.46;
    const titleX = inkCenterX(titleText);
    // Bayangan timbul sangat tipis agar huruf terbaca di plester.
    ctx.fillStyle = tone === 'light' ? 'rgba(0,0,0,0.45)' : 'rgba(255,252,240,0.55)';
    ctx.fillText(titleText, titleX, titleY + 2);
    ctx.fillStyle = main;
    ctx.fillText(titleText, titleX, titleY);
    // Garis rambut + belah ketupat di bawah judul.
    const ruleY = titleY + fs * 0.72;
    const half = Math.min(W * 0.34, inkWidth(titleText) / 2 + 30);
    ctx.strokeStyle = rule;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(W / 2 - half, ruleY); ctx.lineTo(W / 2 - 16, ruleY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2 + 16, ruleY); ctx.lineTo(W / 2 + half, ruleY); ctx.stroke();
    ctx.save();
    ctx.translate(W / 2, ruleY); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = main;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
    if (sub) {
        let sfs = Math.min(H * 0.25, 72);
        ctx.font = `600 ${sfs}px Georgia, 'Times New Roman', serif`;
        while (inkWidth(sub) > W * 0.84 && sfs > 24) {
            sfs -= 3;
            ctx.font = `600 ${sfs}px Georgia, 'Times New Roman', serif`;
        }
        ctx.fillStyle = subCol;
        ctx.fillText(sub, inkCenterX(sub), H * 0.80);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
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
    // Satu ubin = 2,4 m x 1,8 m: 12 papan selebar 15 cm.
    const [canvas, ctx] = makeCanvas(1024, 768);
    const rnd = seededRand(2024);
    const shades = ['#8C6A49', '#937250', '#856343', '#8F6C4B', '#9A7854'];
    for (let row = 0; row < 12; row++) {
        const y = row * 64;
        const start = rnd() * 1024;
        let x = 0;
        while (x < 1024) {
            const len = Math.min(1024 - x, 420 + rnd() * 380);
            const color = shades[Math.floor(rnd() * shades.length)];
            // Digambar dua kali agar sambungan ubin tidak putus.
            [(start + x) % 1024, ((start + x) % 1024) - 1024].forEach((px) => {
                ctx.fillStyle = color;
                ctx.fillRect(px, y, len, 64);
                ctx.fillStyle = 'rgba(45,28,15,0.45)';
                ctx.fillRect(px, y, 2, 64);
            });
            x += len;
        }
        for (let g = 0; g < 14; g++) {
            const gy = y + 4 + rnd() * 56;
            ctx.strokeStyle = rnd() < 0.7 ? 'rgba(58,36,18,0.14)' : 'rgba(225,195,150,0.12)';
            ctx.lineWidth = 0.7 + rnd() * 1.4;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.bezierCurveTo(340, gy + (rnd() - 0.5) * 9, 680, gy + (rnd() - 0.5) * 9, 1024, gy);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(45,28,15,0.45)';
        ctx.fillRect(0, y, 1024, 2);
    }
    const tex = canvasTex(THREE, canvas, 13 / 2.4, 10 / 1.8);
    return tex;
}


/* ===== OVERHAUL: pabrik tekstur prosedural (canvas, tanpa aset eksternal) ===== */
function seededRand(seed) {
    let a = seed >>> 0;
    return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
}
function canvasTex(THREE, canvas, rx = 1, ry = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
}
/** Plester krem hangat: speckle halus + sapuan vertikal sangat tipis. */
function makePlasterTexture(THREE) {
    const [canvas, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(41);
    ctx.fillStyle = '#E9DFCB'; ctx.fillRect(0, 0, 512, 512);
    // Bercak lebar samar (bekas roskam), lalu butiran halus.
    for (let i = 0; i < 90; i++) {
        const x = rnd() * 512, y = rnd() * 512, r = 30 + rnd() * 70;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const c = rnd() < 0.5 ? '176,154,118' : '255,250,238';
        g.addColorStop(0, `rgba(${c},0.07)`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 7000; i++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(140,118,86,0.09)' : 'rgba(255,252,242,0.12)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 1.5, 1.5);
    }
    return canvasTex(THREE, canvas, 2, 2);
}

/** Serat kayu furnitur: garis serat bergelombang + mata kayu sesekali. */
function makeWoodGrainTexture(THREE, base, dark, light, seed) {
    const [canvas, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(seed);
    ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
        const y = rnd() * 512;
        ctx.strokeStyle = rnd() < 0.62 ? dark : light;
        ctx.globalAlpha = 0.10 + rnd() * 0.22;
        ctx.lineWidth = 0.8 + rnd() * 2.6;
        ctx.beginPath(); ctx.moveTo(-10, y);
        ctx.bezierCurveTo(140, y + (rnd() - 0.5) * 14, 360, y + (rnd() - 0.5) * 14, 522, y + (rnd() - 0.5) * 8);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
        const kx = 60 + rnd() * 392, ky = 60 + rnd() * 392;
        for (let r = 12; r > 2; r -= 3) {
            ctx.strokeStyle = dark; ctx.globalAlpha = 0.16;
            ctx.beginPath(); ctx.ellipse(kx, ky, r * 1.7, r, 0.2, 0, Math.PI * 2); ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;
    return canvasTex(THREE, canvas, 1, 1);
}
/** Anyaman halus + motif kecil berulang untuk karpet. */
function paintWeave(ctx, seed, motif) {
    const rnd = seededRand(seed);
    ctx.fillStyle = motif;
    ctx.globalAlpha = 0.28;
    for (let y = 80; y < 450; y += 44) for (let x = 80 + ((y / 44) % 2) * 22; x < 450; x += 44) {
        ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 7); ctx.lineTo(x - 5, y); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 26000; i++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,240,215,0.08)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 1.3, 2.4);
    }
}
function makeRugTexture(THREE, base, border, motif, seed) {
    const [canvas, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
    [[14, border, 28], [36, motif, 3], [48, border, 10], [60, motif, 2]].forEach(([i, color, lw]) => {
        ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.strokeRect(i, i, 512 - i * 2, 512 - i * 2);
    });
    paintWeave(ctx, seed, motif);
    return canvasTex(THREE, canvas, 1, 1);
}
function makeRoundRugTexture(THREE, base, border, motif, seed) {
    const [canvas, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = base; ctx.fillRect(0, 0, 512, 512);
    paintWeave(ctx, seed, motif);
    [[242, border, 28], [222, motif, 3], [208, border, 10], [196, motif, 2], [70, motif, 2], [60, border, 8]].forEach(([r, color, lw]) => {
        ctx.strokeStyle = color; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.arc(256, 256, r, 0, Math.PI * 2); ctx.stroke();
    });
    return canvasTex(THREE, canvas, 1, 1);
}
/** Plafon berkotak (coffer) lembut. */
function makeCeilingTexture(THREE) {
    const [canvas, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#EFE6D2'; ctx.fillRect(0, 0, 512, 512);
    const rnd = seededRand(7);
    for (let i = 0; i < 5000; i++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(190,165,125,0.08)' : 'rgba(255,252,242,0.10)';
        ctx.fillRect(rnd() * 512, rnd() * 512, 1.6, 1.6);
    }
    ctx.strokeStyle = 'rgba(150,120,85,0.45)'; ctx.lineWidth = 7;
    ctx.strokeRect(26, 26, 460, 460);
    ctx.strokeStyle = 'rgba(150,120,85,0.28)'; ctx.lineWidth = 3;
    ctx.strokeRect(52, 52, 408, 408);
    return canvasTex(THREE, canvas, 4, 3);
}
/** Genteng sirap baris-baris untuk atap. */
function makeRoofTexture(THREE) {
    const [canvas, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(99);
    ctx.fillStyle = '#6E3520'; ctx.fillRect(0, 0, 512, 512);
    const shades = ['#7C3F24', '#743A20', '#84462A', '#6A3319'];
    for (let row = 0; row < 8; row++) {
        const y = row * 64;
        for (let col = -1; col < 8; col++) {
            const x = col * 72 + (row % 2 ? 36 : 0);
            ctx.fillStyle = shades[Math.floor(rnd() * shades.length)];
            ctx.fillRect(x + 2, y + 2, 68, 60);
            ctx.fillStyle = 'rgba(255,215,170,0.10)';
            ctx.fillRect(x + 2, y + 2, 68, 7);
        }
        ctx.fillStyle = 'rgba(30,12,5,0.55)';
        ctx.fillRect(0, y + 58, 512, 6);
    }
    return canvasTex(THREE, canvas, 3, 2);
}
/** Daun pagar tanaman: ribuan bintik daun dua hijau. */
function makeHedgeTexture(THREE) {
    const [canvas, ctx] = makeCanvas(384, 256);
    const rnd = seededRand(1234);
    ctx.fillStyle = '#33582B'; ctx.fillRect(0, 0, 384, 256);
    const greens = ['#3E6B34', '#4C7D40', '#2C4F26', '#5C8F4C', '#6FA35A'];
    for (let i = 0; i < 5200; i++) {
        ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
        ctx.globalAlpha = 0.5 + rnd() * 0.5;
        ctx.beginPath();
        ctx.ellipse(rnd() * 384, rnd() * 256, 2 + rnd() * 4.5, 1.4 + rnd() * 3, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    return canvasTex(THREE, canvas, 6, 1);
}
/** Lempeng batu jalan setapak / fondasi. */
function makeStoneTexture(THREE) {
    const [canvas, ctx] = makeCanvas(512, 512);
    const rnd = seededRand(555);
    ctx.fillStyle = '#8F7F63'; ctx.fillRect(0, 0, 512, 512);
    const shades = ['#B7A582', '#AB9976', '#C0AE8B', '#A08C6A'];
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
        const x = col * 171 + (row % 2 ? -60 : 0), y = row * 128;
        ctx.fillStyle = shades[Math.floor(rnd() * shades.length)];
        ctx.beginPath();
        ctx.roundRect(x + 7, y + 7, 157, 114, 16);
        ctx.fill();
        for (let i = 0; i < 260; i++) {
            ctx.fillStyle = rnd() < 0.5 ? 'rgba(90,75,55,0.18)' : 'rgba(255,248,230,0.14)';
            ctx.fillRect(x + 12 + rnd() * 147, y + 12 + rnd() * 104, 2, 2);
        }
    }
    return canvasTex(THREE, canvas, 1, 6);
}
/** Lingkungan refleksi prosedural (equirect): langit hangat, tanah cokelat. */
function makeEnvTexture(THREE) {
    const [canvas, ctx] = makeCanvas(512, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#BFD9EE');
    g.addColorStop(0.42, '#F6E3C2');
    g.addColorStop(0.55, '#E8C9A0');
    g.addColorStop(0.72, '#8A6A4C');
    g.addColorStop(1, '#4A3423');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
    const sun = ctx.createRadialGradient(360, 84, 4, 360, 84, 90);
    sun.addColorStop(0, 'rgba(255,244,205,1)');
    sun.addColorStop(0.25, 'rgba(255,220,160,0.55)');
    sun.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = sun; ctx.fillRect(250, 0, 220, 190);
    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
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
    ctx.fillStyle = 'rgba(190,156,96,0.55)';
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

/** Balok bertepi tumpul agar furnitur menangkap cahaya di sudutnya. */
function makeBevelBox(THREE, w, h, d) {
    if (Math.min(w, h, d) < 0.03) return new THREE.BoxGeometry(w, h, d);
    const r = Math.min(0.018, Math.min(w, h, d) * 0.25);
    const geo = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
    const p = geo.attributes.position, n = geo.attributes.normal;
    const half = [w / 2, h / 2, d / 2];
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        ['x', 'y', 'z'].forEach((k, a) => {
            const inner = half[a] - r;
            if (Math.abs(v[k]) < half[a] - 1e-5) v[k] = Math.sign(v[k]) * inner;
            c[k] = Math.max(-inner, Math.min(inner, v[k]));
        });
        v.sub(c).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        c.addScaledVector(v, r);
        p.setXYZ(i, c.x, c.y, c.z);
    }
    return geo;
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
    const { urls, debug = {} } = data;
    // Pajangan tiap ruangan HANYA jenisnya sendiri: Rak Buku khusus
    // buku, rak miring Ruang Zine khusus zine, pajangan Ruang
    // Artikel khusus artikel (termasuk item face-out & yang bisa
    // diklik). Controller sudah menyaring di query; saringan di
    // sini pengaman agar prop campuran dari sumber mana pun tidak
    // pernah memajang artikel/zine di Rak Buku lagi. Stok kurang
    // dari jumlah pajangan = tampil sebanyak yang ada, tidak
    // diisi dari jenis lain.
    const shelfBooks = (data.shelfBooks || []).filter((b) => !b.type || b.type === 'book');
    const zineDisplay = (data.zineDisplay || []).filter((b) => b.type === 'zine');
    const articleDisplay = (data.articleDisplay || []).filter((b) => b.type === 'article');
    let disposed = false;
    const disposables = [];
    const track = (obj) => { disposables.push(obj); return obj; };

    // ===== OVERHAUL: kualitas adaptif (rendah/sedang/tinggi) =====
    // ?grafis=rendah|sedang|tinggi mengunci tingkat; tanpa parameter
    // = otomatis: mulai dari kemampuan perangkat, lalu sampel FPS
    // menaikkan/menurunkan tingkat. Rendah: tanpa bayangan & post.
    // Sedang: bayangan 1024 + vignette. Tinggi: bayangan 2048 +
    // vignette/grain + DPR penuh. Anggaran: draw call < 300,
    // segitiga < 400 ribu (diukur dari scene graph, lihat getState).
    const grafisReq = String(debug.grafis || 'auto').toLowerCase();
    const coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    // Otomatis mulai ringan di HP/tablet dan GPU bawaan (atau tanpa GPU),
    // supaya pengunjung tidak perlu mengatur apa pun.
    const weakGpu = (() => {
        const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
        if (!gl) return true;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        return /Intel(?!.*\bArc\b)|Radeon(\(TM\))? (Vega \d+ )?Graphics|SwiftShader|llvmpipe|Basic Render/i.test(name);
    })();
    const autoQuality = coarsePointer || weakGpu ? 'rendah' : 'tinggi';
    let quality = ['rendah', 'sedang', 'tinggi'].includes(grafisReq) ? grafisReq : autoQuality;
    let qualityAuto = !['rendah', 'sedang', 'tinggi'].includes(grafisReq);
    const QUALITY = {
        rendah: { dpr: 1, shadow: 0, post: false, dust: false, pagePx: 700 },
        sedang: { dpr: 1.25, maxPx: 2.1e6, shadow: 1024, post: false, dust: false, pagePx: 1000 },
        tinggi: { dpr: 1.5, maxPx: 3.0e6, shadow: 2048, post: false, dust: false, pagePx: 1400 },
    };

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Batasi juga jumlah piksel: layar penuh resolusi tinggi paling membebani GPU.
    const pixelRatio = () => Math.min(
        window.devicePixelRatio || 1,
        QUALITY[quality].dpr,
        Math.sqrt((QUALITY[quality].maxPx || Infinity) / Math.max(1, container.clientWidth * container.clientHeight))
    );
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = QUALITY[quality].shadow > 0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Peta bayangan diperbarui 20x per detik, bukan di setiap frame.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    let lastShadow = 0;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a120b);
    // Refleksi lingkungan prosedural: logam/kaca/kulit buku mendapat
    // pantulan hangat tanpa HDRI eksternal.
    scene.environment = track(makeEnvTexture(THREE));
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.22;

    // Post-processing murah satu pass: vignette + grade hangat +
    // grain sangat halus. Render ke target HDR lalu ACES+sRGB di
    // shader (tone mapping renderer hanya jalan ke canvas).
    const postRT = new THREE.WebGLRenderTarget(2, 2, {
        type: THREE.HalfFloatType,
        samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    disposables.push(postRT);
    const postScene = new THREE.Scene();
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postFxMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
            tDiffuse: { value: postRT.texture },
            uTime: { value: 0 },
            uExposure: { value: 1.12 },
            uGrain: { value: 0.028 },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        // Hanya meneruskan hasil render: tone mapping dan konversi sRGB
        // memakai chunk bawaan Three, sehingga semua tingkat grafis
        // menghasilkan warna yang sama.
        fragmentShader: [
            'varying vec2 vUv;',
            'uniform sampler2D tDiffuse;',
            'void main(){',
            '  gl_FragColor = texture2D(tDiffuse, vUv);',
            '  #include <tonemapping_fragment>',
            '  #include <colorspace_fragment>',
            '}',
        ].join('\n'),
    });
    disposables.push(postFxMat);
    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postFxMat);
    postQuad.frustumCulled = false;
    postScene.add(postQuad);
    let dustPoints = null;
    let shaftGroup = null;
    const applyQuality = (q) => {
        quality = q;
        const cfg = QUALITY[q];
        renderer.setPixelRatio(pixelRatio());
        renderer.shadowMap.needsUpdate = true;
        renderer.setSize(container.clientWidth, container.clientHeight);
        const wantShadow = cfg.shadow > 0;
        if (renderer.shadowMap.enabled !== wantShadow) {
            renderer.shadowMap.enabled = wantShadow;
            scene.traverse((o) => {
                if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
            });
        }
        if (sunRef.light) {
            sunRef.light.castShadow = wantShadow;
            if (wantShadow && sunRef.light.shadow.mapSize.x !== cfg.shadow) {
                sunRef.light.shadow.mapSize.set(cfg.shadow, cfg.shadow);
                if (sunRef.light.shadow.map) { sunRef.light.shadow.map.dispose(); sunRef.light.shadow.map = null; }
            }
        }
        if (spotRef.light) spotRef.light.castShadow = q === 'tinggi';
        if (dustPoints) dustPoints.visible = cfg.dust;
        if (shaftGroup) shaftGroup.visible = cfg.post;
        postFxMat.uniforms.uGrain.value = q === 'tinggi' ? 0.028 : 0.012;
        onResizeRef.fn();
    };
    const sunRef = { light: null };
    const spotRef = { light: null };
    const onResizeRef = { fn: () => {} };

    const camera = new THREE.PerspectiveCamera(68, container.clientWidth / container.clientHeight, 0.1, 100);
    // Titik mulai kini di HALAMAN (jalan setapak, menghadap gedung,
    // di dalam pagar dekat gerbang) — bukan lagi di dalam aula.
    camera.position.set(0, 1.65, 15.5);

    const hemi = new THREE.HemisphereLight(0xf1f3f2, 0xc4b39a, 1.35);
    scene.add(hemi);
    const amb = new THREE.AmbientLight(0xfff6ea, 0.3);
    scene.add(amb);
    // Matahari kini membuang bayangan lembut: atap & furnitur
    // menaungi interior (siang = interior hangat berlampu, halaman
    // terang), pohon/pagar/ring memberi kedalaman di halaman.
    const sun = new THREE.DirectionalLight(0xffead0, 2.8);
    sun.position.set(10, 13, 17);
    sun.target.position.set(0, 0, 6);
    scene.add(sun);
    scene.add(sun.target);
    sun.castShadow = QUALITY[quality].shadow > 0;
    sun.shadow.mapSize.set(QUALITY[quality].shadow || 1024, QUALITY[quality].shadow || 1024);
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 60;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    sunRef.light = sun;
    // Spot hangat dari lampu gantung tengah aula: kolam cahaya +
    // bayangan furnitur/pustakawan/kucing di lantai aula.
    const aulaSpot = new THREE.SpotLight(0xffd4a3, 14, 13, 1.08, 0.65, 1.6);
    aulaSpot.position.set(0, 3.55, 0.4);
    aulaSpot.target.position.set(0, 0, 0.4);
    scene.add(aulaSpot);
    scene.add(aulaSpot.target);
    aulaSpot.castShadow = quality === 'tinggi';
    aulaSpot.shadow.mapSize.set(1024, 1024);
    aulaSpot.shadow.bias = -0.0003;
    aulaSpot.shadow.normalBias = 0.02;
    spotRef.light = aulaSpot;

    const std = (opts) => track(new THREE.MeshStandardMaterial(opts));
    // Registri lampu ruangan untuk sistem waktu nyata: intensitas
    // tiap lampu diskalakan dari nilai dasarnya mengikuti fase hari.
    const lampLights = [];
    lampLights.push({ light: aulaSpot, base: 14 });
    // Kayu furnitur berurat (tekstur prosedural + bump halus).
    const woodTex = track(makeWoodGrainTexture(THREE, '#8A6743', '#553A22', '#AC8A62', 17));
    const woodDarkTex = track(makeWoodGrainTexture(THREE, '#503B2C', '#2F2118', '#6E5642', 23));
    const wood = std({ map: woodTex, bumpMap: woodTex, bumpScale: 0.25, roughness: 0.6 });
    const woodDark = std({ map: woodDarkTex, bumpMap: woodDarkTex, bumpScale: 0.25, roughness: 0.55 });
    const pagesMat = std({ color: 0xf1e6ce, roughness: 1 });
    const brassMat = std({ color: 0xb08d57, roughness: 0.42, metalness: 0.9, envMapIntensity: 1.6 });
    const fabricRedMat = std({ color: 0x6b2a31, roughness: 0.95 });
    const fabricTealMat = std({ color: 0x526356, roughness: 0.95 });
    const fabricNavyMat = std({ color: 0x32435a, roughness: 0.95 });

    const weave = (() => {
        const [cv, cx] = makeCanvas(128, 128);
        const rnd = seededRand(61);
        for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) {
            const v = Math.round(205 + rnd() * 50);
            cx.fillStyle = `rgb(${v},${v},${v})`;
            cx.fillRect(x, y, 2, 2);
        }
        return track(canvasTex(THREE, cv, 3, 3));
    })();
    [fabricRedMat, fabricTealMat, fabricNavyMat].forEach((m) => { m.map = weave; m.bumpMap = weave; m.bumpScale = 0.4; });
    const swayers = [];
    const sway = (obj, amp) => swayers.push({ obj, amp, base: obj.rotation.z, phase: swayers.length * 1.7 });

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

    // Material warna punggung bersama (cache): badan buku statis
    // sekadarnya digabung per warna pada finalizeStaticMerge —
    // buku multi-material lama berharga 6 draw call per buku.
    const spineMats = new Map();
    const spineMat = (css) => {
        if (!spineMats.has(css)) spineMats.set(css, std({ color: new THREE.Color(css), roughness: 0.82 }));
        return spineMats.get(css);
    };
    // Buku muka sampul: badan kotak (sampul belakang + punggung +
    // tepi halaman atas) + bidang sampul depan asli yang interaktif.
    // Klik membuka BUKU 3D yang bisa dibaca (bukan navigasi keluar).
    const makeBook = (book, index, w = 0.52, h = 0.78, t = 0.09) => {
        const spineCss = SPINE_COLORS[index % SPINE_COLORS.length];
        const g = new THREE.Group();
        const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, t)), spineMat(spineCss));
        g.add(body);
        const pageTop = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.94, 0.018, t * 0.82)), pagesMat);
        pageTop.position.y = h / 2 - 0.004;
        g.add(pageTop);
        const coverMat = std({ roughness: 0.5, envMapIntensity: 0.5 });
        coverMat.map = track(makeFallbackCoverTexture(THREE, book, spineCss));
        loadCover(book.cover_url, (tex) => { coverMat.map = tex; coverMat.needsUpdate = true; });
        const cover = new THREE.Mesh(track(new THREE.PlaneGeometry(w * 0.985, h * 0.985)), coverMat);
        cover.position.z = t / 2 + 0.002;
        g.add(cover);
        markInteractive(cover, book.title, urls.book(book.slug));
        cover.userData.book = book;
        cover.userData.bookRoot = g;
        return g;
    };

    const makeSpineBook = (book, index, h, t) => {
        const spineCss = SPINE_COLORS[index % SPINE_COLORS.length];
        const g = new THREE.Group();
        const body = new THREE.Mesh(track(new THREE.BoxGeometry(t, h, 0.19)), spineMat(spineCss));
        g.add(body);
        const pageTop = new THREE.Mesh(track(new THREE.BoxGeometry(t * 0.85, 0.016, 0.17)), pagesMat);
        pageTop.position.y = h / 2 - 0.003;
        g.add(pageTop);
        const front = std({ roughness: 0.78 });
        front.map = track(makeSpineTexture(THREE, book.title, spineCss));
        const spinePlane = new THREE.Mesh(track(new THREE.PlaneGeometry(t * 0.94, h * 0.97)), front);
        spinePlane.position.z = 0.096;
        g.add(spinePlane);
        markInteractive(spinePlane, book.title, urls.book(book.slug));
        spinePlane.userData.book = book;
        spinePlane.userData.bookRoot = g;
        return g;
    };

    const makeGenericBook = (index, w, h, t) => {
        const geo = track(new THREE.BoxGeometry(w, h, t));
        return new THREE.Mesh(geo, spineMat(SPINE_COLORS[(index * 3 + 1) % SPINE_COLORS.length]));
    };

    // Lettering zona TIDAK PERNAH interaktif (permintaan user):
    // keterangan tulisan hanya penanda visual — hover/klik hanya
    // pada objeknya sendiri (rak, pintu, meja, gerbang).
    const makePlaque = (title, sub, w, h, label, url, tone = 'dark') => {
        const mat = std({ roughness: 0.55, transparent: true, alphaTest: 0.02, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        mat.map = track(makePlaqueTexture(THREE, title, sub, w, h, tone));
        const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), mat);
        mesh.raycast = () => {}; // tidak pernah kena pick/hover/klik
        return mesh;
    };

    // ---------- Ruangan ----------
    const room = new THREE.Group();
    scene.add(room);
    const addBox = (w, h, d, mat, x, y, z, parent = room) => {
        const m = new THREE.Mesh(track(makeBevelBox(THREE, w, h, d)), mat);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    };

    // Rumpun daun: satu geometri daun dipakai berulang, lalu digabung.
    const leafGeo = track(new THREE.CircleGeometry(1, 5));
    leafGeo.scale(0.55, 1, 1);
    const leafRnd = seededRand(317);
    const foliage = (parent, x, y, z, rx, ry, count, size, mat) => {
        for (let i = 0; i < count; i++) {
            const a = leafRnd() * Math.PI * 2, u = leafRnd() * 2 - 1, k = Math.cbrt(leafRnd());
            const q = Math.sqrt(1 - u * u) * k;
            const leaf = new THREE.Mesh(leafGeo, mat);
            leaf.position.set(x + Math.cos(a) * q * rx, y + u * k * ry, z + Math.sin(a) * q * rx);
            leaf.rotation.set(leafRnd() * 2 - 1, leafRnd() * Math.PI * 2, leafRnd() * 2 - 1);
            leaf.scale.setScalar(size * (0.7 + leafRnd() * 0.6));
            parent.add(leaf);
        }
    };
    // Cornice plester di semua ruangan; lis lantai di ruang samping.
    const mouldMat = std({ color: 0xd8cbb0, roughness: 0.85 });
    [[-6.5, 6.5, -5, 5], [-14.5, -6.5, -5, 1], [6.5, 14.5, -1, 5]].forEach(([x0, x1, z0, z1], room3) => {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0 - 0.04, d = z1 - z0 - 0.04;
        [[0.07, 0.04, 4.305], [0.03, 0.09, 4.33]].forEach(([h, t, y]) => {
            addBox(w, h, t, mouldMat, cx, y, z0 + t / 2 + 0.005);
            addBox(w, h, t, mouldMat, cx, y, z1 - t / 2 - 0.005);
            addBox(t, h, d, mouldMat, x0 + t / 2 + 0.005, y, cz);
            addBox(t, h, d, mouldMat, x1 - t / 2 - 0.005, y, cz);
        });
        if (room3) {
            addBox(w, 0.14, 0.05, woodDark, cx, 0.07, z0 + 0.045);
            addBox(w, 0.14, 0.05, woodDark, cx, 0.07, z1 - 0.045);
            addBox(0.05, 0.14, d, woodDark, room3 === 1 ? x0 + 0.045 : x1 - 0.045, 0.07, cz);
        }
    });
    // Ambang dan kusen dalam jendela selatan barat (di atas Meja Penulis).
    addBox(1.86, 0.06, 0.2, wood, -3.4, 1.62, 4.91);
    addBox(1.72, 0.1, 0.03, woodDark, -3.4, 1.54, 4.975);
    [-3.4, 3.4].forEach((wx) => {
        addBox(1.88, 0.09, 0.09, woodDark, wx, 3.29, 4.955);
        [-0.89, 0.89].forEach((dx) => addBox(0.08, 1.6, 0.07, woodDark, wx + dx, 2.45, 4.965));
    });

    const floorTex = track(makeWoodTexture(THREE));
    const floorMat = std({ map: floorTex, bumpMap: floorTex, bumpScale: 0.2, roughness: 0.48, envMapIntensity: 0.7 });
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(13, 10)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    room.add(floor);
    const rugMat = std({ roughness: 1 });
    rugMat.map = track(makeRoundRugTexture(THREE, '#6B2C33', '#3A171C', '#C4AC7E', 77));
    const rug = new THREE.Mesh(track(new THREE.CircleGeometry(2.35, 44)), rugMat);
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.012, 0.4);
    room.add(rug);
    const ceilingTex = track(makeCeilingTexture(THREE));
    const ceilingMat = std({ shadowSide: THREE.DoubleSide, map: ceilingTex, bumpMap: ceilingTex, bumpScale: 0.25, roughness: 1 });
    const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(13, 10)), ceilingMat);
    ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 4.35; // di bawah alas atap (4.36)
    room.add(ceiling);
    // Balok plafon DIPENDEKKAN (13 -> 12.9): versi lama ujung balok
    // berhenti TEPAT di bidang dinding timur/barat (x +-6.5) sehingga
    // muka ujung balok KOPLANAR dengan bidang dinding -> z-fighting
    // (bercak cokelat kedap-kedip di sambungan atas dinding-plafon).
    // Kini ujung balok berhenti 5 cm sebelum bidang dinding: tidak
    // ada lagi dua muka yang berhimpit di titik itu.
    [-3, 0, 3].forEach((z) => addBox(12.9, 0.18, 0.24, woodDark, 0, 4.28, z));

    // Dinding dua sisi: dinding barat & timur kini berbagi dengan
    // ruangan baru di baliknya, jadi harus terlihat dari dua arah.
    const plasterTex = track(makePlasterTexture(THREE));
    const wallMat = std({ map: plasterTex, bumpMap: plasterTex, bumpScale: 0.22, roughness: 0.96, side: THREE.DoubleSide });
    const mkWall = (w, x, y, z, rotY) => {
        const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, 4.4)), wallMat);
        m.position.set(x, y, z); m.rotation.y = rotY;
        room.add(m);
    };
    const mkWallH = (w, h, x, y, z, rotY) => {
        const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), wallMat);
        m.position.set(x, y, z); m.rotation.y = rotY;
        room.add(m);
    };
    mkWall(13, 0, 2.2, -5, 0);
    // Dinding barat & timur TIDAK utuh lagi: masing-masing punya satu
    // lubang pintu TERBUKA (archway tanpa daun) ke ruangan baru —
    // barat ke Ruang Zine (z -4.95..-3.65), timur ke Ruang Artikel
    // (z 3.75..4.95); tinggi lubang 0..2.4, di atasnya ambang dinding,
    // dan tiang kayu menutup sisa segmen di sudut ruangan.
    // Dinding barat kini tersusun dari segmen-segmen karena di sisi
    // selatannya ada LUBANG JENDELA ASLI (z 1.40..3.80, y 1.60..3.30)
    // tembus pandang ke luar — lihat blok jendela di bawah.
    mkWall(5.05, -6.5, 2.2, -1.125, Math.PI / 2);
    mkWall(1.2, -6.5, 2.2, 4.4, Math.PI / 2);
    mkWallH(2.4, 1.6, -6.5, 0.8, 2.6, Math.PI / 2);
    mkWallH(2.4, 1.1, -6.5, 3.85, 2.6, Math.PI / 2);
    mkWallH(1.3, 2.0, -6.5, 3.4, -4.3, Math.PI / 2);
    addBox(0.2, 4.4, 0.2, woodDark, -6.5, 2.2, -4.97);
    addBox(0.14, 2.4, 0.14, woodDark, -6.5, 1.2, -3.65);
    addBox(0.14, 0.14, 1.44, woodDark, -6.5, 2.44, -4.3);
    mkWall(8.75, 6.5, 2.2, -0.625, -Math.PI / 2);
    mkWallH(1.2, 2.0, 6.5, 3.4, 4.35, -Math.PI / 2);
    addBox(0.2, 4.4, 0.2, woodDark, 6.5, 2.2, 4.97);
    addBox(0.14, 2.4, 0.14, woodDark, 6.5, 1.2, 3.75);
    addBox(0.14, 0.14, 1.34, woodDark, 6.5, 2.44, 4.35);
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
    // Segmen selatan kini juga berlubang untuk dua JENDELA ASLI
    // dua arah (x -4.25..-2.55 & 2.55..4.25, y 1.65..3.25) — posisi
    // persis tempelan jendela eksterior lama, kini tembus pandang
    // dari dalam ke halaman dan sebaliknya.
    mkSouth(2.25, 4.4, -5.375, 2.2);
    mkSouth(1.88, 4.4, -1.61, 2.2);
    mkSouth(1.7, 1.65, -3.4, 0.825);
    mkSouth(1.7, 1.15, -3.4, 3.825);
    mkSouth(1.88, 4.4, 1.61, 2.2);
    mkSouth(2.25, 4.4, 5.375, 2.2);
    mkSouth(1.7, 1.65, 3.4, 0.825);
    mkSouth(1.7, 1.15, 3.4, 3.825);
    mkSouth(1.34, 2.1, 0, 3.35);
    // Rangka ungkap (reveal) di kedalaman lubang, menutup celah antara
    // kusen pintu dan tepi lubang dinding.
    addBox(0.1, 2.3, 0.18, woodDark, -0.62, 1.15, 5.0);
    addBox(0.1, 2.3, 0.18, woodDark, 0.62, 1.15, 5.0);
    addBox(1.34, 0.12, 0.18, woodDark, 0, 2.33, 5.0);
    // Ambang pintu di lantai.
    addBox(1.3, 0.035, 0.36, woodDark, 0, 0.018, 4.95);
    const trimMat = std({ color: 0x3f2f24, roughness: 0.5 }); // lis lantai walnut
    addBox(13, 0.16, 0.05, trimMat, 0, 0.08, -4.97);
    addBox(5.83, 0.16, 0.05, trimMat, -3.585, 0.08, 4.97);
    addBox(5.83, 0.16, 0.05, trimMat, 3.585, 0.08, 4.97);
    addBox(0.05, 0.16, 8.65, trimMat, -6.47, 0.08, 0.675);
    addBox(0.05, 0.16, 8.75, trimMat, 6.47, 0.08, -0.625);

    // Panel bawah dinding (dua tone: kayu hangat di bawah, krem di atas)
    addBox(13, 1.02, 0.04, wood, 0, 0.59, -4.96);
    addBox(5.83, 1.02, 0.04, wood, -3.585, 0.59, 4.96);
    addBox(5.83, 1.02, 0.04, wood, 3.585, 0.59, 4.96);
    addBox(0.04, 1.02, 8.65, wood, -6.46, 0.59, 0.675);
    addBox(0.04, 1.02, 8.75, wood, 6.46, 0.59, -0.625);
    addBox(13, 0.07, 0.06, woodDark, 0, 1.13, -4.96);
    addBox(5.83, 0.07, 0.06, woodDark, -3.585, 1.13, 4.96);
    addBox(5.83, 0.07, 0.06, woodDark, 3.585, 1.13, 4.96);
    addBox(0.06, 0.07, 8.65, woodDark, -6.46, 1.13, 0.675);
    addBox(0.06, 0.07, 8.75, woodDark, 6.46, 1.13, -0.625);

    // OVERHAUL detail arsitektur aula: lis mahkota (crown molding)
    // dua lapis di sambungan dinding-plafon, tiang panel wainscot
    // berirama, dan bingkai panel molding di dinding timur (tetap
    // bersih dari pajangan sesuai keputusan user — murni arsitektur).
    // Semua kotak statis sematerial: digabung finalizeStaticMerge.
    addBox(12.96, 0.14, 0.09, woodDark, 0, 4.3, -4.94);
    addBox(12.96, 0.07, 0.13, wood, 0, 4.2, -4.92);
    addBox(4.2, 0.14, 0.09, woodDark, 0, 4.3, 4.94);
    addBox(1.78, 0.14, 0.09, woodDark, -5.59, 4.3, 4.94);
    addBox(1.78, 0.14, 0.09, woodDark, 5.59, 4.3, 4.94);
    addBox(0.09, 0.14, 9.96, woodDark, -6.44, 4.3, 0);
    addBox(0.09, 0.14, 9.96, woodDark, 6.44, 4.3, 0);
    for (let x = -5.85; x <= 5.86; x += 1.3) {
        addBox(0.09, 0.94, 0.055, woodDark, x, 0.59, -4.945);
        if (Math.abs(x) > 1.1) addBox(0.09, 0.94, 0.055, woodDark, x, 0.59, 4.945);
    }
    // Bingkai panel molding dinding timur DIHAPUS atas permintaan
    // user (terbaca seperti bingkai gambar kosong) — dinding timur
    // kembali bersih: plester + wainscot saja.

    // ---------- Jendela ASLI tembus pandang (dinding barat) ----------
    // Panel lukisan pemandangan palsu (matahari + bukit di canvas)
    // DIBUANG: dinding barat kini sungguh berlubang di sini dan
    // dipasangi KACA transparan — dari dalam terlihat langit kubah,
    // horizon, dan pepohonan luar yang sesungguhnya, ikut fase
    // cahaya waktu nyata. Material kaca dipakai bersama oleh semua
    // jendela asli (barat + dua jendela selatan).
    const glassMat = std({
        color: 0xd8eefb, roughness: 0.08, metalness: 0.15,
        transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
    });
    const winGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(2.4, 1.7)), glassMat);
    winGlass.position.set(-6.5, 2.45, 2.6);
    winGlass.rotation.y = Math.PI / 2;
    room.add(winGlass);
    // Rangka ungkap kayu melapisi tepi lubang (menutup pandangan
    // miring menembus dinding setipis bidang).
    addBox(0.2, 0.07, 2.54, woodDark, -6.5, 3.335, 2.6);
    addBox(0.2, 0.07, 2.54, woodDark, -6.5, 1.565, 2.6);
    addBox(0.2, 1.84, 0.07, woodDark, -6.5, 2.45, 1.365);
    addBox(0.2, 1.84, 0.07, woodDark, -6.5, 2.45, 3.835);
    addBox(0.07, 0.09, 2.56, woodDark, -6.44, 3.34, 2.6);
    addBox(0.07, 0.09, 2.56, woodDark, -6.44, 1.56, 2.6);
    addBox(0.07, 1.86, 0.09, woodDark, -6.44, 2.45, 1.36);
    addBox(0.07, 1.86, 0.09, woodDark, -6.44, 2.45, 3.84);
    addBox(0.05, 1.7, 0.05, woodDark, -6.45, 2.45, 2.6);
    addBox(0.05, 0.05, 2.4, woodDark, -6.45, 2.45, 2.6);
    addBox(0.14, 0.06, 2.7, wood, -6.4, 1.5, 2.6);
    const winLight = new THREE.PointLight(0xf4efe4, 7, 8, 2);
    winLight.position.set(-5.7, 2.4, 2.6);
    scene.add(winLight);

    // ---------- Lampu gantung di tengah ruangan ----------
    const pendantLight = new THREE.PointLight(0xffd4a3, 13, 11, 2);
    pendantLight.position.set(0, 3.35, 0.4);
    scene.add(pendantLight);
    lampLights.push({ light: pendantLight, base: 13 });
    const shadeMat = std({ color: 0x7f1d2d, roughness: 0.38, metalness: 0.35, envMapIntensity: 0.9, side: THREE.DoubleSide });
    const bulbMat = std({ color: 0xfff2cf, emissive: 0xffca7a, emissiveIntensity: 2.2, roughness: 0.4 });
    [-2.2, 0, 2.2].forEach((x) => {
        const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8)), brassMat);
        cord.position.set(x, 4.04, 0.4);
        room.add(cord);
        const canopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.085, 0.09, 14)), brassMat);
        canopy.position.set(x, 4.36, 0.4);
        room.add(canopy);
        const shade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.3, 0.3, 22, 1, true)), shadeMat);
        shade.position.set(x, 3.6, 0.4);
        room.add(shade);
        const rimRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.3, 0.012, 8, 28)), brassMat);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.position.set(x, 3.45, 0.4);
        room.add(rimRing);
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
        const g = new THREE.Group();
        const put = (bw, bh, bd, mat, x, y, z) => {
            const m = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), mat);
            m.position.set(x, y, z);
            g.add(m);
            return m;
        };
        const pick = () => spineMat(SPINE_COLORS[nextRand(SPINE_COLORS.length)]);
        let x = -w / 2;
        while (w / 2 - x > 0.04) {
            const left = w / 2 - x;
            if (left > 0.34 && nextRand(14) === 0) {
                // Tumpukan mendatar.
                let y = -0.4;
                for (let i = 0; i < 3 + nextRand(3); i++) {
                    const t = 0.045 + nextRand(3) * 0.01;
                    put(0.24 + nextRand(8) / 100, t, 0.17, pick(), x + 0.16, y + t / 2, 0);
                    y += t;
                }
                x += 0.33;
                continue;
            }
            const t = Math.min(left, 0.038 + nextRand(40) / 1000);
            const h = 0.52 + nextRand(28) / 100, z = -nextRand(5) / 100;
            put(t - 0.004, h, 0.17, pick(), x + t / 2, -0.4 + h / 2, z);
            if (nextRand(3) === 0) put(t - 0.008, 0.012, 0.004, brassMat, x + t / 2, -0.4 + h * 0.78, z + 0.088);
            x += t;
        }
        return g;
    };
    rowBase.forEach((baseY, r) => {
        const face = shelfBooks[r * 8];
        const spines = shelfBooks.slice(r * 8 + 1, r * 8 + 8);
        const items = [{ kind: 'cluster', w: 2.3 }, { kind: 'div', w: 0.07 }];
        if (face) items.push({ kind: 'face', book: face, idx: r * 8, w: 0.58 });
        spines.forEach((b, j) => {
            items.push({ kind: 'spine', book: b, idx: r * 8 + 1 + j, w: 0.085 + nextRand(4) * 0.012 });
            if (j % 3 === 1) items.push({ kind: 'gen', w: 0.07 + nextRand(4) * 0.012 });
        });
        const filler = { kind: 'cluster', w: 1.6 };
        items.push(filler, { kind: 'div', w: 0.07 }, { kind: 'cluster', w: 2.3 });
        let total = items.reduce((s, it) => s + it.w, 0);
        filler.w += Math.max(0, (SW - 1.1) - total);
        total = items.reduce((s, it) => s + it.w, 0);
        let x = -total / 2;
        addBox(0.05, 0.3, 0.2, woodDark, x - 0.06, baseY + 0.035 + 0.15, 0.02, shelf);
        items.forEach((it) => {
            const cx = x + it.w / 2;
            if (it.kind === 'div') {
                addBox(0.06, 0.95, SD - 0.08, wood, cx, baseY + 0.51, 0, shelf);
            } else if (it.kind === 'face') {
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
    // Cornice + plinth + pembagi vertikal rak: proporsi furnitur
    // klasik, bukan kotak polos. Statis sematerial -> tergabung.
    addBox(SW + 0.22, 0.14, SD + 0.14, woodDark, 0, SH + 0.05, 0, shelf);
    addBox(SW + 0.1, 0.07, SD + 0.07, wood, 0, SH - 0.03, 0, shelf);
    addBox(SW + 0.16, 0.16, SD + 0.1, woodDark, 0, 0.05, 0, shelf);
    const shelfPlaque = makePlaque('RAK BUKU', 'Ketuk untuk memilih buku', 3.4, 0.62);
    shelfPlaque.position.set(0, 3.78, -4.72);
    room.add(shelfPlaque);

    // ---------- Dinding timur aula: SENGAJA DIBIARKAN BERSIH ----------
    // "Dinding Pilihan" (bingkai buku unggulan + plakatnya) DIHAPUS
    // atas permintaan user — dinding timur kini polos, hanya archway
    // Ruang Artikel yang menembusnya. Buku unggulan tetap bisa diakses
    // lewat Rak Buku / panel katalog seperti biasa. frameMat tetap
    // didefinisikan di sini karena dipakai bingkai pajangan artikel.
    const frameMat = std({ color: 0x2b2118, roughness: 0.6 });

    // ---------- Galeri Lukisan (dinding barat) ----------
    // Dua lukisan domain publik berbingkai emas di dinding barat
    // (sisi utara dinding barat). Klik lukisan membuka
    // panel keterangannya di dalam ruangan (hooks.onOpenPainting).
    const goldMat = std({ color: 0xc9a24b, roughness: 0.34, metalness: 0.85, envMapIntensity: 1.25 });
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
        markInteractive(art, `${title} — ${artist}`, null);
        art.userData.action = 'painting';
        art.userData.paintingId = id;
        const labelMat = std({ roughness: 0.8 });
        labelMat.map = track(makePaintingLabelTexture(title, artist));
        const label = new THREE.Mesh(track(new THREE.PlaneGeometry(Math.min(w, 1.15), 0.32)), labelMat);
        label.position.set(0, -(h / 2) - 0.27, 0.02);
        g.add(label);
    };
    addPainting({ id: 'starry', title: 'Malam Berbintang', artist: 'Vincent van Gogh', img: '/images/paintings/malam-berbintang.jpg', w: 1.5, h: 1.19, z: -0.55 });
    addPainting({ id: 'mona', title: 'Mona Lisa', artist: 'Leonardo da Vinci', img: '/images/paintings/mona-lisa.jpg', w: 0.86, h: 1.28, z: -2.85 });

    // ---------- Meja Penulis (dinding selatan, barat) ----------
    const authorPlaque = makePlaque('MEJA PENULIS', 'Jadi penulis & terbitkan karyamu', 2.4, 0.52);
    // Plakat DINAIKKAN ke atas jendela selatan baru (y 2.55 → 3.82):
    // posisi lamanya persis menutupi lubang jendela asli di x -3.4.
    // Tetap di dinding & sumbu x yang sama, melabeli mejanya di bawah.
    authorPlaque.position.set(-3.4, 4.06, 4.96);
    authorPlaque.rotation.y = Math.PI;
    room.add(authorPlaque);
    const desk = new THREE.Group();
    desk.position.set(-3.4, 0, 4.3);
    room.add(desk);
    [-0.36, 0.36].forEach((dz) => addBox(1.8, 0.09, 0.035, woodDark, 0, 0.67, dz, desk));
    const deskParts = [
        addBox(2.0, 0.09, 0.85, wood, 0, 0.76, 0, desk),
        addBox(0.07, 0.72, 0.8, woodDark, -0.93, 0.38, 0, desk),
        addBox(0.07, 0.72, 0.8, woodDark, 0.93, 0.38, 0, desk),
    ];
    // Laptop di atas meja: kelompoknya DIPUTAR 180° dari versi awal —
    // sebelumnya engsel layar ada di sisi ruangan sehingga layar
    // membelakangi kursi/pemain; kini layar berdiri di sisi dinding
    // dan tampilannya menghadap pemain, seperti laptop yang dipakai
    // dari sisi ruangan. Kertas ikut dibalik arah serongnya.
    const laptop = new THREE.Group();
    laptop.position.set(-0.25, 0, 0);
    laptop.rotation.y = Math.PI;
    desk.add(laptop);
    const laptopBase = addBox(0.54, 0.03, 0.37, std({ color: 0x1f2937, roughness: 0.5 }), 0, 0.82, 0.02, laptop);
    const laptopScreen = addBox(0.54, 0.35, 0.02, std({ color: 0x111827, roughness: 0.4, emissive: 0x1e3a8a, emissiveIntensity: 0.35 }), 0, 0.98, -0.18, laptop);
    laptopScreen.rotation.x = -0.28;
    const paper = addBox(0.3, 0.015, 0.42, std({ color: 0xffffff, roughness: 1 }), 0.62, 0.815, 0.05, desk);
    paper.rotation.y = -0.25;
    deskParts.push(laptopBase, laptopScreen, paper);
    [deskParts[0], laptopScreen, paper].forEach((p) => { markInteractive(p, 'Meja Penulis', null, true); p.userData.action = 'author'; });

    // ---------- Rak Saya (dinding selatan, timur) ----------
    const myPlaque = makePlaque('RAK SAYA', 'Bookmark, riwayat & favoritmu', 2.4, 0.52);
    // Sama seperti plakat Meja Penulis: dinaikkan ke atas jendela
    // selatan baru di x 3.4 (y 2.55 → 3.82) agar tidak menutupi kaca.
    myPlaque.position.set(3.4, 4.06, 4.96);
    myPlaque.rotation.y = Math.PI;
    room.add(myPlaque);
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
            x += t + 0.025;
            gi += 1;
        }
    });

    // ---------- Pintu Keluar (dinding selatan, tengah) ----------
    // Di antara Meja Penulis (barat) dan Rak Saya (timur); terlihat saat
    // pengunjung memutar pandangan ke belakang. Diklik → animasi keluar.
    // Material pukul tak terlihat bersama untuk bidang-bidang pintu:
    // memastikan hover/klik di area lubang pintu selalu mengenai
    // PINTU lebih dulu (labelnya sendiri), bukan objek di baliknya
    // (raycast menembus lubang pintu yang terbuka ke Rak Buku).
    const hitMatInvisible = std({ color: 0x000000, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    let doorPivot = null;
    const doorGroup = new THREE.Group();
    // Grup digeser 3 cm ke dalam (4.93 → 4.90): daun yang terbuka
    // penuh 180° kini beristirahat rata di depan dinding TANPA
    // menembus lis wainscot (muka wainscot di z 4.94), dan saat
    // tertutup daun duduk sedikit masuk ke rangka ungkap — seperti
    // pintu sungguhan di kusennya.
    doorGroup.position.set(0, 0, 4.90);
    room.add(doorGroup);
    // Kusen pintu
    addBox(0.14, 2.34, 0.12, woodDark, -0.6, 1.17, 0, doorGroup);
    addBox(0.14, 2.34, 0.12, woodDark, 0.6, 1.17, 0, doorGroup);
    addBox(1.34, 0.14, 0.12, woodDark, 0, 2.36, 0, doorGroup);
    // Daun pintu berengsel di sisi kiri (pivot), membuka ke dalam ruangan.
    doorPivot = new THREE.Group();
    doorPivot.position.set(-0.52, 0, 0);
    doorGroup.add(doorPivot);
    // Daun ditinggikan 2.20 -> 2.26 (atas 2.22 -> 2.27): celah
    // cahaya 5 cm di atas daun lama (lubang 0..2.3, reveal atas
    // mulai 2.27) tertutup rapat, tidak ada garis cahaya/kedip.
    const leaf = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.04, 2.26, 0.07)),
        std({ color: 0x7c2d12, roughness: 0.7 })
    );
    leaf.position.set(0.52, 1.14, 0);
    doorPivot.add(leaf);
    const panelGeo = track(new THREE.BoxGeometry(0.78, 0.82, 0.03));
    const panelTop = new THREE.Mesh(panelGeo, wood);
    // Panel ditanam rata ke muka daun (z -0.05 → -0.02, mukanya
    // sejajar muka daun): saat daun terlipat 180°, panel terbuka
    // berada di z 4.905..4.935 — TIDAK lagi menembus muka
    // wainscot (z 4.94) seperti posisi tonjolan lama.
    panelTop.position.set(0.52, 1.62, -0.012);
    doorPivot.add(panelTop);
    const panelBottom = new THREE.Mesh(panelGeo, wood);
    panelBottom.position.set(0.52, 0.64, -0.012);
    doorPivot.add(panelBottom);
    const knob = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.05, 12, 10)),
        std({ color: 0xd4af37, roughness: 0.35, metalness: 0.8 })
    );
    // Knob ditarik nyaris ke bidang daun (z -0.08 → -0.03): saat
    // daun terlipat rata 180°, tonjolan knob tidak lagi menembus
    // bidang dinding selatan (z 5) ke arah halaman.
    knob.position.set(0.92, 1.05, -0.03);
    doorPivot.add(knob);
    // ALUR BARU: pintu ini sekarang pintu ke HALAMAN — membuka saat
    // didekati/diklik dan pemain berjalan sendiri keluar-masuk.
    // Keluar beneran dari Ruang 3D lewat gerbang KELUAR di pagar
    // halaman (action 'exit' pindah ke gerbang).
    [leaf, knob].forEach((m) => {
        markInteractive(m, 'Pintu ke Halaman', null);
        m.userData.action = 'door';
    });
    const exitPlaque = makePlaque('HALAMAN', null, 1.5, 0.52);
    exitPlaque.position.set(0, 2.78, 4.94);
    exitPlaque.rotation.y = Math.PI;
    room.add(exitPlaque);
    // Bidang pukul tak terlihat menutup lubang pintu: dari sisi mana
    // pun (dalam/luar, daun terbuka/tertutup), arahkan kursor ke
    // area pintu → yang terpilih selalu pintu ini, bukan Rak Buku
    // atau objek lain yang terlihat lewat lubang.
    const doorHit = addBox(1.34, 2.3, 0.12, hitMatInvisible, 0, 1.15, 5.0);
    markInteractive(doorHit, 'Pintu ke Halaman', null, true);
    doorHit.userData.action = 'door';

    // ---------- Finishing EKSTERIOR gedung (terlihat dari halaman) ----------
    // Sebelumnya dari halaman gedung terbaca sebagai lempeng krem
    // polos raksasa: dinding tanpa atap, tanpa jendela. Kini diberi
    // atap pelana di atas aula + atap datar di atas dua ruang
    // samping, plint kayu & lis di kaki dinding selatan, dua jendela
    // berbingkai di muka selatan, dan plakat nama di atas pintu.
    const roofTex = track(makeRoofTexture(THREE));
    const roofMat = std({ map: roofTex, bumpMap: roofTex, bumpScale: 0.4, roughness: 0.9 });
    {
        const roofShape = new THREE.Shape();
        roofShape.moveTo(-7.0, 0);
        roofShape.lineTo(7.0, 0);
        roofShape.lineTo(0, 2.0);
        roofShape.closePath();
        const roofGeo = track(new THREE.ExtrudeGeometry(roofShape, { depth: 10.8, bevelEnabled: false }));
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.set(0, 4.36, -5.4);
        room.add(roof);
    }
    [[-10.5, -2], [10.5, 2]].forEach(([rx, rz]) => {
        const slab = new THREE.Mesh(track(new THREE.BoxGeometry(8.7, 0.22, 6.7)), roofMat);
        slab.position.set(rx, 4.5, rz);
        room.add(slab);
    });
    // Plint & lis eksterior kini TERPUTUS di lubang pintu (x
    // -0.67..0.67): versi lama keduanya membentang PENUH 13.3 m
    // MELINTASI lubang pintu, sehingga dari dalam, +-40% bagian
    // bawah lubang pintu yang terbuka tertutup panel cokelat
    // setinggi wainscot ini. Kini dua segmen berhenti tepat di tepi
    // lubang; rentang luar total tetap sama (x -6.65..6.65).
    addBox(5.98, 1.02, 0.07, wood, -3.66, 0.59, 5.04);
    addBox(5.98, 1.02, 0.07, wood, 3.66, 0.59, 5.04);
    addBox(5.98, 0.07, 0.08, woodDark, -3.66, 1.13, 5.04);
    addBox(5.98, 0.07, 0.08, woodDark, 3.66, 1.13, 5.04);
    // Dua jendela fasad selatan kini JENDELA ASLI dua arah: lempeng
    // solid + kaca tempelan lama diganti bingkai empat sisi, rangka
    // ungkap, kaca & palang silang tepat di bidang lubang dinding
    // (x ±3.4, y 1.65..3.25), plus lis & ambang di sisi aula — dari
    // dalam pemain melihat halaman lewat jendela yang sama yang
    // terlihat dari luar.
    [-3.4, 3.4].forEach((wx) => {
        // Bingkai luar (empat sisi — bukan lempeng solid).
        addBox(1.8, 0.1, 0.08, woodDark, wx, 3.27, 5.03);
        addBox(1.8, 0.1, 0.08, woodDark, wx, 1.63, 5.03);
        addBox(0.1, 1.74, 0.08, woodDark, wx - 0.87, 2.45, 5.03);
        addBox(0.1, 1.74, 0.08, woodDark, wx + 0.87, 2.45, 5.03);
        // Rangka ungkap di kedalaman lubang.
        addBox(0.07, 1.6, 0.24, woodDark, wx - 0.865, 2.45, 5.0);
        addBox(0.07, 1.6, 0.24, woodDark, wx + 0.865, 2.45, 5.0);
        addBox(1.8, 0.07, 0.24, woodDark, wx, 3.285, 5.0);
        addBox(1.8, 0.07, 0.24, woodDark, wx, 1.615, 5.0);
        // Kaca + palang silang di bidang dinding (z 5).
        const glass = new THREE.Mesh(track(new THREE.PlaneGeometry(1.7, 1.6)), glassMat);
        glass.position.set(wx, 2.45, 5.0);
        room.add(glass);
        addBox(0.05, 1.6, 0.05, woodDark, wx, 2.45, 5.0);
        addBox(1.7, 0.05, 0.05, woodDark, wx, 2.45, 5.0);
        // Lis dalam + ambang jendela (sisi aula).
        addBox(1.86, 0.09, 0.07, woodDark, wx, 3.29, 4.96);
        addBox(1.86, 0.09, 0.07, woodDark, wx, 1.61, 4.96);
        addBox(0.09, 1.77, 0.07, woodDark, wx - 0.885, 2.45, 4.96);
        addBox(0.09, 1.77, 0.07, woodDark, wx + 0.885, 2.45, 4.96);
        addBox(1.94, 0.06, 0.16, wood, wx, 1.57, 4.93);
    });
    const extPlaque = makePlaque('PERPUSTAKAAN', 'Ruang Membaca', 2.4, 0.62);
    extPlaque.position.set(0, 3.6, 5.06);
    room.add(extPlaque);

    // OVERHAUL fasad: fondasi batu, pilaster sudut, lis segitiga
    // atap (gable trim), kotak bunga di bawah jendela, tirai dalam.
    const stoneTex = track(makeStoneTexture(THREE));
    const stoneMat = std({ map: stoneTex, bumpMap: stoneTex, bumpScale: 0.4, roughness: 0.95 });
    // Fondasi digeser 2 cm keluar: muka dalamnya kini z 5.01,
    // tidak lagi melintasi bidang dinding selatan (z 5) ke sudut
    // Ruang Artikel. Kepala/kaki pilaster juga dipersempit dan
    // digeser masuk agar tepi timurnya berhenti di x 6.48 — versi
    // lama mencapai x 6.55 dan z 4.95, mencuat ke sudut ruangan.
    addBox(5.98, 0.34, 0.12, stoneMat, -3.66, 0.17, 5.07);
    addBox(5.98, 0.34, 0.12, stoneMat, 3.66, 0.17, 5.07);
    [-6.32, 6.32].forEach((px) => {
        addBox(0.34, 4.4, 0.14, woodDark, px, 2.2, 5.03);
        addBox(0.42, 0.22, 0.14, wood, px - Math.sign(px) * 0.05, 4.18, 5.08);
        addBox(0.42, 0.3, 0.14, wood, px - Math.sign(px) * 0.05, 0.42, 5.08);
    });
    [-1, 1].forEach((sgn) => {
        const gable = addBox(7.35, 0.16, 0.1, woodDark, sgn * 3.5, 5.38, 5.42);
        gable.rotation.z = -sgn * 0.278;
    });
    addBox(0.22, 0.34, 0.12, brassMat, 0, 6.42, 5.42);
    const pleat = (w, h, d) => {
        const geo = track(new THREE.BoxGeometry(w, h, d, 24, 1, 1));
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin((p.getX(i) / w) * Math.PI * 7) * 0.016);
        geo.computeVertexNormals();
        return geo;
    };
    // Lisplang atap dan kanopi pintu masuk.
    addBox(14.1, 0.1, 0.07, woodDark, 0, 4.37, 5.43);
    addBox(1.9, 0.08, 0.42, woodDark, 0, 2.55, 5.24);
    [-0.82, 0.82].forEach((dx) => addBox(0.12, 2.5, 0.1, wood, dx, 1.25, 5.08));
    [-3.4, 3.4].forEach((wx) => {
        addBox(1.7, 0.22, 0.3, woodDark, wx, 1.42, 5.16);
        for (let i = 0; i < 7; i++) {
            const fx = wx - 0.72 + i * 0.24;
            foliage(room, fx, 1.57, 5.16, 0.13, 0.08, 22, 0.045, fabricTealMat);
            const flower = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 8, 6)),
                std({ color: [0xa8483f, 0xc99a4e, 0xd8c9b0][i % 3], roughness: 0.8 }));
            flower.position.set(fx + 0.05, 1.67, 5.22);
            room.add(flower);
        }
        // Tirai kain dalam: batang kuningan + dua panel menjuntai.
        // PARALAKS (laporan user): batang yang menonjol 22 cm dari
        // dinding (z 4.78) secara visual MEMOTONG lettering RAK
        // SAYA/MEJA PENULIS dari sudut pandang rendah walau vertikal
        // terpisah — mata 1.65 di batas jalan terdekat (z 4.4),
        // garis singgung atas batang lama (y 3.442, z 4.78) mencapai
        // dinding lettering (z 4.96) pada y 4.29, di atas seluruh
        // lettering (3.80..4.32). Batang kini rapat ke dinding
        // (z 4.90, y 3.38): garis singgung yang sama mencapai
        // dinding pada y 3.61 — 19 cm DI BAWAH tepi bawah lettering
        // (3.80) bahkan dari posisi terdekat & terendah; dari lebih
        // jauh celahnya makin besar. Panel ikut rapat (z 4.87, muka
        // belakang 4.825, tetap 10 cm bebas dari kusen 4.925) dan
        // ujung bawahnya tetap +-19 cm di atas Rak Saya.
        const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 2.44, 10)), brassMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(wx, 3.38, 4.9);
        room.add(rod);
        [-1, 1].forEach((sgn) => {
            const drape = addBox(0.32, 1.28, 0.05, fabricRedMat, wx + sgn * 1.06, 2.72, 4.87);
            drape.geometry = pleat(0.32, 1.28, 0.05);
            drape.rotation.z = sgn * 0.04;
            sway(drape, 0.006);
            addBox(0.36, 0.1, 0.11, brassMat, wx + sgn * 1.06, 2.16, 4.87);
        });
    });
    // Tirai jendela barat aula (di atas bantal kucing). Panel lama
    // benar-benar beririsan dengan ambang jendela dan pita emasnya
    // hanya 1 cm dari kusen dalam. Panel kini dipendekkan, digeser
    // keluar lubang, dan ditarik ke arah ruangan: ujung bawahnya
    // 12 cm di atas ambang, muka belakangnya 10-11 cm dari kusen.
    {
        const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 3.3, 10)), brassMat);
        rod.rotation.x = Math.PI / 2;
        rod.position.set(-6.24, 3.46, 2.6);
        room.add(rod);
        [1.2, 4.0].forEach((dz) => {
            const west = addBox(0.34, 1.78, 0.05, fabricRedMat, -6.25, 2.54, dz);
            west.geometry = pleat(0.34, 1.78, 0.05);
            west.rotation.y = Math.PI / 2;
            sway(west, 0.005);
            addBox(0.11, 0.1, 0.36, brassMat, -6.25, 1.84, dz);
        });
    }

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
    // Cahaya matahari: cakram kecil tegas + halo tipis — versi lama
    // memakai gradien radius 95 yang terbaca sebagai gumpalan glow
    // raksasa memenuhi langit.
    const sunGrad = skyCtx.createRadialGradient(790, 82, 4, 790, 82, 44);
    sunGrad.addColorStop(0, 'rgba(255,248,214,1)');
    sunGrad.addColorStop(0.55, 'rgba(255,240,180,0.5)');
    sunGrad.addColorStop(1, 'rgba(255,240,180,0)');
    skyCtx.fillStyle = sunGrad;
    skyCtx.fillRect(716, 8, 148, 148);
    skyCtx.fillStyle = 'rgba(255,250,220,0.95)';
    skyCtx.beginPath(); skyCtx.arc(790, 82, 15, 0, Math.PI * 2); skyCtx.fill();
    skyCtx.fillStyle = 'rgba(255,255,255,0.92)';
    [[180, 84, 62, 20], [238, 76, 44, 16], [520, 130, 74, 22], [586, 122, 50, 17], [880, 168, 58, 18]].forEach(([cx, cy, rx, ry]) => {
        skyCtx.beginPath(); skyCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); skyCtx.fill();
    });
    const skyTex = track(new THREE.CanvasTexture(skyCanvas));
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
    disposables.push(skyMat);
    // KUBAH LANGIT menggantikan bidang langit datar lama: bola raksasa
    // BackSide mengelilingi seluruh kompleks, jadi ke arah mana pun
    // pemain memandang (termasuk ke atas dari ujung halaman) yang
    // terlihat selalu langit bergradasi mengikuti fase waktu —
    // tidak pernah void hitam pekat. Tint kubah diatur sistem waktu.
    skyMat.fog = false;
    scene.fog = new THREE.Fog(0xa8cdea, 26, 80);
    const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(62, 28, 18)), skyMat);
    skyDome.position.set(0, 0, 8);
    scene.add(skyDome);
    // Bintang untuk malam hari (opacity-nya diatur fase waktu;
    // siang/sore praktis tak terlihat).
    const STAR_N = 380;
    const starPos = new Float32Array(STAR_N * 3);
    for (let i = 0; i < STAR_N; i++) {
        const a = Math.random() * Math.PI * 2;
        const sy = 7 + Math.random() * 46;
        const rr = Math.sqrt(Math.max(1, 57 * 57 - sy * sy));
        starPos[i * 3] = Math.cos(a) * rr;
        starPos[i * 3 + 1] = sy;
        starPos[i * 3 + 2] = 8 + Math.sin(a) * rr;
    }
    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xdfe9ff, fog: false, size: 0.85, transparent: true, opacity: 0, depthWrite: false });
    disposables.push(starMat);
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    stars.visible = false;
    scene.add(stars);
    const [grassCanvas, grassCtx] = makeCanvas(512, 512);
    grassCtx.fillStyle = '#6E9A4C';
    grassCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
        const gx = (i * 173) % 512, gy = (i * 291) % 512, gr = 14 + (i * 37) % 40;
        grassCtx.fillStyle = i % 2 ? 'rgba(84,124,54,0.35)' : 'rgba(140,176,96,0.35)';
        grassCtx.beginPath(); grassCtx.ellipse(gx, gy, gr, gr * 0.6, i % 7, 0, Math.PI * 2); grassCtx.fill();
    }
    // Helai rumput: ribuan goresan pendek dua hijau.
    for (let i = 0; i < 5200; i++) {
        const gx = (i * 197) % 512, gy = (i * 311) % 512;
        grassCtx.strokeStyle = i % 3 ? 'rgba(70,112,46,0.55)' : 'rgba(158,196,112,0.55)';
        grassCtx.lineWidth = 1.3;
        grassCtx.beginPath();
        grassCtx.moveTo(gx, gy);
        grassCtx.lineTo(gx + ((i * 13) % 5) - 2, gy - 4 - (i % 5));
        grassCtx.stroke();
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
    const pathTex = track(makeStoneTexture(THREE));
    const pathMat = std({ map: pathTex, bumpMap: pathTex, bumpScale: 0.35, roughness: 0.95 });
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
    // Rumah jauh: badan, atap pelana, jendela. Warna redup, dibantu fog.
    const houseWalls = [0xbcae96, 0xab9d8b, 0xc6b9a2].map((color) => std({ color, roughness: 1 }));
    const houseRoof = std({ color: 0x7d5142, roughness: 1 });
    const houseGlass = std({ color: 0x4c555c, roughness: 0.5 });
    const mkHouse = (parent, x, z, w, h, d, rotY, i) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        parent.add(g);
        const add = (geo, mat, px, py, pz, ry = 0) => {
            const m = new THREE.Mesh(track(geo), mat);
            m.position.set(px, py, pz);
            m.rotation.y = ry;
            g.add(m);
        };
        add(new THREE.BoxGeometry(w, h, d), houseWalls[i % 3], 0, h / 2, 0);
        const tri = new THREE.Shape();
        tri.moveTo(-w / 2 - 0.2, 0); tri.lineTo(w / 2 + 0.2, 0); tri.lineTo(0, 1.5);
        add(new THREE.ExtrudeGeometry(tri, { depth: d + 0.3, bevelEnabled: false }).toNonIndexed(), houseRoof, 0, h, -(d + 0.3) / 2);
        for (let y = 1.3; y < h - 0.6; y += 1.5) for (let px = -w / 2 + 1; px < w / 2 - 0.5; px += 1.6) {
            add(new THREE.PlaneGeometry(0.6, 0.8), houseGlass, px, y, d / 2 + 0.03);
            add(new THREE.PlaneGeometry(0.6, 0.8), houseGlass, px, y, -d / 2 - 0.03, Math.PI);
        }
    };
    [[-16, 7, 9], [-5.5, 5, 6], [4, 8, 7], [13.5, 5.5, 8], [22, 6.5, 6]].forEach(([bx, bh, bw], i) => {
        mkHouse(outside, bx, 30 + (i % 2) * 1.5, bw, bh - 1, 2, 0, i);
    });

    // ---------- Hamparan jauh & cincin horizon ----------
    // Tanah rumput membentang jauh melampaui pagar (cakram r=58 di
    // bawah tanah existing) + cincin siluet pohon & bangunan redup
    // mengelilingi kompleks: dari ujung halaman mana pun, pandangan
    // keluar berakhir di horizon yang wajar — tepi dunia tidak lagi
    // berhenti kasar menampakkan void. Semua primitif murah.
    const farGround = new THREE.Mesh(
        track(new THREE.CircleGeometry(58, 40)),
        std({ color: 0x74945a, roughness: 1 })
    );
    farGround.rotation.x = -Math.PI / 2;
    farGround.position.set(0, -0.06, 8);
    scene.add(farGround);
    const farTrunkMat = std({ color: 0x5d4630, roughness: 1 });
    const farLeafMats = [std({ color: 0x44683a, roughness: 1 }), std({ color: 0x527a44, roughness: 1 })];

    // TATA LETAK DIPERBAIKI (Ronde 2): versi lama menaruh pohon
    // (r 27..37,5) dan bangunan (r 36..46) pada cincin yang SALING
    // TUMPANG dengan sudut independen — kanopi pohon (jari-jari s.d.
    // 3,25 m) menembus muka lempeng bangunan di sebelahnya. Kini
    // dua cincin DIPISAH TEGAS secara radial: pohon di cincin dalam
    // (r 28..34), bangunan di cincin luar (r 44..48). Jarak pusat
    // minimum antar kedua cincin = 44 - 34 = 10 m, sedangkan
    // jangkauan maksimum kanopi (3,25) + setengah diagonal bangunan
    // terbesar (√(5² + 1,5²) ≈ 5,22) = 8,47 m < 10 m — jadi TIDAK
    // ADA sudut/radius kombinasi apa pun yang bisa beririsan,
    // dari arah pandang mana pun. Kedua cincin tetap murni visual:
    // jauh di luar pagar & area jalan pemain (tidak berubah).
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.13;
        const r = 28 + (i % 4) * 2;
        const fx = Math.sin(a) * r;
        const fz = 12 + Math.cos(a) * r;
        if (fz < 2 && Math.abs(fx) < 13) continue; // jangan menutupi gedung
        const sc = 1.6 + (i % 3) * 0.5;
        const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14 * sc, 0.2 * sc, 1.6 * sc, 7)), farTrunkMat);
        trunk.position.set(fx, 0.8 * sc, fz);
        scene.add(trunk);
        const crown = new THREE.Mesh(track(new THREE.SphereGeometry(1.25 * sc, 10, 8)), farLeafMats[i % 2]);
        crown.position.set(fx, 2.5 * sc, fz);
        scene.add(crown);
    }
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.35;
        const r = 44 + (i % 3) * 2;
        const fx = Math.sin(a) * r;
        const fz = 12 + Math.cos(a) * r;
        if (fz < 3 && Math.abs(fx) < 15) continue; // jangan menutupi gedung
        const bh = 5 + (i % 4) * 1.8;
        const bw = 6 + (i % 3) * 2;
        mkHouse(scene, fx, fz, bw, bh - 1, 3, a, i);
    }
    const trunkMat = std({ color: 0x6d4c2f, roughness: 1 });
    const leafMats = [std({ color: 0x4e7d3a, roughness: 1 }), std({ color: 0x5d8f43, roughness: 1 })];
    const treeMats = [0x55733f, 0x657f49, 0x486636].map((color) => std({ color, roughness: 0.95, side: THREE.DoubleSide }));
    const mkBranch = (parent, from, to, r0, r1) => {
        const dir = to.clone().sub(from);
        const m = new THREE.Mesh(track(new THREE.CylinderGeometry(r1, r0, dir.length(), 7)), trunkMat);
        m.position.copy(from).addScaledVector(dir, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        parent.add(m);
    };
    const mkTree = (x, z, sc) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        outside.add(g);
        const fork = new THREE.Vector3(0, 1.05 * sc, 0);
        mkBranch(g, new THREE.Vector3(), fork, 0.14 * sc, 0.09 * sc);
        [[0, 2.05, 0], [0.55, 1.6, 0.2], [-0.52, 1.68, -0.15], [0.1, 1.55, -0.5], [-0.15, 1.5, 0.5]].forEach(([px, py, pz], i) => {
            const tip = new THREE.Vector3(px, py, pz).multiplyScalar(sc);
            mkBranch(g, fork, tip, 0.06 * sc, 0.02 * sc);
            foliage(g, tip.x, tip.y, tip.z, 0.55 * sc, 0.4 * sc, 130, 0.11 * sc, treeMats[i % 3]);
        });
    };
    mkTree(-3.4, 7.0, 1.1); // utara lapangan (dulu DI DALAM lapangan)
    mkTree(3.6, 11, 1.3);
    mkTree(-4.6, 17.3, 1.45); // selatan lapangan (dulu DI DALAM lapangan)
    mkTree(4.4, 17.5, 1.05);
    mkTree(-3.1, 21, 1.2);
    mkTree(6.2, 14, 1.55);
    [[-1.55, 7.5], [1.6, 12.5], [-2.3, 18.1], [1.55, 22]].forEach(([x, z], i) => {
        foliage(outside, x, 0.24, z, 0.34, 0.22, 170, 0.065, treeMats[i % 3]);
    });
    const poleMat = std({ color: 0x33302b, roughness: 0.7, metalness: 0.4 });
    const lampHeadMat = std({ color: 0xfff6da, emissive: 0xffe9a8, emissiveIntensity: 0.55, roughness: 0.4 });
    [[-2.05, 7.9], [1.7, 14.5], [-1.7, 20]].forEach(([x, z]) => {
        const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.06, 2.7, 8)), poleMat);
        pole.position.set(x, 1.35, z);
        outside.add(pole);
        const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.14, 0.18, 10)), poleMat);
        foot.position.set(x, 0.09, z);
        const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.19, 0.12, 10)), poleMat);
        cap.position.set(x, 2.93, z);
        outside.add(foot, cap);
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 12, 10)), lampHeadMat);
        head.position.set(x, 2.78, z);
        outside.add(head);
    });

    // ================================================================
    // HALAMAN PERPUSTAKAAN (TERBATAS, berpagar ±20×14 m: x -10..10,
    // z 5..19). Diorama jalanan lama kini jadi halaman yang bisa
    // dimasuki pemain lewat pintu selatan: ada lapangan basket kecil
    // di ujung barat, dan gerbang KELUAR di pagar selatan — gerbang
    // itulah jalan pulang beneran dari Ruang 3D (sinematik, lihat
    // startExit). Pagar = batas mutlak area jalan pemain.
    // ================================================================
    // Teras batu tepat di luar pintu.
    const terrace = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 2.4)), pathMat);
    terrace.rotation.x = -Math.PI / 2;
    terrace.position.set(0, 0.007, 6.3);
    outside.add(terrace);

    // Lapangan basket: perkerasan + garis lapangan digambar di canvas.
    const [courtCanvas, courtCtx] = makeCanvas(512, 448);
    courtCtx.fillStyle = '#3D4753';
    courtCtx.fillRect(0, 0, 512, 448);
    for (let i = 0; i < 900; i++) {
        const px = (i * 67) % 512, py = (i * 113) % 448;
        courtCtx.fillStyle = i % 3 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
        courtCtx.fillRect(px, py, 3, 3);
    }
    courtCtx.strokeStyle = 'rgba(247,241,227,0.92)';
    courtCtx.lineWidth = 5;
    courtCtx.strokeRect(16, 16, 480, 416);
    courtCtx.beginPath(); courtCtx.moveTo(256, 16); courtCtx.lineTo(256, 432); courtCtx.stroke();
    courtCtx.beginPath(); courtCtx.arc(256, 224, 52, 0, Math.PI * 2); courtCtx.stroke();
    // Busur tiga angka + kotak kunci menghadap ring di sisi kiri (barat).
    courtCtx.beginPath(); courtCtx.arc(28, 224, 205, -1.15, 1.15); courtCtx.stroke();
    courtCtx.fillStyle = 'rgba(127,29,45,0.85)';
    courtCtx.fillRect(16, 224 - 74, 118, 148);
    courtCtx.fillStyle = 'rgba(17,94,89,0.55)';
    courtCtx.beginPath(); courtCtx.arc(256, 224, 52, 0, Math.PI * 2); courtCtx.fill();
    courtCtx.strokeStyle = 'rgba(247,241,227,0.92)';
    courtCtx.strokeRect(16, 224 - 74, 118, 148);
    const courtTex = track(new THREE.CanvasTexture(courtCanvas));
    courtTex.colorSpace = THREE.SRGBColorSpace;
    courtTex.anisotropy = 4;
    const courtMat = std({ roughness: 0.95 });
    courtMat.map = courtTex;
    const court = new THREE.Mesh(track(new THREE.PlaneGeometry(8.4, 7.2)), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.position.set(-5.2, 0.012, 12);
    outside.add(court);

    // Pagar tanaman (hedge) + tiang kayu mengelilingi halaman.
    const hedgeTex = track(makeHedgeTexture(THREE));
    const hedgeMat = std({ map: hedgeTex, bumpMap: hedgeTex, bumpScale: 0.7, roughness: 1 });
    const hedgeTopMat = std({ map: hedgeTex, bumpMap: hedgeTex, bumpScale: 0.7, color: 0xcfe8c0, roughness: 1 });
    const addHedge = (w, d, x, z) => {
        const h = new THREE.Mesh(track(new THREE.BoxGeometry(w, 1.02, d)), hedgeMat);
        h.position.set(x, 0.51, z);
        outside.add(h);
        // Pita atas KINI SAMA LEBAR dengan badan pagar: versi lama
        // lebih lebar 0.1 m sehingga pada pagar depan (z 5.15) pita
        // hijaunya menembus bidang dinding selatan (z 5) dan tampak
        // dari dalam sebagai lis hijau melayang di atas wainscot,
        // memanjang melewati sudut ruangan & ambang pintu ("bug ijo").
        const top = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.1, d)), hedgeTopMat);
        top.position.set(x, 1.05, z);
        outside.add(top);
    };
    // Pagar sisi dipendekkan di ujung utara (z 5 -> 5.10). Ujung
    // lama pagar timur berhenti TEPAT di bidang dinding selatan
    // Ruang Artikel (z 5, x 9.825..10.175, setinggi wainscot),
    // sehingga muka ujung hijaunya koplanar dengan dinding dan
    // mencuat/berkedip sebagai strip hijau di dalam ruangan.
    // Kini ada celah nyata 10 cm dari dinding; sudutnya tetap
    // menyatu dengan pagar depan (z 5.035..5.385). Pagar barat
    // disamakan agar kedua sudut halaman konsisten.
    addHedge(0.35, 13.9, -10, 12.05);
    addHedge(0.35, 13.9, 10, 12.05);
    addHedge(9.05, 0.35, -5.475, 19);
    addHedge(9.05, 0.35, 5.475, 19);
    // Pagar depan digeser 6 cm menjauhi gedung (5.15 → 5.21) supaya
    // TIDAK ADA bagian pagar yang melintasi bidang dinding (z 5):
    // muka utara pagar kini mulai di z 5.035, bersih dari interior.
    addHedge(9.28, 0.35, -5.36, 5.21);
    addHedge(9.28, 0.35, 5.36, 5.21);
    const postMat = std({ color: 0x5d4028, roughness: 0.9 });
    [[-10, 5.15], [-10, 19], [10, 5.15], [10, 19], [-5, 19], [5, 19], [-5, 5.15], [5, 5.15]].forEach(([x, z]) => {
        const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 1.3, 0.16)), postMat);
        p.position.set(x, 0.65, z);
        outside.add(p);
    });
    // Lampu halaman (menyala di malam hari lewat sistem waktu).
    const yardLight = new THREE.PointLight(0xffd9a0, 0, 17, 2);
    yardLight.position.set(0, 3.2, 12);
    scene.add(yardLight);

    // Gerbang KELUAR di tengah pagar selatan: dua daun berengsel di
    // tiang. DIBANGUN ULANG: versi lama punya balok horizontal yang
    // melayang di atas tiang pagar pendek (1.3 m) dan plakat yang
    // melayang lebih tinggi lagi. Kini dua TIANG GERBANG kokoh
    // (2.62 m) menyangga PAPAN NAMA yang menempel di antara keduanya,
    // dan plakat KELUAR terpasang pada muka papan itu — tidak ada
    // satu pun bagian yang melayang. Diklik → sinematik keluar.
    let gateL = null;
    let gateR = null;
    {
        [-1.06, 1.06].forEach((gx) => {
            const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 2.62, 0.2)), postMat);
            post.position.set(gx, 1.31, 19);
            outside.add(post);
            const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.09, 0.3)), woodDark);
            cap.position.set(gx, 2.66, 19);
            outside.add(cap);
        });
        const signBoard = new THREE.Mesh(track(new THREE.BoxGeometry(2.32, 0.66, 0.09)), woodDark);
        signBoard.position.set(0, 2.28, 19);
        outside.add(signBoard);
        signBoard.raycast = () => {}; // papan nama: bukan target klik (daun gerbang yang interaktif)
        const gatePlaque = makePlaque('KELUAR', 'Sampai jumpa!', 1.9, 0.56, null, null, 'light');
        gatePlaque.position.set(0, 2.28, 18.94);
        gatePlaque.rotation.y = Math.PI;
        outside.add(gatePlaque);
        const slatMat = std({ color: 0x7c4a21, roughness: 0.85 });
        const mkLeaf = (hingeX, dir) => {
            const pivot = new THREE.Group();
            pivot.position.set(hingeX, 0, 19);
            outside.add(pivot);
            const leafMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 1.18, 0.05)), slatMat);
            leafMesh.position.set(dir * 0.45, 0.68, 0);
            pivot.add(leafMesh);
            const bar1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.09, 0.07)), postMat);
            bar1.position.set(dir * 0.45, 1.12, 0);
            pivot.add(bar1);
            const bar2 = bar1.clone();
            bar2.position.y = 0.26;
            pivot.add(bar2);
            markInteractive(leafMesh, 'Gerbang Keluar', null);
            leafMesh.userData.action = 'exit';
            return pivot;
        };
        gateL = mkLeaf(-0.92, 1);
        gateR = mkLeaf(0.92, -1);
    }

    // OVERHAUL halaman: bangku baca, planter bunga tepi jalan,
    // lentera gerbang, bantalan tiang ring. Semua statis.
    const mkBench = (x, z, rotY) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        outside.add(g);
        // Anti z-fighting: tiang sandaran lama semuka persis dengan
        // panel kaki (x +-0.705/0.795) dan muka belakang bilah
        // sandaran koplanar dengan muka belakang tiang (z -0.285).
        // Tiang kini lebih ramping & masuk 3,5 cm dari muka kaki,
        // bilah duduk 5 mm di atas kaki, dan bilah sandaran digeser
        // ke dalam bidang tiang tanpa muka yang berhimpit.
        [-0.75, 0.75].forEach((lx) => {
            addBox(0.09, 0.45, 0.5, woodDark, lx, 0.225, 0, g);
            addBox(0.08, 0.85, 0.09, woodDark, Math.sign(lx) * 0.72, 0.65, -0.24, g);
        });
        [0, 1, 2].forEach((i) => addBox(1.8, 0.05, 0.13, wood, 0, 0.48, -0.16 + i * 0.16, g));
        [0.78, 0.98].forEach((y) => addBox(1.8, 0.13, 0.05, wood, 0, y, -0.235, g));
    };
    mkBench(7.4, 9.6, -Math.PI / 2); // digeser timur: batang pohon (6.2,14) dulu menembus dudukan bangku selatan
    mkBench(7.4, 14.6, -Math.PI / 2);
    [[-1.45, 17.6], [1.45, 16.6]].forEach(([px, pz]) => {
        addBox(0.55, 0.34, 0.55, woodDark, px, 0.17, pz, outside);
        for (let i = 0; i < 5; i++) {
            const fb = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 9, 7)), fabricTealMat);
            fb.position.set(px - 0.16 + (i % 3) * 0.16, 0.42, pz - 0.12 + Math.floor(i / 3) * 0.22);
            outside.add(fb);
            const fl = new THREE.Mesh(track(new THREE.SphereGeometry(0.05, 8, 6)),
                std({ color: [0xdc2626, 0xf59e0b, 0xec4899, 0xffffff][i % 4], roughness: 0.8 }));
            fl.position.set(fb.position.x + 0.06, 0.53, fb.position.z + 0.05);
            outside.add(fl);
        }
    });
    [-1.06, 1.06].forEach((gx) => {
        const lantern = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.22, 0.16)), bulbMat);
        lantern.position.set(gx, 2.42, 18.82);
        outside.add(lantern);
        addBox(0.22, 0.05, 0.22, woodDark, gx, 2.56, 18.82, outside);
    });
    addBox(0.2, 1.15, 0.24, fabricRedMat, -9.32, 1.05, 12, outside);

    // ---------- Ring basket & bola ----------
    const HOOP = { x: -8.62, y: 3.05, z: 12, r: 0.23 };
    const BOARD = { minX: -9.06, maxX: -8.98, minY: 2.98, maxY: 4.02, minZ: 11.2, maxZ: 12.8 };
    {
        const metalMat = std({ color: 0x2f353b, roughness: 0.55, metalness: 0.55 });
        const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.09, 3.9, 10)), metalMat);
        pole.position.set(-9.32, 1.95, 12);
        outside.add(pole);
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.09, 0.09)), metalMat);
        arm.position.set(-9.16, 3.78, 12);
        outside.add(arm);
        const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.04, 1.6)), std({ color: 0xf3f0e8, roughness: 0.5 }));
        board.position.set(-9.02, 3.5, 12);
        outside.add(board);
        // Wajah papan: bingkai + kotak tembak merah (tekstur canvas).
        const [bdCanvas, bdCtx] = makeCanvas(256, 168);
        bdCtx.fillStyle = '#F3F0E8';
        bdCtx.fillRect(0, 0, 256, 168);
        bdCtx.strokeStyle = '#DC2626';
        bdCtx.lineWidth = 7;
        bdCtx.strokeRect(8, 8, 240, 152);
        bdCtx.lineWidth = 5;
        bdCtx.strokeRect(88, 78, 80, 58);
        const bdTex = track(new THREE.CanvasTexture(bdCanvas));
        bdTex.colorSpace = THREE.SRGBColorSpace;
        const bdFaceMat = new THREE.MeshBasicMaterial({ map: bdTex });
        disposables.push(bdFaceMat);
        const bdFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.56, 1.0)), bdFaceMat);
        bdFace.position.set(-8.985, 3.5, 12);
        bdFace.rotation.y = Math.PI / 2;
        outside.add(bdFace);
        const rim = new THREE.Mesh(
            track(new THREE.TorusGeometry(HOOP.r, 0.016, 10, 28)),
            std({ color: 0xd9480f, roughness: 0.4, metalness: 0.6 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(HOOP.x, HOOP.y, HOOP.z);
        outside.add(rim);
        const mount = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.045, 0.09)), metalMat);
        mount.position.set(-8.9, HOOP.y - 0.01, 12);
        outside.add(mount);
        const netMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.75 });
        disposables.push(netMat);
        const net = new THREE.Mesh(track(new THREE.CylinderGeometry(HOOP.r, 0.155, 0.38, 10, 3, true)), netMat);
        net.position.set(HOOP.x, HOOP.y - 0.2, HOOP.z);
        outside.add(net);
    }
    // Bola basket: tekstur oranye + garis jahitan hitam dari canvas.
    const BALL_R = 0.12;
    const BALL_HOME = { x: -4.2, z: 12 };
    const ballState = {
        mode: 'idle', // idle | held | flying | rest
        vel: null,
        scored: false,
        score: 0,
        streak: 0,
        best: 0,
        resetAt: 0,
        prevY: BALL_R,
    };
    let ball = null;
    {
        const [ballCanvas, ballCtx] = makeCanvas(256, 128);
        ballCtx.fillStyle = '#E8730C';
        ballCtx.fillRect(0, 0, 256, 128);
        ballCtx.strokeStyle = '#26221F';
        ballCtx.lineWidth = 3;
        ballCtx.beginPath(); ballCtx.moveTo(0, 64); ballCtx.lineTo(256, 64); ballCtx.stroke();
        [0, 128, 256].forEach((x) => { ballCtx.beginPath(); ballCtx.moveTo(x, 0); ballCtx.lineTo(x, 128); ballCtx.stroke(); });
        [-70, 326].forEach((cx) => { ballCtx.beginPath(); ballCtx.arc(cx, 64, 74, 0, Math.PI * 2); ballCtx.stroke(); });
        const ballTex = track(new THREE.CanvasTexture(ballCanvas));
        ballTex.colorSpace = THREE.SRGBColorSpace;
        const ballMat = std({ roughness: 0.75 });
        ballMat.map = ballTex;
        ball = new THREE.Mesh(track(new THREE.SphereGeometry(BALL_R, 22, 16)), ballMat);
        ball.position.set(BALL_HOME.x, BALL_R, BALL_HOME.z);
        scene.add(ball);
        ballState.vel = new THREE.Vector3();
        markInteractive(ball, 'Bola Basket — klik untuk mengambil', null, true);
        ball.userData.action = 'ball';
    }

    // ---------- Hujan (partikel di luar ruangan saja) ----------
    const RAIN_N = 850;
    const rainPos = new Float32Array(RAIN_N * 3);
    const rainVel = new Float32Array(RAIN_N);
    for (let i = 0; i < RAIN_N; i++) {
        rainPos[i * 3] = -11.5 + Math.random() * 23;
        rainPos[i * 3 + 1] = Math.random() * 11;
        rainPos[i * 3 + 2] = 5.2 + Math.random() * 19;
        rainVel[i] = 8.5 + Math.random() * 3.5;
    }
    const rainGeo = track(new THREE.BufferGeometry());
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({ color: 0xbfd4ea, size: 0.085, transparent: true, opacity: 0, depthWrite: false });
    disposables.push(rainMat);
    const rain = new THREE.Points(rainGeo, rainMat);
    rain.frustumCulled = false;
    rain.visible = false;
    scene.add(rain);
    // Status cuaca: hujan sesekali — undian di awal kunjungan, lalu
    // diundi ulang berkala. Bisa dikunci lewat ?cuaca= (uji/debug).
    let raining = false;
    let weatherLocked = false;
    let nextWeatherRoll = performance.now() + 150000;
    let wetFactor = 0;
    const setRaining = (v) => {
        if (raining === v) return;
        raining = v;
        if (hooks.onWeather) hooks.onWeather(raining);
    };
    if (debug.cuaca === 'hujan') { weatherLocked = true; raining = true; }
    else if (debug.cuaca === 'cerah') { weatherLocked = true; raining = false; }
    else { raining = Math.random() < 0.35; }

    // ===== Cuaca NYATA kota acuan (Open-Meteo, tanpa kunci, CORS) =====
    // Hujan di 3D hanya turun bila di kota acuan sedang benar-benar
    // hujan; awan nyata meredupkan matahari/langit. Fetch gagal =
    // fallback mulus ke rol acak lama. ?cuaca= tetap menang.
    const WEATHER_CITY = { name: 'Bandung', lat: -6.9175, lon: 107.6191 };
    let weatherReal = false;
    let cloudCover = 0;
    let weatherTimer = null;
    const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
    const fetchWeather = async () => {
        if (weatherLocked || typeof fetch !== 'function') return;
        try {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const killer = ctrl ? window.setTimeout(() => ctrl.abort(), 6000) : null;
            const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + WEATHER_CITY.lat
                + '&longitude=' + WEATHER_CITY.lon
                + '&current=precipitation,weather_code,cloud_cover&timezone=Asia%2FJakarta';
            const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
            if (killer) window.clearTimeout(killer);
            if (!res.ok) throw new Error('cuaca');
            const json = await res.json();
            const cur = json && json.current;
            if (!cur) throw new Error('cuaca');
            weatherReal = true;
            cloudCover = Math.max(0, Math.min(100, Number(cur.cloud_cover) || 0)) / 100;
            setRaining((Number(cur.precipitation) || 0) > 0 || RAIN_CODES.has(Number(cur.weather_code)));
        } catch {
            weatherReal = false; // fallback: rol acak lama tetap jalan
        }
    };
    fetchWeather();
    weatherTimer = window.setInterval(fetchWeather, 12 * 60 * 1000);

    // ---------- Tanaman hias ----------
    const mkPlant = (x, z) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        room.add(g);
        const pm = std({ color: 0x8d5a43, roughness: 0.9 });
        const part = (rt, rb, h, y, mat) => {
            const m = new THREE.Mesh(track(new THREE.CylinderGeometry(rt, rb, h, 18)), mat);
            m.position.y = y;
            g.add(m);
        };
        part(0.23, 0.17, 0.42, 0.21, pm);
        part(0.255, 0.245, 0.05, 0.42, pm);
        part(0.215, 0.215, 0.012, 0.447, std({ color: 0x2b1d12, roughness: 1 }));
        const leafMat = std({ color: 0x526b45, roughness: 0.8, side: THREE.DoubleSide });
        part(0.012, 0.025, 0.5, 0.68, woodDark);
        const tmp = new THREE.Group();
        foliage(tmp, 0, 0.82, 0, 0.26, 0.26, 90, 0.075, leafMat);
        foliage(tmp, 0.03, 1.1, -0.02, 0.18, 0.2, 50, 0.065, leafMat);
        const crown = new THREE.InstancedMesh(leafGeo, leafMat, tmp.children.length);
        tmp.children.forEach((leaf, i) => { leaf.updateMatrix(); crown.setMatrixAt(i, leaf.matrix); });
        crown.frustumCulled = false;
        g.add(crown);
        sway(crown, 0.012);
    };
    mkPlant(5.95, -4.3);
    mkPlant(-6.0, 1.6);

    // ================================================================
    // EKSPANSI: Ruang Zine (barat) & Ruang Artikel (timur)
    // Dua ruangan 8×6 m menempel di aula, terhubung lewat archway
    // terbuka di dinding barat (z -4.95..-3.65) dan dinding timur
    // (z 3.75..4.95). Isi aula tidak berubah; lukisan tetap di
    // dinding barat aula karena archway memakai segmen utara yang
    // memang kosong.
    // ================================================================
    const addFloorCeil = (cx, cz) => {
        const tex = track(makeWoodTexture(THREE));
        tex.repeat.set(8 / 2.4, 6 / 1.8);
        const fm = std({ map: tex, bumpMap: tex, bumpScale: 0.2, roughness: 0.48, envMapIntensity: 0.7 });
        const f = new THREE.Mesh(track(new THREE.PlaneGeometry(8, 6)), fm);
        f.rotation.x = -Math.PI / 2;
        f.position.set(cx, 0, cz);
        room.add(f);
        const c = new THREE.Mesh(track(new THREE.PlaneGeometry(8, 6)), ceilingMat);
        c.rotation.x = Math.PI / 2;
        c.position.set(cx, 4.35, cz);
        room.add(c);
        // Balok dipendekkan 8 -> 7.9: ujungnya berhenti 5 cm sebelum
        // bidang dinding kedua sisi (dulu pas koplanar -> z-fighting
        // di sambungan plafon, kelas masalah yang sama seperti aula).
        [-1.5, 1.5].forEach((dz) => addBox(7.9, 0.18, 0.24, woodDark, cx, 4.28, cz + dz));
    };
    const addPendant = (x, z) => {
        const light = new THREE.PointLight(0xffd4a3, 11, 9.5, 2);
        light.position.set(x, 3.3, z);
        scene.add(light);
        lampLights.push({ light, base: 11 });
        const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8)), brassMat);
        cord.position.set(x, 4.04, z);
        room.add(cord);
        const canopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.085, 0.09, 14)), brassMat);
        canopy.position.set(x, 4.36, z);
        room.add(canopy);
        const shade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.3, 0.3, 22, 1, true)), shadeMat);
        shade.position.set(x, 3.6, z);
        room.add(shade);
        const rimRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.3, 0.012, 8, 28)), brassMat);
        rimRing.rotation.x = Math.PI / 2;
        rimRing.position.set(x, 3.45, z);
        room.add(rimRing);
        const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.075, 14, 12)), bulbMat);
        bulb.position.set(x, 3.48, z);
        room.add(bulb);
    };
    const makePosterTexture = (title, sub, bg, fg) => {
        const [canvas, ctx] = makeCanvas(384, 512);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 384, 512);
        ctx.strokeStyle = fg;
        ctx.lineWidth = 10;
        ctx.strokeRect(18, 18, 348, 476);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.font = '800 64px Inter, Arial, sans-serif';
        wrapLines(ctx, title, 310, 3).forEach((l, i) => ctx.fillText(l, 192, 150 + i * 74));
        if (sub) {
            ctx.font = '600 30px Inter, Arial, sans-serif';
            wrapLines(ctx, sub, 310, 3).forEach((l, i) => ctx.fillText(l, 192, 392 + i * 40));
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        return tex;
    };
    const makeFramedCover = (item, idx, w, h) => {
        const g = new THREE.Group();
        const frame = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.13, h + 0.13, 0.06)), frameMat);
        g.add(frame);
        const cm = std({ roughness: 0.5 });
        cm.map = track(makeFallbackCoverTexture(THREE, item, SPINE_COLORS[idx % SPINE_COLORS.length]));
        loadCover(item.cover_url, (tex) => { cm.map = tex; cm.needsUpdate = true; });
        const cover = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), cm);
        cover.position.z = 0.04;
        g.add(cover);
        markInteractive(cover, item.title, urls.book(item.slug));
        cover.userData.book = item;
        cover.userData.bookRoot = g;
        return g;
    };

    // Plakat penunjuk di atas archway, sisi aula. Ukurannya DIKECILKAN
    // (1.1 m, pas selebar lubang pintu) dan dipusatkan tepat di atas
    // ambang: versi lama 2.2 m melebar sampai bertabrakan dengan
    // bingkai lukisan Mona Lisa (barat) dan menutupi sisi archway.
    // Lebar 1.14 + tinta maks 78% bidang -> setengah lebar tinta
    // 0.445 m; huruf terakhir berhenti 12,5 cm sebelum tiang sudut
    // (z -4.87 / 4.87) yang menonjol 4 cm di depan bidang lettering
    // lama — dulu tinta mencapai +-0.565 m, persis mepet tiang itu.
    const zineDoorPlaque = makePlaque('RUANG ZINE', null, 1.14, 0.44);
    zineDoorPlaque.position.set(-6.42, 2.8, -4.3); // sumbu = sumbu lubang pintu barat (-4.95..-3.65)
    zineDoorPlaque.rotation.y = Math.PI / 2;
    room.add(zineDoorPlaque);
    const articleDoorPlaque = makePlaque('RUANG ARTIKEL', null, 1.14, 0.44);
    articleDoorPlaque.position.set(6.42, 2.8, 4.35); // sumbu = sumbu lubang pintu timur (3.75..4.95)
    articleDoorPlaque.rotation.y = -Math.PI / 2;
    room.add(articleDoorPlaque);

    // ---------- Pintu daun di kedua archway ----------
    // Archway kini berdaun pintu sungguhan (mekanisme sama seperti
    // pintu HALAMAN): membuka otomatis saat pemain mendekat, menutup
    // setelah lewat, dan TIDAK menutup selama pemain di ambang.
    // Daun berengsel di satu sisi dan mengayun masuk ke ruangan
    // samping. Keadaan pintu juga menahan pemain: pintu yang masih
    // tertutup tidak bisa ditembus (lihat doorBlocks di sistem gerak).
    const makeArchDoor = (hingeX, hingeZ, leafDirZ, label, which) => {
        const pivot = new THREE.Group();
        pivot.position.set(hingeX, 0, hingeZ);
        room.add(pivot);
        const leafMat = std({ color: 0x7c2d12, roughness: 0.7 });
        const leafMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 2.36, 1.18)), leafMat);
        leafMesh.position.set(0, 1.18, leafDirZ * 0.59);
        pivot.add(leafMesh);
        const panelGeoA = track(new THREE.BoxGeometry(0.03, 0.8, 0.86));
        const panelX = hingeX > 0 ? -0.045 : 0.045; // panel menonjol ke sisi aula
        const pTop = new THREE.Mesh(panelGeoA, wood);
        pTop.position.set(panelX, 1.58, leafDirZ * 0.59);
        pivot.add(pTop);
        const pBot = new THREE.Mesh(panelGeoA, wood);
        pBot.position.set(pTop.position.x, 0.62, leafDirZ * 0.59);
        pivot.add(pBot);
        const knobM = new THREE.Mesh(
            track(new THREE.SphereGeometry(0.045, 12, 10)),
            std({ color: 0xd4af37, roughness: 0.35, metalness: 0.8 })
        );
        knobM.position.set(hingeX > 0 ? -0.07 : 0.07, 1.05, leafDirZ * 1.08);
        pivot.add(knobM);
        markInteractive(leafMesh, label, null);
        leafMesh.userData.action = 'archdoor';
        leafMesh.userData.door = which;
        return pivot;
    };
    // Barat: engsel di tiang utara (-6.5, -4.89), daun menutup ke
    // selatan, membuka mengayun ke dalam Ruang Zine (rotasi -y) dan
    // beristirahat RATA menempel muka dalam dinding utara Ruang
    // Zine — lubang pintu bersih, tidak ada sisa daun di ambang.
    // Timur: dicerminkan dari pintu barat: engsel di tiang SELATAN
    // (6.5, 4.89), daun menutup ke utara (leafDirZ -1), membuka
    // rotasi -y mengayun ke dalam Ruang Artikel dan beristirahat
    // rata menempel muka dalam dinding selatannya.
    // RONDE 3 — angka istirahat dikoreksi: sudut buka kini TEPAT
    // pi/2 (dulu 1.55 rad = 88.8°, miring 1.2°) dan pivot digeser
    // dari z +-4.92 ke +-4.89 dengan offset daun 0.60 -> 0.59. Daun
    // lama saat terbuka penuh ujungnya MENEMBUS muka wainscot ruang
    // samping 7 mm (rentang z daun -4.947..-4.868 vs muka wainscot
    // -4.94); kini rentang z daun -4.917..-4.862: sejajar dinding
    // (0°), celah rata 2.3 cm dari muka wainscot, nol tembus. Saat
    // tertutup daun tetap memenuhi lubang (rentang z -4.89..-3.71
    // & 3.71..4.89; celah ujung 6 cm tertutup tiang kusen yang ada).
    const archDoors = {
        west: {
            pivot: makeArchDoor(-6.5, -4.89, 1, 'Pintu Ruang Zine', 'west'),
            open: 0, target: 0, manualUntil: 0, sign: -1, cx: -6.5, cz: -4.3,
        },
        east: {
            pivot: makeArchDoor(6.5, 4.89, -1, 'Pintu Ruang Artikel', 'east'),
            open: 0, target: 0, manualUntil: 0, sign: -1, cx: 6.5, cz: 4.35,
        },
    };
    // Bidang pukul tak terlihat menutup kedua lubang archway: dari
    // sisi mana pun, kursor di area lubang selalu memilih PINTUNYA
    // (label sendiri) lebih dulu — bukan rak/objek di ruangan
    // seberang yang terlihat lewat lubang (raycast terdekat menang,
    // dan bidang ini selalu lebih dekat daripada isi ruangan lain).
    const archHitW = addBox(0.12, 2.4, 1.3, hitMatInvisible, -6.5, 1.2, -4.3);
    markInteractive(archHitW, 'Pintu Ruang Zine', null, true);
    archHitW.userData.action = 'archdoor';
    archHitW.userData.door = 'west';
    const archHitE = addBox(0.12, 2.4, 1.2, hitMatInvisible, 6.5, 1.2, 4.35);
    markInteractive(archHitE, 'Pintu Ruang Artikel', null, true);
    archHitE.userData.action = 'archdoor';
    archHitE.userData.door = 'east';

    // ---------- Ruang Zine (x -14.5..-6.5, z -5..1) ----------
    addFloorCeil(-10.5, -2);
    mkWall(8, -10.5, 2.2, -5, 0);
    mkWall(6, -14.5, 2.2, -2, Math.PI / 2);
    mkWall(8, -10.5, 2.2, 1, Math.PI);
    addBox(8, 1.02, 0.04, wood, -10.5, 0.59, -4.96);
    addBox(0.04, 1.02, 6, wood, -14.46, 0.59, -2);
    addBox(8, 1.02, 0.04, wood, -10.5, 0.59, 0.96);
    addBox(0.04, 1.02, 4.65, wood, -6.54, 0.59, -1.325);
    addPendant(-10.5, -2);
    const zineRugMat = std({ roughness: 1 });
    zineRugMat.map = track(makeRugTexture(THREE, '#55665A', '#2F3D34', '#BFA878', 88));
    const zineRug = new THREE.Mesh(track(new THREE.PlaneGeometry(4.6, 3.0)), zineRugMat);
    zineRug.rotation.x = -Math.PI / 2;
    zineRug.position.set(-10.5, 0.012, -1.9);
    room.add(zineRug);

    // Rak pajang miring: papan kayu miring ke dinding dengan zine
    // menghadap keluar dalam 2 baris × 5. Papan (di belakang zine)
    // membuka panel zine; tiap zine membuka halamannya sendiri.
    const makeZineRack = (items) => {
        const g = new THREE.Group();
        const board = new THREE.Mesh(track(new THREE.BoxGeometry(3.9, 2.3, 0.07)), woodDark);
        board.position.set(0, 1.52, 0);
        board.rotation.x = -0.30;
        g.add(board);
        markInteractive(board, 'Ruang Zine — pilih zine', null, true);
        board.userData.action = 'zines';
        [-1.75, 1.75].forEach((fx) => {
            const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.55, 0.85)), wood);
            foot.position.set(fx, 0.27, 0.12);
            g.add(foot);
        });
        const restBar = new THREE.Mesh(track(new THREE.BoxGeometry(3.9, 0.08, 0.14)), wood);
        restBar.position.set(0, 0.4, 0.32);
        g.add(restBar);
        [0.52, -0.58].forEach((ry) => {
            const ledge = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.05, 0.12)), wood);
            ledge.position.set(0, ry - 0.4, 0.06);
            board.add(ledge);
        });
        items.forEach((z, i) => {
            const row = Math.floor(i / 5);
            const col = i % 5;
            const mesh = makeBook(z, i + 3, 0.5, 0.74, 0.035);
            mesh.position.set((col - 2) * 0.74, row === 0 ? 0.52 : -0.58, 0.075);
            board.add(mesh);
        });
        return g;
    };
    const rackNorth = makeZineRack(zineDisplay.slice(0, 10));
    rackNorth.position.set(-10.5, 0, -4.6);
    room.add(rackNorth);
    const rackWest = makeZineRack(zineDisplay.slice(10, 20));
    rackWest.position.set(-14.08, 0, -2);
    rackWest.rotation.y = Math.PI / 2;
    room.add(rackWest);
    const zinePlaque = makePlaque('RUANG ZINE', 'Zine & terbitan mandiri', 3.4, 0.62);
    zinePlaque.position.set(-10.5, 3.78, -4.94);
    room.add(zinePlaque);

    // Meja rendah + tumpukan zine teratas bisa diklik per judul.
    const zTable = new THREE.Group();
    zTable.position.set(-10.5, 0, -1.5);
    room.add(zTable);
    const zTop = addBox(2.4, 0.08, 1.1, wood, 0, 0.52, 0, zTable);
    [-0.45, 0.45].forEach((dz) => addBox(2.12, 0.08, 0.035, woodDark, 0, 0.44, dz, zTable));
    markInteractive(zTop, 'Ruang Zine — pilih zine', null, true);
    zTop.userData.action = 'zines';
    [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]].forEach(([lx, lz]) => addBox(0.08, 0.5, 0.08, woodDark, lx, 0.25, lz, zTable));
    zineDisplay.slice(20, 24).forEach((z, i) => {
        const holder = new THREE.Group();
        holder.position.set(-0.86 + i * 0.57, 0.595, 0);
        holder.rotation.y = i % 2 ? -0.08 : 0.1;
        zTable.add(holder);
        const slab = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.035, 0.66)), pagesMat);
        slab.position.y = -0.018;
        holder.add(slab);
        const top = makeBook(z, i + 31, 0.46, 0.64, 0.028);
        top.rotation.x = -Math.PI / 2;
        top.position.y = 0.016;
        holder.add(top);
    });

    // Poster warna-warni di dinding selatan Ruang Zine.
    const posters = [
        { title: 'BACA ZINE!', sub: 'Tulis · Gambar · Sebarkan', bg: '#DC2626', fg: '#FFF7E6', x: -12.3 },
        { title: 'DIY', sub: 'Musik · Puisi · Skena Lokal', bg: '#14532D', fg: '#FEF9C3', x: -8.7 },
    ];
    posters.forEach((p) => {
        const pm = std({ roughness: 0.85 });
        pm.map = track(makePosterTexture(p.title, p.sub, p.bg, p.fg));
        addBox(1.27, 1.62, 0.045, woodDark, p.x, 2.5, 0.985);
        const poster = new THREE.Mesh(track(new THREE.PlaneGeometry(1.15, 1.5)), pm);
        poster.position.set(p.x, 2.5, 0.955);
        poster.rotation.y = Math.PI;
        room.add(poster);
    });
    // Lampu senar Ruang Zine: dua untaian melengkung + bohlam hangat.
    [-3.5, -0.5].forEach((lz) => {
        const pts = [];
        for (let i = 0; i <= 24; i++) {
            const fx = -13.9 + (i / 24) * 6.8;
            const fy = 3.95 - Math.sin((i / 24) * Math.PI) * 0.42;
            pts.push(new THREE.Vector3(fx, fy, lz));
            if (i % 2 === 0 && i > 0 && i < 24) {
                const b = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 10, 8)), bulbMat);
                b.position.set(fx, fy - 0.07, lz);
                room.add(b);
                const drop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 5)), woodDark);
                drop.position.set(fx, fy - 0.035, lz);
                room.add(drop);
            }
        }
        const wireGeo = track(new THREE.BufferGeometry().setFromPoints(pts));
        const wire = new THREE.Line(wireGeo, new THREE.LineBasicMaterial({ color: 0x2a1b10 }));
        disposables.push(wire.material);
        room.add(wire);
    });
    mkPlant(-13.9, 0.45);

    // ---------- Ruang Artikel (x 6.5..14.5, z -1..5) ----------
    addFloorCeil(10.5, 2);
    mkWall(8, 10.5, 2.2, 5, Math.PI);
    mkWall(6, 14.5, 2.2, 2, -Math.PI / 2);
    mkWall(8, 10.5, 2.2, -1, 0);
    addBox(8, 1.02, 0.04, wood, 10.5, 0.59, 4.96);
    addBox(0.04, 1.02, 6, wood, 14.46, 0.59, 2);
    addBox(8, 1.02, 0.04, wood, 10.5, 0.59, -0.96);
    addBox(0.04, 1.02, 4.75, wood, 6.54, 0.59, 1.375);
    addPendant(10.5, 2);
    const artRugMat = std({ roughness: 1 });
    artRugMat.map = track(makeRugTexture(THREE, '#34465C', '#1E2A3A', '#B49A68', 99));
    const artRug = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, 3.4)), artRugMat);
    artRug.rotation.x = -Math.PI / 2;
    artRug.position.set(10.5, 0.012, 2);
    room.add(artRug);

    // Meja baca panjang + kursi.
    const aTable = new THREE.Group();
    aTable.position.set(10.5, 0, 2);
    room.add(aTable);
    const aTop = addBox(3.6, 0.09, 1.4, wood, 0, 0.76, 0, aTable);
    [-0.6, 0.6].forEach((dz) => addBox(3.32, 0.1, 0.035, woodDark, 0, 0.665, dz, aTable));
    markInteractive(aTop, 'Ruang Artikel — pilih artikel', null, true);
    aTop.userData.action = 'articles';
    [[-1.7, -0.6], [1.7, -0.6], [-1.7, 0.6], [1.7, 0.6]].forEach(([lx, lz]) => addBox(0.09, 0.74, 0.09, woodDark, lx, 0.37, lz, aTable));
    const makeChair = (x, z, rotY) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        room.add(g);
        // Anti z-fighting: konstruksi lama punya tiga pasangan muka
        // berhimpit — sisi panel kaki & rangka sandaran semuka
        // persis dengan sisi dudukan (x +-0.26), bantal duduk
        // tenggelam 2,5 mm ke dudukan, dan bantal sandaran masuk
        // 17,5 mm ke rangka kayu. Kini kaki masuk 15 mm dari sisi
        // dudukan, rangka sandaran 10 mm lebih sempit, bantal duduk
        // melayang 5 mm di atas dudukan, dan bantal sandaran
        // berjarak 5 mm di depan rangka — tidak ada muka koplanar
        // maupun bantal yang beririsan dengan kayu.
        // Dudukan 47 cm, empat kaki, sandaran berpalang, bantalan kain.
        [-0.22, 0.22].forEach((x) => {
            addBox(0.045, 0.4, 0.045, woodDark, x, 0.2, 0.2, g);
            addBox(0.045, 0.98, 0.045, woodDark, x, 0.49, -0.22, g);
            addBox(0.025, 0.035, 0.38, woodDark, x, 0.16, -0.01, g);
        });
        addBox(0.5, 0.05, 0.48, wood, 0, 0.41, 0, g);
        addBox(0.43, 0.045, 0.4, fabricNavyMat, 0, 0.452, 0.02, g);
        addBox(0.41, 0.07, 0.035, wood, 0, 0.93, -0.22, g);
        addBox(0.34, 0.26, 0.04, fabricNavyMat, 0, 0.73, -0.215, g);
    };
    makeChair(9.4, 0.95, 0);
    makeChair(11.6, 0.95, 0);
    makeChair(9.4, 3.05, Math.PI);
    makeChair(11.6, 3.05, Math.PI);
    // Lampu meja + tumpukan kertas artikel di atas meja baca.
    const lampShadeMat = std({ color: 0x14532d, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
    [9.5, 11.5].forEach((lx) => {
        const lg = new THREE.Group();
        lg.position.set(lx, 0, 2);
        room.add(lg);
        const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 14)), woodDark);
        base.position.y = 0.82;
        lg.add(base);
        const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8)), woodDark);
        stem.position.y = 0.97;
        lg.add(stem);
        const shade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.13, 0.14, 16, 1, true)), lampShadeMat);
        shade.position.y = 1.14;
        lg.add(shade);
        const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 12, 10)), bulbMat);
        bulb.position.y = 1.1;
        lg.add(bulb);
    });
    // RONDE 3: tumpukan kertas kedua DIGESER (11.15, 2.42) ->
    // (11.7, 2.38). Posisi lama berjarak hanya 0.28 m dari pajangan
    // artikel berdiri kedua (10.9, 2.3) padahal jumlah jari-jari
    // tapak keduanya 0.51 m -> bidang pajangan MEMOTONG masuk ke
    // tumpukan & bagian bawahnya tenggelam di kertas. Posisi baru:
    // jarak ke pajangan 0.80 m, ke lampu meja 0.43 m, ke tumpukan
    // lain 1.40 m — semua di atas jumlah jari-jari tapaknya, dan
    // seluruh lembar tetap di atas meja (tepi maks x 11.90 < 12.3,
    // z 2.63 < 2.7).
    [[9.9, 1.62, 0.2], [11.7, 2.38, -0.15], [10.55, 1.58, 0.35]].forEach(([sx, sz, ry]) => {
        for (let i = 0; i < 4; i++) {
            const p = addBox(0.34, 0.018, 0.46, pagesMat, sx, 0.815 + i * 0.019, sz);
            p.rotation.y = ry + i * 0.06;
        }
    });
    articleDisplay.slice(8, 10).forEach((a, i) => {
        const m = makeBook(a, i + 21, 0.44, 0.62, 0.04);
        // y 1.11 -> 1.115: alas pajangan kini rata TEPAT di permukaan
        // meja (0.805); dulu alasnya tenggelam 5 mm ke dalam meja.
        m.position.set(10.15 + i * 0.75, 1.115, 2.3);
        m.rotation.y = i === 0 ? 0.22 : -0.18;
        room.add(m);
    });

    // Papan pajang artikel pilihan di dinding timur.
    const boardGroup = new THREE.Group();
    boardGroup.position.set(14.42, 2.3, 2);
    boardGroup.rotation.y = -Math.PI / 2;
    room.add(boardGroup);
    const boardBack = new THREE.Mesh(track(new THREE.BoxGeometry(5.0, 2.35, 0.06)), woodDark);
    boardGroup.add(boardBack);
    markInteractive(boardBack, 'Ruang Artikel — pilih artikel', null, true);
    boardBack.userData.action = 'articles';
    [-1.21, 1.21].forEach((y) => addBox(5.14, 0.08, 0.11, wood, 0, y, 0.02, boardGroup));
    [-2.54, 2.54].forEach((x) => addBox(0.08, 2.5, 0.11, wood, x, 0, 0.02, boardGroup));
    articleDisplay.slice(0, 8).forEach((a, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        // RONDE 3: sampul diperkecil (0.8x1.14 -> 0.7x1.0) dan baris
        // direnggangkan (0.54/-0.56 -> 0.59/-0.59). Bingkai lama
        // berukuran 0.93x1.27 dengan jarak baris hanya 1.10 m ->
        // bingkai baris atas & bawah SALING MENEMBUS 0.17 m (dan
        // bidang sampulnya koplanar berhimpit -> ikut kedap-kedip).
        // Kini bingkai 0.83x1.13, jarak baris 1.18 m (celah 5 cm),
        // ujung bingkai +-1.155 tetap di dalam papan (+-1.175).
        const f = makeFramedCover(a, i + 5, 0.7, 1.0);
        f.position.set((col - 1.5) * 1.18, row === 0 ? 0.59 : -0.59, 0.05);
        boardGroup.add(f);
    });
    addBox(5.24, 0.1, 0.09, wood, 0, 1.24, 0.01, boardGroup);
    addBox(5.24, 0.1, 0.09, wood, 0, -1.24, 0.01, boardGroup);
    addBox(0.1, 2.58, 0.09, wood, -2.57, 0, 0.01, boardGroup);
    addBox(0.1, 2.58, 0.09, wood, 2.57, 0, 0.01, boardGroup);
    const articlePlaque = makePlaque('RUANG ARTIKEL', 'Jurnal open-access pilihan', 3.4, 0.62);
    articlePlaque.position.set(14.44, 3.95, 2);
    articlePlaque.rotation.y = -Math.PI / 2;
    room.add(articlePlaque);

    // Kabinet rendah berisi buku & berkas di dinding utara.
    const cab = new THREE.Group();
    cab.position.set(10.5, 0, -0.8);
    room.add(cab);
    const CW = 2.4, CH = 1.7;
    addBox(0.09, CH, 0.32, wood, -(CW / 2 - 0.045), CH / 2, 0, cab);
    addBox(0.09, CH, 0.32, wood, CW / 2 - 0.045, CH / 2, 0, cab);
    addBox(CW, 0.09, 0.32, wood, 0, CH - 0.045, 0, cab);
    addBox(CW, 0.12, 0.32, wood, 0, 0.06, 0, cab);
    addBox(CW, CH, 0.04, woodDark, 0, CH / 2, -0.14, cab);
    [0.14, 0.92].forEach((y) => addBox(CW - 0.18, 0.06, 0.28, wood, 0, y, 0, cab));
    let ci = 3;
    [0.17, 0.95].forEach((baseY) => {
        let x = -CW / 2 + 0.2;
        while (x < CW / 2 - 0.28) {
            const h = 0.5 + ((ci * 29) % 13) / 100;
            const t = 0.07 + ((ci * 11) % 4) / 100;
            const b = makeGenericBook(ci, t, h, 0.22);
            b.position.set(x + t / 2, baseY + 0.03 + h / 2, 0);
            cab.add(b);
            x += t + 0.025;
            ci += 1;
        }
    });
    addBox(CW + 0.18, 0.11, 0.42, woodDark, 0, CH + 0.04, 0, cab);
    addBox(CW + 0.12, 0.13, 0.4, woodDark, 0, 0.04, 0, cab);
    mkPlant(13.9, 4.35);

    // ================================================================
    // PENGHIDUP RUANGAN: kucing perpustakaan, NPC pustakawan &
    // pengunjung, jam dinding + cahaya mengikuti waktu nyata,
    // cuaca hujan sesekali. Semua low-poly dari primitif.
    // ================================================================
    const roundRectPath = (ctx, x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    };
    // Gelembung teks melayang di atas karakter (sprite canvas).
    // Teks DIBUNGKUS per kata (word-wrap) dan tinggi kotak menyesuaikan
    // jumlah baris, supaya kalimat sapaan sepanjang apa pun selalu
    // utuh di dalam kotak — versi lama menggambar satu baris tetap
    // sehingga teks panjang meluber & kepotong keluar gelembung.
    const makeBubble = () => {
        const CW = 640;
        const CH = 420;
        const [canvas, ctx] = makeCanvas(CW, CH);
        const tex = track(new THREE.CanvasTexture(canvas));
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        disposables.push(mat);
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(1.55, (1.55 * CH) / CW, 1);
        sprite.visible = false;
        sprite.renderOrder = 20;
        scene.add(sprite);
        let hideAt = 0;
        const show = (main, sub, ms = 1800, reveal = Infinity) => {
            let left = reveal;
            ctx.clearRect(0, 0, CW, CH);
            ctx.textAlign = 'center';
            ctx.font = '700 40px Inter, Arial, sans-serif';
            const mainLines = wrapLines(ctx, main, 500, 3);
            let subLines = [];
            if (sub) {
                ctx.font = '500 28px Inter, Arial, sans-serif';
                subLines = wrapLines(ctx, sub, 500, 2);
            }
            const boxW = 560;
            const boxH = 62 + mainLines.length * 50 + (subLines.length ? 6 + subLines.length * 36 : 0);
            const boxX = (CW - boxW) / 2;
            const boxY = Math.max(6, (CH - boxH - 40) / 2);
            ctx.fillStyle = 'rgba(255,252,245,0.97)';
            roundRectPath(ctx, boxX, boxY, boxW, boxH, 26);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(CW / 2 - 18, boxY + boxH - 2);
            ctx.lineTo(CW / 2 + 18, boxY + boxH - 2);
            ctx.lineTo(CW / 2, boxY + boxH + 34);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#2A1B10';
            ctx.font = '700 40px Inter, Arial, sans-serif';
            let cy = boxY + 58;
            mainLines.forEach((l) => { ctx.fillText(l.slice(0, left), CW / 2, cy); left = Math.max(0, left - l.length - 1); cy += 50; });
            if (subLines.length) {
                ctx.font = '500 28px Inter, Arial, sans-serif';
                ctx.fillStyle = '#8A6D4F';
                cy -= 4;
                subLines.forEach((l) => { ctx.fillText(l, CW / 2, cy); cy += 36; });
            }
            tex.needsUpdate = true;
            sprite.visible = true;
            hideAt = performance.now() + ms;
        };
        const tick = (now) => { if (sprite.visible && now > hideAt) sprite.visible = false; };
        return { sprite, show, tick };
    };

    // Karakter manusia low-poly sederhana (menghadap +z).
    const makePerson = ({ skin = 0xe8b48c, shirt = 0x2563eb, pants = 0x374151, hair = 0x2b2118, glasses = false, tie = false }) => {
        const g = new THREE.Group();
        const parts = [];
        const pm = (color, rough = 0.9) => std({ color, roughness: rough });
        const addPart = (mesh, parent = g) => { parent.add(mesh); parts.push(mesh); return mesh; };
        const cap = (r, len, mat) => new THREE.Mesh(track(new THREE.CapsuleGeometry(r, len, 4, 12)), mat);
        const pantsMat = pm(pants), shirtMat = pm(shirt, 0.85), skinMat = pm(skin, 0.7);
        const legs = [];
        [-0.095, 0.095].forEach((x) => {
            const leg = cap(0.074, 0.72, pantsMat);
            leg.geometry.translate(0, -0.36, 0);
            leg.position.set(x, 0.83, 0);
            addPart(leg);
            legs.push(leg);
            const shoe = cap(0.055, 0.13, pm(0x2a211c, 0.6));
            shoe.rotation.x = Math.PI / 2;
            shoe.position.set(0, -0.775, 0.045);
            addPart(shoe, leg);
        });
        const torso = cap(0.17, 0.3, shirtMat);
        torso.scale.z = 0.68;
        torso.position.y = 1.14;
        addPart(torso);
        const neck = cap(0.045, 0.06, skinMat);
        neck.position.y = 1.47;
        addPart(neck);
        if (tie) {
            const t = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.3, 0.02)), pm(0x6b2a31, 0.7));
            t.position.set(0, 1.19, 0.12);
            addPart(t);
        }
        const mkArm = (side) => {
            const pivot = new THREE.Group();
            pivot.position.set(0.215 * side, 1.36, 0);
            pivot.rotation.z = 0.06 * side;
            g.add(pivot);
            const a = cap(0.05, 0.5, shirtMat);
            a.position.y = -0.27;
            const hand = cap(0.033, 0.06, skinMat);
            hand.position.y = -0.62;
            pivot.add(a, hand);
            parts.push(a, hand);
            return pivot;
        };
        const armL = mkArm(-1);
        const armR = mkArm(1);
        const headG = new THREE.Group();
        headG.position.y = 1.45;
        headG.scale.setScalar(0.8);
        g.add(headG);
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 18, 14)), pm(skin, 0.65));
        head.position.y = 0.13;
        headG.add(head);
        parts.push(head);
        const hairM = new THREE.Mesh(track(new THREE.SphereGeometry(0.152, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), pm(hair, 0.95));
        hairM.position.y = 0.155;
        hairM.rotation.x = -0.25;
        headG.add(hairM);
        parts.push(hairM);
        if (glasses) {
            const gm = std({ color: 0x111827, roughness: 0.4, metalness: 0.3 });
            [-0.062, 0.062].forEach((x) => {
                const lens = new THREE.Mesh(track(new THREE.TorusGeometry(0.042, 0.008, 8, 20)), gm);
                lens.position.set(x, 0.14, 0.132);
                headG.add(lens);
                parts.push(lens);
            });
            const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.012, 0.012)), gm);
            bridge.position.set(0, 0.14, 0.14);
            headG.add(bridge);
            parts.push(bridge);
        }
        return { group: g, parts, hitParts: [torso, head], armL, armR, headG, legs };
    };

    // ---------- Meja resepsionis + NPC pustakawan (tengah aula) ----------
    const recep = new THREE.Group();
    recep.position.set(2.7, 0, -2.1);
    room.add(recep);
    addBox(1.55, 0.09, 0.035, wood, 0, 0.66, -0.3, recep);
    const recepParts = [
        addBox(1.7, 0.07, 0.75, wood, 0, 0.745, 0, recep),
        addBox(1.7, 0.68, 0.05, woodDark, 0, 0.37, 0.35, recep),
        addBox(0.05, 0.72, 0.7, woodDark, -0.82, 0.36, 0, recep),
        addBox(0.05, 0.72, 0.7, woodDark, 0.82, 0.36, 0, recep),
        addBox(0.34, 0.05, 0.24, std({ color: 0x7f1d1d, roughness: 0.8 }), -0.45, 0.8, 0.05, recep),
        addBox(0.3, 0.04, 0.22, std({ color: 0x1e3a8a, roughness: 0.8 }), -0.42, 0.845, 0.06, recep),
    ];
    const recepPlaque = makePlaque('PUSTAKAWAN', null, 1.05, 0.3, null, null, 'light');
    recepPlaque.position.set(0, 0.44, 0.385);
    recep.add(recepPlaque);
    recepParts.push(recepPlaque);
    [recepParts[0]].forEach((p) => {
        markInteractive(p, 'Pustakawan — minta rekomendasi buku', null, true);
        p.userData.action = 'librarian';
    });
    const librarian = makePerson({ shirt: 0x3d4a5c, pants: 0x2b2f36, hair: 0x171210, glasses: true, tie: true });
    librarian.group.position.set(2.7, 0, -2.58);
    room.add(librarian.group);
    librarian.hitParts.forEach((p) => {
        markInteractive(p, 'Pustakawan — minta rekomendasi buku', null, true);
        p.userData.action = 'librarian';
    });
    // Rompi pustakawan + lencana kuningan (detail karakter).
    const vest = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.5, 0.26)), fabricNavyMat);
    vest.geometry = track(new THREE.CapsuleGeometry(0.176, 0.24, 4, 12));
    vest.scale.z = 0.68;
    vest.position.y = 1.12;
    librarian.group.add(vest);
    const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 12)), brassMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.09, 1.28, 0.125);
    librarian.group.add(badge);

    // ---------- NPC pengunjung: pembaca duduk (Ruang Artikel) ----------
    const readerBubble = makeBubble();
    let seatedPage = null;
    const readerHead = new THREE.Group();
    let seatedFlip = { next: 2500 + Math.random() * 2500, t: -1, dir: 1 };
    {
        const g = new THREE.Group();
        g.position.set(9.4, 0, 1.0);
        room.add(g);
        const skinM = std({ color: 0xd9a066, roughness: 0.7 });
        const shirtM = std({ color: 0x8a6248, roughness: 0.9 });
        const pantsM = std({ color: 0x374151, roughness: 0.9 });
        const parts = [];
        const ap = (m) => { g.add(m); parts.push(m); return m; };
        const torso = ap(new THREE.Mesh(track(new THREE.CapsuleGeometry(0.16, 0.26, 4, 12)), shirtM));
        torso.scale.z = 0.7;
        torso.position.y = 0.84;
        torso.rotation.x = 0.1;
        const head = ap(new THREE.Mesh(track(new THREE.SphereGeometry(0.114, 18, 14)), skinM));
        head.position.set(0, 1.2, 0.03);
        const hairM2 = ap(new THREE.Mesh(track(new THREE.SphereGeometry(0.119, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), std({ color: 0x241a12, roughness: 0.95 })));
        hairM2.position.set(0, 1.225, 0.02);
        hairM2.rotation.x = -0.2;
        [-0.1, 0.1].forEach((x) => {
            const thigh = ap(new THREE.Mesh(track(new THREE.CapsuleGeometry(0.07, 0.34, 4, 10).rotateX(Math.PI / 2)), pantsM));
            thigh.position.set(x, 0.52, 0.18);
            const shin = ap(new THREE.Mesh(track(new THREE.CapsuleGeometry(0.056, 0.38, 4, 10)), pantsM));
            shin.position.set(x, 0.26, 0.38);
            const arm = ap(new THREE.Mesh(track(new THREE.CapsuleGeometry(0.047, 0.34, 4, 10)), shirtM));
            arm.position.set(x * 2.6, 0.84, 0.2);
            arm.rotation.x = -0.75;
        });
        // Buku terbuka di tangan; satu halamannya membalik berkala.
        const bookG = new THREE.Group();
        bookG.position.set(0, 0.88, 0.44);
        bookG.rotation.x = -0.5;
        g.add(bookG);
        const covM = std({ color: 0x14532d, roughness: 0.7 });
        [-1, 1].forEach((s) => {
            const cov = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.015, 0.27)), covM);
            cov.position.x = s * 0.093;
            cov.rotation.z = s * -0.16;
            bookG.add(cov);
            const pg = new THREE.Mesh(track(new THREE.BoxGeometry(0.175, 0.008, 0.255)), pagesMat);
            pg.position.set(s * 0.088, 0.012, 0);
            pg.rotation.z = s * -0.16;
            bookG.add(pg);
        });
        const pagePivot = new THREE.Group();
        bookG.add(pagePivot);
        const pageGeo = track(new THREE.BoxGeometry(0.175, 0.008, 0.255));
        pageGeo.translate(0.0875, 0, 0);
        seatedPage = new THREE.Mesh(pageGeo, pagesMat);
        seatedPage.position.y = 0.02;
        pagePivot.add(seatedPage);
        readerHead.position.set(0, 1.2, 0.03);
        g.add(readerHead);
        readerHead.attach(head);
        readerHead.attach(hairM2);
        parts.slice(0, 2).forEach((p) => {
            markInteractive(p, 'Pengunjung — sedang membaca', null, true);
            p.userData.action = 'visitor';
            p.userData.who = 'reader';
        });
    }

    // ---------- NPC pengunjung: berjalan antar rak (aula) ----------
    const walkerBubble = makeBubble();
    const walker = makePerson({ shirt: 0x5d6f62, pants: 0x4a3d32, hair: 0x3b2f2f });
    walker.group.position.set(-4.2, 0, -3.4);
    room.add(walker.group);
    walker.hitParts.forEach((p) => {
        markInteractive(p, 'Pengunjung perpustakaan', null, true);
        p.userData.action = 'visitor';
        p.userData.who = 'walker';
    });
    const backpack = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.44, 0.16)), fabricRedMat);
    backpack.position.set(0, 1.15, -0.2);
    walker.group.add(backpack);
    const WALKER_ROUTE = [
        { x: 4.2, z: -3.4 }, { x: 4.6, z: 1.2 }, { x: 0.5, z: 3.2 },
        { x: -4.6, z: 1.0 }, { x: -4.2, z: -3.4 },
    ];
    const walkerState = { wp: 1, pauseUntil: 0, phase: Math.random() * 6 };
    const greetVisitor = (who) => { if (hooks.onTalk) hooks.onTalk(who); };

    // ---------- Kucing perpustakaan ----------
    const CAT_BED = { x: -5.35, z: 2.75 };
    const CAT_ROUTE = [
        { x: -3.4, z: 1.4 }, { x: -0.6, z: -0.6 }, { x: 2.2, z: 0.9 },
        { x: 4.4, z: -3.1 }, { x: 0.2, z: -3.55 }, { x: -4.3, z: -3.3 },
        { x: -4.9, z: 0.6 },
    ];
    const catBubble = makeBubble();
    const cushion = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.37, 0.43, 0.09, 18)),
        std({ color: 0x6b2a31, map: weave, roughness: 1 })
    );
    cushion.position.set(CAT_BED.x, 0.045, CAT_BED.z);
    room.add(cushion);
    const cushionRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.4, 0.055, 10, 26)), fabricRedMat);
    cushionRim.rotation.x = Math.PI / 2;
    cushionRim.position.set(CAT_BED.x, 0.085, CAT_BED.z);
    room.add(cushionRim);
    // Alas bundar teal KONSENTRIS di bawah bantal (dulu alas persegi
    // miring mencuat asimetris dari bawah bantal — terbaca geser).
    const catMat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.57, 0.025, 26)), fabricTealMat);
    catMat.position.set(CAT_BED.x, 0.013, CAT_BED.z);
    room.add(catMat);
    const catMatRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.5, 0.016, 8, 30)), fabricRedMat);
    catMatRing.rotation.x = Math.PI / 2;
    catMatRing.position.set(CAT_BED.x, 0.027, CAT_BED.z);
    room.add(catMatRing);
    const catG = new THREE.Group();
    catG.position.set(CAT_BED.x, 0, CAT_BED.z);
    room.add(catG);
    const furMat = std({ color: 0xa8774a, roughness: 1 });
    const furDarkMat = std({ color: 0x6e4a2e, roughness: 1 });
    const creamMat = std({ color: 0xd9c8a8, roughness: 1 });
    const catBodyG = new THREE.Group();
    catG.add(catBodyG);
    const catBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 18, 14)), furMat);
    catBody.scale.set(0.86, 0.78, 1.42);
    [-0.11, -0.04, 0.03, 0.1].forEach((z) => {
        const k = Math.sqrt(1 - (z / 0.241) ** 2);
        const geo = track(new THREE.TorusGeometry(1, 0.07, 4, 18, Math.PI * 0.8));
        geo.rotateZ(Math.PI * 0.1);
        geo.scale(0.147 * k, 0.134 * k, 0.14);
        const stripe = new THREE.Mesh(geo, furDarkMat);
        stripe.position.z = z;
        catBodyG.add(stripe);
    });
    catBodyG.add(catBody);
    const catBelly = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 16, 12)), creamMat);
    catBelly.scale.set(0.76, 0.68, 1.22);
    catBelly.position.set(0, -0.04, 0.02);
    catBodyG.add(catBelly);
    const catHeadG = new THREE.Group();
    catHeadG.position.set(0, 0.09, 0.21);
    catHeadG.scale.setScalar(0.86);
    catBodyG.add(catHeadG);
    const catHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 18, 14)), furMat);
    catHeadG.add(catHead);
    const catEars = [];
    [-1, 1].forEach((s) => {
        const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.05, 0.11, 10)), furMat);
        ear.position.set(s * 0.066, 0.105, -0.01);
        ear.rotation.z = s * -0.15;
        catHeadG.add(ear);
        catEars.push(ear);
    });
    const catEyes = [];
    [-1, 1].forEach((s) => {
        const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 10, 8)), std({ color: 0x26221f, roughness: 0.4 }));
        eye.position.set(s * 0.047, 0.018, 0.102);
        catHeadG.add(eye);
        catEyes.push(eye);
    });
    const catNose = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.02, 0.016)), std({ color: 0xa86e6a, roughness: 0.6 }));
    catNose.position.set(0, -0.018, 0.112);
    catHeadG.add(catNose);
    const catTailSegs = [];
    let catTailParent = new THREE.Group();
    catTailParent.position.set(0, 0.06, -0.235);
    catBodyG.add(catTailParent);
    const catTailBase = catTailParent;
    for (let i = 0; i < 3; i++) {
        const segG = new THREE.Group();
        if (i > 0) segG.position.y = 0.125;
        catTailParent.add(segG);
        const segGeo = track(new THREE.CylinderGeometry(0.03 - i * 0.004, 0.032 - i * 0.004, 0.13, 8));
        segGeo.translate(0, 0.062, 0);
        const seg = new THREE.Mesh(segGeo, i === 2 ? furDarkMat : furMat);
        segG.add(seg);
        catTailSegs.push(segG);
        catTailParent = segG;
    }
    const catLegs = [];
    [[-0.095, 0.13], [0.095, 0.13], [-0.095, -0.13], [0.095, -0.13]].forEach(([lx, lz]) => {
        const legG = new THREE.Group();
        legG.position.set(lx, -0.05, lz);
        catBodyG.add(legG);
        const legGeo = track(new THREE.CylinderGeometry(0.03, 0.027, 0.15, 8));
        legGeo.translate(0, -0.07, 0);
        legG.add(new THREE.Mesh(legGeo, furMat));
        const paw = new THREE.Mesh(track(new THREE.SphereGeometry(0.037, 10, 8)), creamMat);
        paw.position.set(0, -0.145, 0.014);
        legG.add(paw);
        catLegs.push(legG);
    });
    [catBody, catBelly, catHead].forEach((o) => {
        markInteractive(o, 'Kucing Perpustakaan — klik untuk mengelus', null, true);
        o.userData.action = 'cat';
    });
    const cat = {
        state: 'sleep', // sleep | walk | toBed
        until: performance.now() + 13000 + Math.random() * 9000,
        wp: 0,
        pets: 0,
        phase: Math.random() * 6,
        petUntil: 0,
    };
    const setCatPose = (sleeping) => {
        catBodyG.position.y = sleeping ? 0.115 : 0.175;
        catHeadG.position.y = sleeping ? 0.015 : 0.09;
        catHeadG.position.z = sleeping ? 0.17 : 0.21;
        catHeadG.rotation.x = sleeping ? 0.55 : 0;
        catLegs.forEach((l) => { l.visible = !sleeping; });
        catTailBase.rotation.set(sleeping ? -Math.PI / 2 : -0.85, 0, 0);
        catTailBase.position.y = sleeping ? 0 : 0.06;
        catTailSegs.forEach((t) => t.rotation.set(0, 0, sleeping ? 1.05 : 0));
        catEyes.forEach((e) => { e.scale.y = sleeping ? 0.18 : 1; });
    };
    setCatPose(true);
    // Partikel hati saat kucing dielus.
    const HEART_N = 14;
    const heartPos = new Float32Array(HEART_N * 3);
    const heartRnd = [];
    for (let i = 0; i < HEART_N; i++) heartRnd.push({ a: Math.random() * Math.PI * 2, r: 0.05 + Math.random() * 0.16, s: 0.75 + Math.random() * 0.5 });
    const heartGeo = track(new THREE.BufferGeometry());
    heartGeo.setAttribute('position', new THREE.BufferAttribute(heartPos, 3));
    const [heartCanvas, heartCtx] = makeCanvas(64, 64);
    heartCtx.fillStyle = '#F43F5E';
    heartCtx.beginPath();
    heartCtx.moveTo(32, 56);
    heartCtx.bezierCurveTo(4, 34, 8, 8, 24, 8);
    heartCtx.bezierCurveTo(29, 8, 32, 12, 32, 17);
    heartCtx.bezierCurveTo(32, 12, 35, 8, 40, 8);
    heartCtx.bezierCurveTo(56, 8, 60, 34, 32, 56);
    heartCtx.fill();
    const heartTex = track(new THREE.CanvasTexture(heartCanvas));
    const heartMat = new THREE.PointsMaterial({ map: heartTex, size: 0.15, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff });
    disposables.push(heartMat);
    const hearts = new THREE.Points(heartGeo, heartMat);
    hearts.frustumCulled = false;
    hearts.visible = false;
    scene.add(hearts);
    let heartsT = -1;
    // Sprite "Zzz" melayang saat kucing tidur.
    const [zzzCanvas, zzzCtx] = makeCanvas(128, 128);
    zzzCtx.fillStyle = '#7C6AAE';
    zzzCtx.font = '800 62px Inter, Arial, sans-serif';
    zzzCtx.textAlign = 'center';
    zzzCtx.fillText('Z', 46, 82);
    zzzCtx.font = '800 38px Inter, Arial, sans-serif';
    zzzCtx.fillText('z', 84, 52);
    zzzCtx.font = '800 26px Inter, Arial, sans-serif';
    zzzCtx.fillText('z', 106, 30);
    const zzzTex = track(new THREE.CanvasTexture(zzzCanvas));
    const zzzMat = new THREE.SpriteMaterial({ map: zzzTex, transparent: true, opacity: 0, depthWrite: false });
    disposables.push(zzzMat);
    const zzz = new THREE.Sprite(zzzMat);
    zzz.scale.set(0.42, 0.42, 1);
    zzz.visible = false;
    scene.add(zzz);
    const PET_PHRASES = ['Purr…', 'Meong!', 'Purr… purr…', 'Miauw~'];
    const petCat = (force = false) => {
        const d = Math.hypot(camera.position.x - catG.position.x, camera.position.z - catG.position.z);
        if (!force && d > 3.5) {
            catBubble.show('Meong?', 'Mendekat dulu untuk mengelus', 1500);
            return false;
        }
        cat.pets += 1;
        // Gelembung kucing hanya menampilkan teks suaranya ("Meong!"/
        // "Purr…") — hitungan elusan TIDAK lagi ditulis di gelembung
        // (permintaan user; angka internal tetap dihitung untuk API).
        catBubble.show(PET_PHRASES[Math.floor(Math.random() * PET_PHRASES.length)], null, 1700);
        heartsT = 0;
        hearts.visible = true;
        cat.petUntil = performance.now() + 1500;
        if (hooks.onCatPet) hooks.onCatPet(cat.pets);
        return true;
    };

    // ---------- Jam dinding (waktu lokal pengunjung) ----------
    let clockHands = null;
    {
        const clockG = new THREE.Group();
        // DIPINDAH dari (3.9, 3.42): di sana separuh bawah jam
        // (pusat 3.42, radius rim 0.46 → bawah 2.96) tenggelam di
        // balik Rak Buku (rentang x rak -4.8..4.8, tinggi 3.30,
        // panel belakang z -4.90) — muka jam tertutup rak dari
        // sudut pandang pemain. Kini di segmen dinding utara yang
        // BEBAS di timur rak: x 5.19..6.11 (jarak 0.39 dari tepi
        // rak 4.8; 0.29 dari tiang sudut 6.4), y 3.04..3.96
        // (jarak 0.44 ke plafon 4.4) — seluruh muka jam terlihat
        // utuh dari mana pun pemain berdiri. Logika jarum tidak
        // berubah.
        clockG.position.set(5.65, 3.5, -4.92);
        room.add(clockG);
        const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.46, 0.07, 28)), woodDark);
        rim.rotation.x = Math.PI / 2;
        clockG.add(rim);
        const face = new THREE.Mesh(track(new THREE.CircleGeometry(0.41, 28)), std({ color: 0xfdfaf2, roughness: 0.6 }));
        face.position.z = 0.038;
        clockG.add(face);
        for (let i = 0; i < 12; i++) {
            const tickM = new THREE.Mesh(
                track(new THREE.BoxGeometry(i % 3 === 0 ? 0.035 : 0.02, i % 3 === 0 ? 0.09 : 0.055, 0.012)),
                std({ color: 0x2a1b10, roughness: 0.7 })
            );
            const a = (i / 12) * Math.PI * 2;
            tickM.position.set(Math.sin(a) * 0.345, Math.cos(a) * 0.345, 0.045);
            tickM.rotation.z = -a;
            clockG.add(tickM);
        }
        const mkHand = (w, len, color, z) => {
            const geo = track(new THREE.BoxGeometry(w, len, 0.01));
            geo.translate(0, len / 2 - 0.03, 0);
            const m = new THREE.Mesh(geo, std({ color, roughness: 0.5 }));
            m.position.z = z;
            clockG.add(m);
            return m;
        };
        clockHands = {
            hour: mkHand(0.045, 0.21, 0x2a1b10, 0.05),
            minute: mkHand(0.032, 0.31, 0x2a1b10, 0.062),
            second: mkHand(0.012, 0.34, 0xdc2626, 0.074),
        };
        const pin = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 10, 8)), std({ color: 0xdc2626, roughness: 0.5 }));
        pin.position.z = 0.08;
        clockG.add(pin);
    }

    // ---------- Sistem waktu nyata & cuaca ----------
    let forcedHour = (debug.jam != null && !Number.isNaN(parseFloat(debug.jam))) ? parseFloat(debug.jam) : null;
    let currentHour = 12;
    // Tabel fase cahaya. Nilai malam/sore LUAR ruangan dinaikkan
    // dari versi lama (hemi malam 0.32→0.46, tint langit malam
    // 0x232f47→0x3d5a86, exposure 0.94→0.99) supaya halaman, pohon,
    // dan bangunan tetap terbaca sebagai siluet biru malam — bukan
    // hitam pekat. Interior nyaris tak berubah karakternya karena
    // di malam hari ia didominasi lampu gantung (lamp 21).
    // Kolom baru: star = opacity bintang; skyBg = warna latar scene
    // (di balik kubah) yang mengikuti fase.
    const ENV_KEYS = [
        { h: 0, sun: 0.12, sunC: new THREE.Color(0x93b8e8), hemi: 0.46, amb: 0.14, lamp: 21, win: 0.8, bulb: 3.4, exp: 1.08, sky: new THREE.Color(0x3d5a86), winT: new THREE.Color(0x8fa3c7), head: 1.9, yard: 16, star: 0.9, skyBg: new THREE.Color(0x1d2a44) },
        { h: 5, sun: 0.12, sunC: new THREE.Color(0x93b8e8), hemi: 0.46, amb: 0.14, lamp: 21, win: 0.8, bulb: 3.4, exp: 1.08, sky: new THREE.Color(0x3d5a86), winT: new THREE.Color(0x8fa3c7), head: 1.9, yard: 16, star: 0.9, skyBg: new THREE.Color(0x1d2a44) },
        { h: 6.5, sun: 0.9, sunC: new THREE.Color(0xffd9a8), hemi: 0.75, amb: 0.18, lamp: 16, win: 3, bulb: 2.4, exp: 1.1, sky: new THREE.Color(0x9fb8cc), winT: new THREE.Color(0xd9c9a8), head: 1.0, yard: 6, star: 0.25, skyBg: new THREE.Color(0x8fb0d4) },
        { h: 8, sun: 2.2, sunC: new THREE.Color(0xffe7bc), hemi: 1.2, amb: 0.26, lamp: 13, win: 6, bulb: 1.7, exp: 1.14, sky: new THREE.Color(0xd8e8f4), winT: new THREE.Color(0xffefc4), head: 0.5, yard: 0, star: 0, skyBg: new THREE.Color(0xbcd9ee) },
        { h: 12, sun: 2.6, sunC: new THREE.Color(0xfff2d8), hemi: 1.35, amb: 0.3, lamp: 16, win: 7, bulb: 2.2, exp: 1.16, sky: new THREE.Color(0xffffff), winT: new THREE.Color(0xffffff), head: 0.55, yard: 0, star: 0, skyBg: new THREE.Color(0xa8cdea) },
        { h: 16, sun: 2.3, sunC: new THREE.Color(0xffd9a0), hemi: 1.2, amb: 0.26, lamp: 15, win: 7, bulb: 2.4, exp: 1.15, sky: new THREE.Color(0xffe3b8), winT: new THREE.Color(0xffdf9e), head: 0.55, yard: 0, star: 0, skyBg: new THREE.Color(0xf2cf9e) },
        { h: 17.75, sun: 1.7, sunC: new THREE.Color(0xffa64f), hemi: 0.9, amb: 0.2, lamp: 18, win: 7, bulb: 3.0, exp: 1.14, sky: new THREE.Color(0xf0af6e), winT: new THREE.Color(0xffbe62), head: 1.0, yard: 4, star: 0.35, skyBg: new THREE.Color(0xdd9a5e) },
        { h: 19, sun: 0.15, sunC: new THREE.Color(0x93b8e8), hemi: 0.48, amb: 0.14, lamp: 21, win: 1, bulb: 3.4, exp: 1.08, sky: new THREE.Color(0x46648f), winT: new THREE.Color(0x93a7c9), head: 1.8, yard: 15, star: 0.9, skyBg: new THREE.Color(0x27354f) },
        { h: 24, sun: 0.12, sunC: new THREE.Color(0x93b8e8), hemi: 0.46, amb: 0.14, lamp: 21, win: 0.8, bulb: 3.4, exp: 1.08, sky: new THREE.Color(0x3d5a86), winT: new THREE.Color(0x8fa3c7), head: 1.9, yard: 16, star: 0.9, skyBg: new THREE.Color(0x1d2a44) },
    ];
    const GRASS_DRY = new THREE.Color(0xffffff);
    const skyBgTmp = new THREE.Color(0x1d2a44);
    const GRASS_WET = new THREE.Color(0x7e9077);
    const PATH_WET = new THREE.Color(0x9a917e);
    const lerpN = (a, b, f) => a + (b - a) * f;
    function updateEnvironment(dt, now) {
        let hourF;
        if (forcedHour != null) {
            hourF = forcedHour;
        } else {
            // Waktu Indonesia tetap (Asia/Jakarta, UTC+7 tanpa DST):
            // pengunjung zona mana pun melihat jam & fase cahaya yang
            // sama. Dihitung dari epoch agar kebal zona perangkat.
            const wib = new Date(Date.now() + 7 * 3600 * 1000);
            hourF = wib.getUTCHours() + wib.getUTCMinutes() / 60 + wib.getUTCSeconds() / 3600;
        }
        currentHour = hourF;
        let k1 = ENV_KEYS[0];
        let k2 = ENV_KEYS[ENV_KEYS.length - 1];
        for (let i = 0; i < ENV_KEYS.length - 1; i++) {
            if (hourF >= ENV_KEYS[i].h && hourF <= ENV_KEYS[i + 1].h) {
                k1 = ENV_KEYS[i];
                k2 = ENV_KEYS[i + 1];
                break;
            }
        }
        const span = Math.max(0.0001, k2.h - k1.h);
        const f = Math.max(0, Math.min(1, (hourF - k1.h) / span));
        sun.intensity = lerpN(k1.sun, k2.sun, f) * (1 - cloudCover * 0.5);
        sun.color.lerpColors(k1.sunC, k2.sunC, f);
        hemi.intensity = lerpN(k1.hemi, k2.hemi, f) * (1 - cloudCover * 0.22);
        amb.intensity = lerpN(k1.amb, k2.amb, f);
        const lamp = lerpN(k1.lamp, k2.lamp, f);
        lampLights.forEach(({ light, base }) => { light.intensity = lamp * base / 16; });
        winLight.intensity = lerpN(k1.win, k2.win, f);
        bulbMat.emissiveIntensity = lerpN(k1.bulb, k2.bulb, f);
        renderer.toneMappingExposure = lerpN(k1.exp, k2.exp, f);
        skyMat.color.lerpColors(k1.sky, k2.sky, f);
        if (cloudCover > 0.05) skyMat.color.lerp(new THREE.Color(0x9aa7b4), cloudCover * 0.45);
        // Latar scene (di balik kubah langit) ikut fase — jaga-jaga
        // sudut pandang yang lolos dari kubah pun tidak hitam pekat.
        scene.background.copy(skyBgTmp.lerpColors(k1.skyBg, k2.skyBg, f));
        scene.fog.color.copy(scene.background);
        starMat.opacity = lerpN(k1.star, k2.star, f);
        stars.visible = starMat.opacity > 0.02;
        // (Tint panel jendela palsu lama sudah tidak ada: jendela
        // kini kaca asli yang meneruskan cahaya fase apa adanya.)
        lampHeadMat.emissiveIntensity = lerpN(k1.head, k2.head, f);
        yardLight.intensity = lerpN(k1.yard, k2.yard, f);
        if (clockHands) {
            const hh = hourF % 12;
            const mm = (hourF * 60) % 60;
            const sd = new Date(Date.now() + 7 * 3600 * 1000);
            const ss = sd.getUTCSeconds() + sd.getUTCMilliseconds() / 1000;
            clockHands.hour.rotation.z = -(hh / 12) * Math.PI * 2;
            clockHands.minute.rotation.z = -(mm / 60) * Math.PI * 2;
            clockHands.second.rotation.z = -(ss / 60) * Math.PI * 2;
        }
        // Cuaca: undian ulang berkala (kecuali dikunci untuk uji).
        if (!weatherLocked && !weatherReal && now > nextWeatherRoll) {
            nextWeatherRoll = now + 150000;
            if (Math.random() < 0.35) setRaining(!raining);
        }
        const targetOp = raining ? 0.55 : 0;
        rainMat.opacity += (targetOp - rainMat.opacity) * Math.min(1, dt * 2.5);
        rain.visible = rainMat.opacity > 0.02;
        if (rain.visible) {
            const pos = rainGeo.attributes.position.array;
            for (let i = 0; i < RAIN_N; i++) {
                pos[i * 3 + 1] -= rainVel[i] * dt;
                pos[i * 3] += dt * 0.7;
                if (pos[i * 3 + 1] < 0) {
                    pos[i * 3] = -11.5 + Math.random() * 23;
                    pos[i * 3 + 1] = 10.5 + Math.random() * 1.5;
                    pos[i * 3 + 2] = 5.2 + Math.random() * 19;
                }
                if (pos[i * 3] > 12) pos[i * 3] = -11.5;
            }
            rainGeo.attributes.position.needsUpdate = true;
        }
        wetFactor += ((raining ? 1 : 0) - wetFactor) * Math.min(1, dt * 0.4);
        grassMat.color.lerpColors(GRASS_DRY, GRASS_WET, wetFactor);
        pathMat.color.lerpColors(GRASS_DRY, PATH_WET, wetFactor);
    }

    // ---------- Bola basket: ambil, lempar, fisika ----------
    const wrapAngle = (a) => {
        let r = a;
        while (r > Math.PI) r -= Math.PI * 2;
        while (r < -Math.PI) r += Math.PI * 2;
        return r;
    };
    const resetBall = () => {
        ballState.mode = 'idle';
        ballState.vel.set(0, 0, 0);
        ballState.scored = false;
        ballState.resetAt = 0;
        ball.position.set(BALL_HOME.x, BALL_R, BALL_HOME.z);
    };
    const tryPickupBall = () => {
        if (ballState.mode === 'held' || ballState.mode === 'flying') return false;
        const d = Math.hypot(camera.position.x - ball.position.x, camera.position.z - ball.position.z);
        if (d > 3.6) return false;
        ballState.mode = 'held';
        ballState.resetAt = 0;
        return true;
    };
    const shootBall = () => {
        if (ballState.mode !== 'held' || exiting) return false;
        const bp = ball.position;
        const dx = HOOP.x - bp.x;
        const dz = HOOP.z - bp.z;
        const d = Math.max(0.6, Math.hypot(dx, dz));
        // ARAH DASAR TEMBAKAN = ARAH HADAP PEMAIN, memakai konvensi
        // yang sama persis dengan gerak WASD & arah pandang kamera
        // (forward = (-sin yaw, -cos yaw)). Rumus lama mencampur
        // 65% arah ring + 35% arah hadap, sehingga saat pemain tidak
        // menghadap ring bola justru meluncur ke arah ring — terasa
        // seperti terlempar ke belakang/samping dari hadap pemain.
        // Kini bantuan aim ke ring DIBATASI kecil (maks ±0.18 rad):
        // cukup meluruskan tembakan yang memang sudah menghadap ring,
        // tidak pernah membalik arah dasar dari hadap pemain. Pemain
        // yang membelakangi ring menembak membelakangi ring (meleset
        // wajar), bukan ditarik berbalik ke arah ring.
        const rimYaw = Math.atan2(-dx, -dz);
        const delta = wrapAngle(rimYaw - yaw);
        const assist = Math.max(-0.18, Math.min(0.18, delta));
        const launchYaw = yaw + assist + (Math.random() - 0.5) * 0.02;
        const T = Math.max(0.8, Math.min(1.3, 0.55 + d * 0.085));
        const vh = d / T;
        ballState.vel.set(
            -Math.sin(launchYaw) * vh,
            (HOOP.y - bp.y + 0.5 * 9.8 * T * T) / T,
            -Math.cos(launchYaw) * vh
        );
        ballState.mode = 'flying';
        ballState.scored = false;
        ballState.resetAt = 0;
        return true;
    };
    const ballOutOfYard = (p) => p.z > 5.4 && (p.x < -10.3 || p.x > 10.3 || p.z > 19.4);
    function updateBall(dt, now) {
        const st = ballState;
        if (st.mode === 'held') {
            const fx = -Math.sin(yaw);
            const fz = -Math.cos(yaw);
            ball.position.set(
                camera.position.x + fx * 0.52,
                1.04 + Math.sin(now * 0.0023) * 0.028,
                camera.position.z + fz * 0.52
            );
            ball.rotation.y += dt * 0.8;
            return;
        }
        if (st.mode === 'idle' || st.mode === 'rest') {
            const d = Math.hypot(camera.position.x - ball.position.x, camera.position.z - ball.position.z);
            if (d < 0.8) { st.mode = 'held'; st.resetAt = 0; return; }
            if (st.resetAt && now > st.resetAt) resetBall();
            return;
        }
        // mode 'flying': integrasi gravitasi + tabrakan sederhana.
        const steps = 2;
        const h = dt / steps;
        for (let s = 0; s < steps; s++) {
            const prevX = ball.position.x;
            const prevY = ball.position.y;
            st.vel.y -= 9.8 * h;
            ball.position.addScaledVector(st.vel, h);
            const p = ball.position;
            ball.rotation.x += st.vel.z * h * 2.2;
            ball.rotation.z -= st.vel.x * h * 2.2;
            // GOL: bola turun melewati bidang ring dekat pusat ring.
            if (!st.scored && st.vel.y < 0 && prevY > HOOP.y + 0.03 && p.y <= HOOP.y + 0.03) {
                const dh = Math.hypot(p.x - HOOP.x, p.z - HOOP.z);
                if (dh < 0.15) {
                    st.scored = true;
                    st.score += 1;
                    st.streak += 1;
                    st.best = Math.max(st.best, st.streak);
                    st.vel.x *= 0.2;
                    st.vel.z *= 0.2;
                    st.resetAt = now + 2800;
                    if (hooks.onGoal) hooks.onGoal({ score: st.score, streak: st.streak, best: st.best });
                }
            }
            // Jaring memperlambat bola yang baru mencetak gol.
            if (st.scored && p.y < HOOP.y && p.y > HOOP.y - 0.5) {
                const dh = Math.hypot(p.x - HOOP.x, p.z - HOOP.z);
                if (dh < 0.22) {
                    st.vel.x *= Math.max(0, 1 - 7 * h);
                    st.vel.z *= Math.max(0, 1 - 7 * h);
                    if (st.vel.y < -2.4) st.vel.y = -2.4;
                }
            }
            // Tabrakan tepi ring (aproksimasi titik terdekat lingkaran).
            if (!st.scored) {
                const dxr = p.x - HOOP.x;
                const dzr = p.z - HOOP.z;
                const dh = Math.hypot(dxr, dzr);
                if (dh > 0.02) {
                    const rx = HOOP.x + (dxr / dh) * HOOP.r;
                    const rz = HOOP.z + (dzr / dh) * HOOP.r;
                    const nx0 = p.x - rx;
                    const ny0 = p.y - HOOP.y;
                    const nz0 = p.z - rz;
                    const dd = Math.hypot(nx0, ny0, nz0);
                    const minD = BALL_R + 0.016;
                    if (dd < minD && dd > 0.0001) {
                        const nx = nx0 / dd;
                        const ny = ny0 / dd;
                        const nz = nz0 / dd;
                        p.x = rx + nx * minD;
                        p.y = HOOP.y + ny * minD;
                        p.z = rz + nz * minD;
                        const vn = st.vel.x * nx + st.vel.y * ny + st.vel.z * nz;
                        if (vn < -0.6 && hooks.onSfx) hooks.onSfx('rim');
                        if (vn < 0) {
                            st.vel.x -= 1.45 * vn * nx;
                            st.vel.y -= 1.45 * vn * ny;
                            st.vel.z -= 1.45 * vn * nz;
                        }
                    }
                }
            }
            // Papan pantul.
            if (
                prevX >= BOARD.maxX + BALL_R - 0.02 && st.vel.x < 0
                && p.x - BALL_R < BOARD.maxX && p.x > BOARD.minX
                && p.y > BOARD.minY - BALL_R && p.y < BOARD.maxY + BALL_R
                && p.z > BOARD.minZ && p.z < BOARD.maxZ
            ) {
                p.x = BOARD.maxX + BALL_R;
                st.vel.x = -st.vel.x * 0.5;
                if (hooks.onSfx) hooks.onSfx('board');
                st.vel.y *= 0.85;
                st.vel.z *= 0.85;
            }
            // Pagar halaman (bola di bawah tinggi pagar memantul).
            if (p.y < 1.05) {
                if (p.x < -10 + BALL_R && st.vel.x < 0 && p.z > 4.9 && p.z < 19.2) { p.x = -10 + BALL_R; st.vel.x = -st.vel.x * 0.4; }
                if (p.x > 10 - BALL_R && st.vel.x > 0 && p.z > 4.9 && p.z < 19.2) { p.x = 10 - BALL_R; st.vel.x = -st.vel.x * 0.4; }
                if (p.z > 19 - BALL_R && st.vel.z > 0 && Math.abs(p.x) < 10.2) { p.z = 19 - BALL_R; st.vel.z = -st.vel.z * 0.4; }
                if (p.z < 5.05 + BALL_R && st.vel.z < 0 && Math.abs(p.x) > 0.75) { p.z = 5.05 + BALL_R; st.vel.z = -st.vel.z * 0.4; }
            }
            // Tanah: pantul teredam, lalu menggelinding & berhenti.
            if (p.y < BALL_R) {
                p.y = BALL_R;
                if (Math.abs(st.vel.y) > 1.0) {
                    if (hooks.onSfx) hooks.onSfx('bounce', Math.min(1, Math.abs(st.vel.y) / 6));
                    st.vel.y = -st.vel.y * 0.55;
                    st.vel.x *= 0.8;
                    st.vel.z *= 0.8;
                } else {
                    st.vel.y = 0;
                    st.vel.x *= Math.max(0, 1 - 2.4 * h);
                    st.vel.z *= Math.max(0, 1 - 2.4 * h);
                    if (Math.hypot(st.vel.x, st.vel.z) < 0.1) {
                        st.mode = 'rest';
                        if (!st.scored) st.streak = 0;
                        if (!st.resetAt && (st.scored || ballOutOfYard(p))) st.resetAt = now + 1400;
                    }
                }
            }
        }
    }

    // ---------- Pintu halaman & gerbang: buka-tutup halus ----------
    let doorOpenTarget = 0;
    let doorOpenCur = 0;
    let doorManualUntil = 0;
    let gateOpenTarget = 0;
    let gateOpenCur = 0;
    function updateDoorGate(dt, now) {
        if (!exiting && now > doorManualUntil) {
            const dd = Math.hypot(camera.position.x, camera.position.z - 4.90);
            // RONDE 3: ambang tutup DILEBARKAN (2.5 -> 3.6 m). Versi
            // lama membuat pintu mulai menutup begitu pemain mundur
            // sedikit untuk MELIHAT pintu (jarak pandang normal
            // 2.5-3 m) — daun tertangkap kamera di tengah ayunan
            // +-120°, tampak "mengambang diagonal, tidak rata".
            // Kini pintu tetap terbuka penuh selama pemain masih di
            // sekitar pintu untuk melihat/melewatinya, dan baru
            // menutup setelah pemain benar-benar menjauh.
            if (dd < 2.2) doorOpenTarget = 1;
            else if (dd > 3.6) doorOpenTarget = 0;
        }
        doorOpenCur += (doorOpenTarget - doorOpenCur) * Math.min(1, dt * 5);
        // Snap ke target: pendekatan asimtotik tidak pernah mencapai
        // tepat 1, jadi tanpa ini sudut istirahat selalu kurang dari
        // pi penuh. Dengan snap, keadaan istirahat terbuka = TEPAT
        // pi (180°) dan tertutup = tepat 0.
        if (Math.abs(doorOpenTarget - doorOpenCur) < 0.002) doorOpenCur = doorOpenTarget;
        // Buka PENUH 180° (dulu hanya 1.95 rad ≈ 112° sehingga daun
        // menggantung diagonal menutupi sebagian lubang — "sisa"
        // yang dilihat user). Pada 180° daun terlipat rata ke barat
        // menempel dinding selatan di samping lubang (bidang z 4.90,
        // di depan muka wainscot z 4.94 — bersih, tanpa sisa panel
        // di ambang) dan lubang pintu bebas 100%.
        if (doorPivot) doorPivot.rotation.y = doorOpenCur * Math.PI;
        gateOpenCur += (gateOpenTarget - gateOpenCur) * Math.min(1, dt * 3.2);
        if (gateL) gateL.rotation.y = gateOpenCur * 1.85;
        if (gateR) gateR.rotation.y = -gateOpenCur * 1.85;
        // Pintu archway antar-ruangan: buka otomatis saat pemain dekat,
        // tutup setelah menjauh — TAPI tidak pernah menutup selama
        // pemain masih berada di ambang/strip pintunya (anti-terjepit,
        // menimpa target manual sekalipun).
        ['west', 'east'].forEach((key) => {
            const d = archDoors[key];
            const inGap = key === 'west'
                ? (camera.position.x > -7.35 && camera.position.x < -5.65 && camera.position.z > -4.85 && camera.position.z < -3.75)
                : (camera.position.x > 5.65 && camera.position.x < 7.35 && camera.position.z > 3.85 && camera.position.z < 4.85);
            if (inGap) {
                d.target = 1;
            } else if (!exiting && now > d.manualUntil) {
                const dist = Math.hypot(camera.position.x - d.cx, camera.position.z - d.cz);
                // Ambang tutup dilebarkan juga (2.4 -> 3.2): alasan
                // sama seperti pintu HALAMAN — daun tidak mulai
                // menutup saat pemain mundur untuk melihatnya.
                if (dist < 1.9) d.target = 1;
                else if (dist > 3.2) d.target = 0;
            }
            d.open += (d.target - d.open) * Math.min(1, dt * 5);
            if (Math.abs(d.target - d.open) < 0.002) d.open = d.target;
            // Sudut buka penuh kini TEPAT pi/2 (dulu 1.55 rad = 88.8°:
            // daun istirahat miring 1.2° dari dinding dan ujungnya
            // menembus wainscot ruang samping 7 mm). Pada pi/2 daun
            // sejajar persis dinding ujung ruang samping.
            d.pivot.rotation.y = d.sign * d.open * (Math.PI / 2);
        });
    }

    // ---------- Pembaruan makhluk hidup per frame ----------
    const moveToward = (obj, target, speed, dt) => {
        const dx = target.x - obj.position.x;
        const dz = target.z - obj.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.001) return 0;
        const step = Math.min(dist, speed * dt);
        obj.position.x += (dx / dist) * step;
        obj.position.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        let dy = targetYaw - obj.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        obj.rotation.y += dy * Math.min(1, dt * 7);
        return dist - step;
    };
    const librarianBubble = makeBubble();
    let talk = null; // { who, text, t0, shown, start }
    const bubbles = { librarian: librarianBubble, walker: walkerBubble, reader: readerBubble };
    const npcPos = (who) => (who === 'walker' ? walker.group.position
        : who === 'librarian' ? librarian.group.position : { x: 9.4, z: 1.0 });
    const distTo = (p) => Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
    const lookDir = new THREE.Vector3();
    const lookedNpc = () => {
        camera.getWorldDirection(lookDir);
        return ['librarian', 'walker', 'reader'].find((who) => {
            const p = npcPos(who);
            const d = distTo(p);
            const sameRoom = (Math.abs(camera.position.x) < 6.5) === (Math.abs(p.x) < 6.5) && camera.position.z < 5;
            return sameRoom && d < 3.2
                && (lookDir.x * (p.x - camera.position.x) + lookDir.z * (p.z - camera.position.z))
                    / (d * Math.hypot(lookDir.x, lookDir.z) || 1) > 0.9;
        }) || null;
    };
    const npcEnd = () => {
        if (!talk) return;
        bubbles[talk.who].sprite.visible = false;
        librarian.group.rotation.y = 0;
        readerHead.rotation.y = 0;
        walker.armR.rotation.z = walkerArmZ;
        talk = null;
    };
    const npcSay = (who, text, point) => {
        if (talk && talk.who !== who) npcEnd();
        talk = { who, text, point, t0: performance.now(), shown: -1, start: talk ? talk.start : performance.now() };
    };
    const walkerArmZ = walker.armR.rotation.z;
    const doorState = {};
    const doorPos = new THREE.Vector3();
    const updateExtras = (now) => {
        if (talk) {
            const n = Math.floor((now - talk.t0) / 28);
            const shown = Math.min(n, talk.text.length);
            // Di HP teks tampil di panel: gelembung 3D terpotong di layar sempit.
            if (shown !== talk.shown && !coarsePointer) {
                talk.shown = shown;
                bubbles[talk.who].show(talk.text, null, 600000, shown);
            }
            const greet = now - talk.start < 1100;
            const p = npcPos(talk.who);
            const face = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
            if (talk.who === 'librarian') {
                librarian.group.rotation.y = face;
                librarian.armR.rotation.x = 0;
                librarian.headG.rotation.x = greet ? Math.abs(Math.sin((now - talk.start) * 0.009)) * 0.2 : 0;
            } else if (talk.who === 'walker') {
                const t = talk.point || camera.position;
                walker.group.rotation.y = Math.atan2(t.x - p.x, t.z - p.z);
                walker.headG.rotation.y = 0;
                walker.armR.rotation.x = talk.point ? -1.35 : 0;
                walker.armR.rotation.z = greet && !talk.point
                    ? walkerArmZ + (Math.sign(walkerArmZ) || 1) * (2.3 + Math.sin(now * 0.012) * 0.2) : walkerArmZ;
            } else {
                readerHead.rotation.y = Math.max(-1.1, Math.min(1.1, face));
            }
        }
        librarianBubble.sprite.position.set(2.7, 2.15, -2.58);
        // Kucing menoleh saat didekati.
        const near = distTo(catG.position) < 2.2 && cat.state !== 'sleep';
        const rel = Math.atan2(camera.position.x - catG.position.x, camera.position.z - catG.position.z) - catG.rotation.y;
        const turn = near ? Math.max(-0.8, Math.min(0.8, Math.atan2(Math.sin(rel), Math.cos(rel)))) : 0;
        catHeadG.rotation.y += (turn - catHeadG.rotation.y) * 0.08;
        if (distTo(catG.position) < 2.2) catEars[0].rotation.x = now % 2300 < 200 ? Math.sin(now * 0.04) * 0.2 : 0;
        // Bunyi pintu mengikuti gerak daun pintunya.
        [['yard', doorPivot], ['zine', archDoors.west.pivot], ['article', archDoors.east.pivot]].forEach(([key, pivot]) => {
            if (!pivot) return;
            const open = Math.abs(pivot.rotation.y) > 0.06;
            if (doorState[key] !== undefined && open !== doorState[key] && hooks.onSfx) {
                const d = distTo(pivot.getWorldPosition(doorPos));
                if (d < 9) hooks.onSfx(open ? 'doorOpen' : 'doorClose', 1 - d / 10);
            }
            doorState[key] = open;
        });
    };
    function updateLife(dt, now) {
        // --- Kucing ---
        const petting = now < cat.petUntil;
        if (cat.state === 'sleep') {
            catBody.scale.y = 0.8 * (1 + 0.05 * Math.sin(now * 0.0016));
            catTailSegs[2].rotation.z = 1.05 + Math.sin(now * 0.0011) * 0.12;
            if (petting) {
                catHeadG.position.y = 0.09;
                catHeadG.rotation.x = 0;
                catEyes.forEach((e) => { e.scale.y = 1; });
            } else {
                catHeadG.position.y = 0.015;
                catHeadG.rotation.x = 0.55;
                catEyes.forEach((e) => { e.scale.y = 0.18; });
            }
            zzz.visible = !petting;
            if (zzz.visible) {
                const cyc = (now % 2600) / 2600;
                zzz.position.set(catG.position.x + 0.24 + cyc * 0.14, 0.5 + cyc * 0.42, catG.position.z);
                zzzMat.opacity = Math.sin(cyc * Math.PI) * 0.9;
            }
            if (now > cat.until && !petting) {
                cat.state = 'walk';
                cat.wp = 0;
                setCatPose(false);
            }
        } else {
            zzz.visible = false;
            const target = cat.state === 'walk' ? CAT_ROUTE[cat.wp] : CAT_BED;
            if (!petting) {
                const remain = moveToward(catG, target, 0.55, dt);
                cat.phase += dt * 7.5;
                catLegs.forEach((l, i) => { l.rotation.x = Math.sin(cat.phase + (i % 2) * Math.PI) * 0.5; });
                catBodyG.position.y = 0.175 + Math.abs(Math.sin(cat.phase)) * 0.012;
                catTailSegs[1].rotation.y = Math.sin(now * 0.0022) * 0.28;
                catTailSegs[2].rotation.y = Math.sin(now * 0.0022 + 0.7) * 0.3;
                if (remain < 0.06) {
                    if (cat.state === 'walk') {
                        cat.wp += 1;
                        if (cat.wp >= CAT_ROUTE.length) cat.state = 'toBed';
                    } else {
                        cat.state = 'sleep';
                        cat.until = now + 14000 + Math.random() * 12000;
                        catG.rotation.y = 0.6;
                        setCatPose(true);
                    }
                }
            }
        }
        catBubble.sprite.position.set(catG.position.x, 1.02, catG.position.z);
        catBubble.tick(now);
        // Hati beterbangan sesaat setelah dielus.
        if (heartsT >= 0) {
            heartsT += dt / 1.25;
            if (heartsT >= 1) {
                heartsT = -1;
                hearts.visible = false;
            } else {
                const pos = heartGeo.attributes.position.array;
                for (let i = 0; i < HEART_N; i++) {
                    const r = heartRnd[i];
                    pos[i * 3] = Math.cos(r.a) * r.r * (0.5 + heartsT);
                    pos[i * 3 + 1] = heartsT * 0.55 * r.s;
                    pos[i * 3 + 2] = Math.sin(r.a) * r.r * (0.5 + heartsT);
                }
                heartGeo.attributes.position.needsUpdate = true;
                hearts.position.set(catG.position.x, 0.48, catG.position.z);
                heartMat.opacity = 1 - heartsT;
            }
        }
        // --- Pustakawan: diam berwibawa, kepala sesekali menoleh ---
        librarian.headG.rotation.y = Math.sin(now * 0.0004) * 0.22;
        librarian.group.position.y = Math.sin(now * 0.0016) * 0.006;
        // Sesekali menunduk dan membalik catatan di meja.
        const work = Math.max(0, Math.sin(now * 0.00055)) ** 3;
        librarian.headG.rotation.x = work * 0.28;
        librarian.armR.rotation.x = -work * (0.45 + Math.sin(now * 0.006) * 0.05);
        swayers.forEach(({ obj, amp, base, phase }) => { obj.rotation.z = base + Math.sin(now * 0.0009 + phase) * amp; });
        // Kedip dan gerak telinga kucing.
        if (cat.state !== 'sleep') catEyes.forEach((e) => { e.scale.y = now % 4200 < 130 ? 0.15 : 1; });
        catEars[1].rotation.x = now % 6100 < 240 ? Math.sin(now * 0.04) * 0.18 : 0;
        // --- Pengunjung pembaca: membalik halaman berkala ---
        if (seatedFlip.t < 0 && now > seatedFlip.next) seatedFlip.t = 0;
        if (seatedFlip.t >= 0 && seatedPage) {
            seatedFlip.t += dt / 0.7;
            if (seatedFlip.t >= 1) {
                seatedFlip.t = -1;
                seatedFlip.next = now + 3000 + Math.random() * 3000;
                seatedPage.rotation.y = 0;
            } else {
                const e = seatedFlip.t * seatedFlip.t * (3 - 2 * seatedFlip.t);
                seatedPage.rotation.y = -Math.PI * e;
            }
        }
        readerBubble.sprite.position.set(9.4, 1.95, 1.0);
        readerBubble.tick(now);
        // --- Pengunjung berjalan antar rak ---
        const walkerTalking = talk && talk.who === 'walker';
        if (!walkerTalking && now >= walkerState.pauseUntil) {
            const target = WALKER_ROUTE[walkerState.wp];
            const remain = moveToward(walker.group, target, 0.55, dt);
            walkerState.phase += dt * 6.4;
            walker.armL.rotation.x = Math.sin(walkerState.phase) * 0.45;
            walker.armR.rotation.x = -Math.sin(walkerState.phase) * 0.45;
            walker.legs.forEach((l, i) => { l.rotation.x = Math.sin(walkerState.phase + i * Math.PI) * 0.32; });
            walker.group.position.y = Math.abs(Math.sin(walkerState.phase)) * 0.02;
            if (remain < 0.08) {
                walkerState.wp = (walkerState.wp + 1) % WALKER_ROUTE.length;
                if (Math.random() < 0.55) walkerState.pauseUntil = now + 1200 + Math.random() * 2200;
            }
        } else {
            walker.armL.rotation.x *= 0.9;
            walker.armR.rotation.x *= 0.9;
            walker.legs.forEach((l) => { l.rotation.x *= 0.85; });
            walker.headG.rotation.y = Math.sin(now * 0.0006) * 0.3;
        }
        walkerBubble.sprite.position.set(walker.group.position.x, 2.0, walker.group.position.z);
        walkerBubble.tick(now);
        librarianBubble.tick(now);
        updateExtras(now);
    }

    // ===== OVERHAUL: atmosfer (debu cahaya + berkas jendela) =====
    {
        const DUST_N = 240;
        const dustPos = new Float32Array(DUST_N * 3);
        for (let i = 0; i < DUST_N; i++) {
            dustPos[i * 3] = -6 + Math.random() * 12;
            dustPos[i * 3 + 1] = 0.4 + Math.random() * 3.4;
            dustPos[i * 3 + 2] = -4.6 + Math.random() * 9.2;
        }
        const dustGeo = track(new THREE.BufferGeometry());
        dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
        const dustMat = new THREE.PointsMaterial({
            color: 0xffe9bf, size: 0.02, transparent: true, opacity: 0.5,
            depthWrite: false, blending: THREE.AdditiveBlending,
        });
        disposables.push(dustMat);
        dustPoints = new THREE.Points(dustGeo, dustMat);
        dustPoints.frustumCulled = false;
        dustPoints.visible = QUALITY[quality].dust;
        scene.add(dustPoints);
        // Berkas cahaya sangat tipis dari jendela barat & selatan.
        shaftGroup = new THREE.Group();
        const shaftMat = new THREE.MeshBasicMaterial({
            color: 0xffdf9e, transparent: true, opacity: 0.045,
            depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        });
        disposables.push(shaftMat);
        shaftGroup.userData.mat = shaftMat;
        shaftMat.visible = false; // berkas palsu tak searah matahari
        [-3.4, 3.4].forEach((wx) => {
            // Dari atas jendela selatan (y 3.24, z 5) jatuh ke lantai
            // aula (y 0, z 2.8): melayang di atas meja/rak, tidak
            // memotong furnitur.
            const sh = new THREE.Mesh(track(new THREE.PlaneGeometry(1.55, 3.9)), shaftMat);
            sh.position.set(wx, 1.62, 3.9);
            sh.rotation.x = 0.595;
            shaftGroup.add(sh);
        });
        shaftGroup.visible = QUALITY[quality].post;
        scene.add(shaftGroup);
    }

    // ===== OVERHAUL: gabung mesh statis + bayangan =====
    // Semua mesh statis non-interaktif sematerial digabung jadi satu
    // geometri (matriks dunia dibakar). Objek dinamis (pintu, gerbang,
    // kucing, NPC, bola, jarum jam, halaman pembaca) dan interaktif
    // tidak disentuh. Ini yang menekan draw call dari >1.300 ke <300
    // tanpa mengurangi satu pun objek yang terlihat.
    const mergeGeometries = (geos) => {
        let vTotal = 0; let iTotal = 0;
        geos.forEach((g) => {
            vTotal += g.attributes.position.count;
            iTotal += g.index ? g.index.count : g.attributes.position.count;
        });
        const pos = new Float32Array(vTotal * 3);
        const nor = new Float32Array(vTotal * 3);
        const uv = new Float32Array(vTotal * 2);
        const idx = new (vTotal > 65535 ? Uint32Array : Uint16Array)(iTotal);
        let vOff = 0; let iOff = 0;
        geos.forEach((g) => {
            const p = g.attributes.position;
            const n = g.attributes.normal;
            const u = g.attributes.uv;
            pos.set(p.array, vOff * 3);
            if (n) nor.set(n.array, vOff * 3);
            if (u) uv.set(u.array, vOff * 2);
            if (g.index) {
                for (let i = 0; i < g.index.count; i++) idx[iOff + i] = g.index.array[i] + vOff;
                iOff += g.index.count;
            } else {
                for (let i = 0; i < p.count; i++) idx[iOff + i] = i + vOff;
                iOff += p.count;
            }
            vOff += p.count;
        });
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        out.setIndex(new THREE.BufferAttribute(idx, 1));
        out.computeBoundingSphere();
        return out;
    };
    const finalizeStatic = () => {
        scene.updateMatrixWorld(true);
        const dynRoots = [catG, walker.group, librarian.group, doorPivot, gateL, gateR,
            archDoors.west.pivot, archDoors.east.pivot, ball, seatedPage, readerHead, skyDome, shaftGroup,
            ...swayers.map((w) => w.obj)];
        const isDyn = (o) => {
            let p = o;
            while (p) { if (dynRoots.includes(p)) return true; p = p.parent; }
            return false;
        };
        const inter = new Set(interactives);
        // Bendera bayangan per mesh sebelum penggabungan.
        scene.traverse((o) => {
            if (!o.isMesh) return;
            const m = o.material;
            if (Array.isArray(m) || m.transparent || !m.isMeshStandardMaterial) return;
            o.receiveShadow = true;
            const flat = o.geometry && o.geometry.type === 'PlaneGeometry';
            const emissive = m.emissiveIntensity > 1.2;
            // Dinding & plafon ikut membayangi: matahari hanya masuk
            // lewat lubang jendela dan pintu.
            o.castShadow = m === wallMat || m === ceilingMat || (!flat && !emissive);
        });
        const groups = new Map();
        const singles = [];
        scene.traverse((o) => {
            if (!o.isMesh || inter.has(o) || isDyn(o)) return;
            const m = o.material;
            if (Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent) return;
            if (!groups.has(m)) groups.set(m, []);
            groups.get(m).push(o);
        });
        groups.forEach((meshes, mat) => {
            if (meshes.length < 2) { singles.push(meshes[0]); return; }
            const geos = meshes.map((o) => {
                const g = o.geometry.clone();
                g.applyMatrix4(o.matrixWorld);
                return g;
            });
            const merged = new THREE.Mesh(track(mergeGeometries(geos)), mat);
            merged.castShadow = meshes.some((o) => o.castShadow);
            merged.receiveShadow = true;
            merged.frustumCulled = false;
            scene.add(merged);
            meshes.forEach((o) => { if (o.parent) o.parent.remove(o); });
            geos.forEach((g) => g.dispose());
        });
    };
    const rimMat = std({ color: 0x3a2326, roughness: 1 });
    const roundEdge = new THREE.Mesh(track(new THREE.CylinderGeometry(2.35, 2.36, 0.014, 64, 1, true)), rimMat);
    roundEdge.position.set(rug.position.x, 0.007, rug.position.z);
    room.add(roundEdge);
    [zineRug, artRug].forEach((r) => {
        const { width, height } = r.geometry.parameters;
        const e = new THREE.Group();
        e.position.set(r.position.x, 0, r.position.z);
        e.rotation.y = r.rotation.z;
        room.add(e);
        [-1, 1].forEach((k) => {
            addBox(width, 0.018, 0.04, rimMat, 0, 0.009, k * height / 2, e);
            addBox(0.04, 0.018, height, rimMat, k * width / 2, 0.009, 0, e);
        });
    });
    finalizeStatic();

    // ================================================================
    // BACA BUKU — transplantasi mekanisme BacaDiRuang (jalur v6->v7.1)
    // atas permintaan user: buku terbuka sebagai OVERLAY DOM/CSS di
    // atas ruangan (komponen BacaDiRuang di bawah), BUKAN mesh 3D di
    // depan kamera. Overlay tidak pernah beririsan geometri rak/
    // dinding dari posisi berdiri mana pun — itulah yang kemarin
    // aman. Mesin 3D di sini hanya menjembatani: klik buku/zine/
    // artikel -> hooks.onOpenBook(book); selama overlay terbuka
    // gerakan & look diblokir (readerActive) dan pointer-lock
    // dilepas agar kursor bisa dipakai. Aturan akses tidak berubah:
    // pdf_url hanya dikirim server untuk user login, tamu menerima
    // pratinjau sampul + ajakan login di overlay.
    // (Catatan asal: ZIP v6 sendiri belum punya baca-di-3D — klik
    // buku di v6 menavigasi ke halaman Reader; pembaca overlay ini
    // lahir di v7.1 yang melanjutkan v6.)
    // ================================================================
    const readerState = { phase: 'idle', book: null, page: 1, total: 0, phaseStart: 0 };
    const readerActive = () => readerState.phase !== 'idle';
    const openReader = (book) => {
        if (hooks.onSfx) { hooks.onSfx('bookPull'); hooks.onSfx('bookOpen'); }
        if (!book || exiting) return;
        // Overlay baca butuh kursor: tahan + lepas pointer-lock
        // SECARA SINKRON di mesin (beginUiOpen di bagian Pointer
        // Lock), bukan menunggu effect React — permintaan lock dari
        // klik yang sama bersifat async dan bisa menang balapan
        // melawan pelepasan, membuat kursor hilang di atas overlay.
        beginUiOpen();
        readerState.phase = 'reading';
        readerState.book = book;
        readerState.page = book.start_page || 1;
        readerState.total = book.page_count || 0;
        readerState.phaseStart = performance.now();
        setHovered(null, 0, 0);
        if (hooks.onOpenBook) hooks.onOpenBook(book);
    };
    const closeReader = () => {
        if (hooks.onSfx) hooks.onSfx('bookClose');
        if (readerState.phase === 'idle') return;
        readerState.phase = 'idle';
        readerState.book = null;
        if (hooks.onCloseBook) hooks.onCloseBook();
    };
    const syncReaderPage = (page, total) => {
        readerState.page = page;
        if (total) readerState.total = total;
    };
    const disposeReader = () => { readerState.phase = 'idle'; readerState.book = null; };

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
    // "Posisi awal" (tombol/R) = titik spawn di halaman, menghadap
    // gedung (yaw 0 = memandang -z ke arah bangunan).
    const HOME_POS = { x: 0, z: 15.5 };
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
        { minX: -12.55, maxX: -8.45, minZ: -5.0, maxZ: -4.1 }, // Rak pajang zine (utara)
        { minX: -14.5, maxX: -13.55, minZ: -4.05, maxZ: 0.05 }, // Rak pajang zine (barat)
        { minX: -11.75, maxX: -9.25, minZ: -2.1, maxZ: -0.95 }, // Meja zine
        { minX: 8.6, maxX: 12.4, minZ: 1.25, maxZ: 2.75 }, // Meja baca artikel
        { minX: 9.25, maxX: 11.75, minZ: -1.0, maxZ: -0.5 }, // Kabinet artikel
        { minX: 1.8, maxX: 3.6, minZ: -2.9, maxZ: -1.7 }, // Meja pustakawan + pustakawan
        { minX: -9.55, maxX: -9.1, minZ: 11.65, maxZ: 12.35 }, // Tiang ring basket
        { minX: -2.2, maxX: -1.9, minZ: 7.75, maxZ: 8.05 }, // Lampu halaman (barat, utara lapangan)
        { minX: 1.55, maxX: 1.85, minZ: 14.35, maxZ: 14.65 }, // Lampu halaman (timur)
        { minX: -3.7, maxX: -3.1, minZ: 6.7, maxZ: 7.3 }, // Pohon halaman (utara lapangan)
        { minX: 3.3, maxX: 3.9, minZ: 10.7, maxZ: 11.3 }, // Pohon halaman
        { minX: -4.9, maxX: -4.3, minZ: 17.0, maxZ: 17.6 }, // Pohon halaman (selatan lapangan)
        { minX: 4.1, maxX: 4.7, minZ: 17.2, maxZ: 17.8 }, // Pohon halaman
        { minX: 5.9, maxX: 6.5, minZ: 13.7, maxZ: 14.3 }, // Pohon halaman
        { minX: -1.87, maxX: -1.23, minZ: 7.18, maxZ: 7.82 }, // Semak tepi jalan
        { minX: 1.28, maxX: 1.92, minZ: 12.18, maxZ: 12.82 }, // Semak tepi jalan
        { minX: -2.62, maxX: -1.98, minZ: 17.78, maxZ: 18.42 }, // Semak tepi jalan
        // --- Ronde 2: furnitur yang sebelumnya bisa ditembus ---
        { minX: 9.14, maxX: 9.66, minZ: 0.69, maxZ: 1.21 }, // Kursi artikel (barat-utara)
        { minX: 11.34, maxX: 11.86, minZ: 0.69, maxZ: 1.21 }, // Kursi artikel (timur-utara)
        { minX: 9.14, maxX: 9.66, minZ: 2.79, maxZ: 3.31 }, // Kursi artikel (barat-selatan)
        { minX: 11.34, maxX: 11.86, minZ: 2.79, maxZ: 3.31 }, // Kursi artikel (timur-selatan)
        { minX: -6.28, maxX: -5.72, minZ: 1.32, maxZ: 1.88 }, // Tanaman aula (barat)
        { minX: 5.67, maxX: 6.23, minZ: -4.58, maxZ: -4.02 }, // Tanaman aula (timur-utara)
        { minX: -14.18, maxX: -13.62, minZ: 0.17, maxZ: 0.73 }, // Tanaman Ruang Zine
        { minX: 13.62, maxX: 14.18, minZ: 4.07, maxZ: 4.63 }, // Tanaman Ruang Artikel
        { minX: 7.05, maxX: 7.75, minZ: 8.65, maxZ: 10.55 }, // Bangku halaman (utara)
        { minX: 7.05, maxX: 7.75, minZ: 13.65, maxZ: 15.55 }, // Bangku halaman (selatan)
        { minX: -1.75, maxX: -1.15, minZ: 17.3, maxZ: 17.9 }, // Planter bunga (selatan lapangan)
        { minX: 1.15, maxX: 1.75, minZ: 16.3, maxZ: 16.9 }, // Planter bunga
    ];
    // Bayangan kontak: bercak lembut di bawah furnitur dalam ruangan,
    // memakai tapak yang sama dengan tabel tabrakan.
    {
        const [cv, cx2] = makeCanvas(128, 128);
        cx2.shadowColor = 'rgba(0,0,0,1)';
        cx2.shadowBlur = 22;
        cx2.shadowOffsetX = 256;
        cx2.fillRect(-256 + 24, 24, 80, 80);
        const contactMat = new THREE.MeshBasicMaterial({
            map: track(new THREE.CanvasTexture(cv)), color: 0x000000,
            transparent: true, opacity: 0.34, depthWrite: false,
        });
        disposables.push(contactMat);
        COLLIDERS.filter((c) => c.maxZ <= 5).forEach((c) => {
            const m = new THREE.Mesh(
                track(new THREE.PlaneGeometry((c.maxX - c.minX) * 1.25, (c.maxZ - c.minZ) * 1.25)),
                contactMat
            );
            m.rotation.x = -Math.PI / 2;
            m.position.set((c.minX + c.maxX) / 2, 0.022, (c.minZ + c.maxZ) / 2);
            m.raycast = () => {};
            scene.add(m);
        });
    }
    // Area jalan = gabungan persegi (koordinat pusat kamera): aula,
    // dua strip lubang pintu, Ruang Zine, Ruang Artikel. Margin
    // ±0,6 dari dinding seperti sebelumnya; strip pintu menyempit
    // mengikuti lebar archway dikurangi radius pemain, sehingga
    // dinding antar-ruangan menahan di luar celah pintu.
    const WALK_RECTS = [
        { minX: -5.9, maxX: 5.9, minZ: -4.4, maxZ: 4.4 }, // Aula utama
        { minX: -7.15, maxX: -5.85, minZ: -4.6, maxZ: -3.95 }, // Archway barat
        { minX: -13.9, maxX: -7.1, minZ: -4.4, maxZ: 0.4 }, // Ruang Zine
        { minX: 5.85, maxX: 7.15, minZ: 3.95, maxZ: 4.45 }, // Archway timur
        { minX: 7.1, maxX: 13.9, minZ: -0.4, maxZ: 4.4 }, // Ruang Artikel
        { minX: -0.55, maxX: 0.55, minZ: 4.35, maxZ: 6.3 }, // Ambang pintu keluar
        { minX: -9.35, maxX: 9.35, minZ: 5.55, maxZ: 18.35 }, // Halaman berpagar
    ];
    const canStand = (x, z) => WALK_RECTS.some((r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ);
    // Pintu archway yang belum terbuka cukup lebar MENAHAN pemain
    // menyeberangi bidang pintunya (x = ±6.5 di dalam celah z-nya);
    // begitu terbuka ≥55% pemain boleh lewat. Pintu tidak bisa
    // menutup selama pemain di ambang (lihat updateDoorGate),
    // jadi pemeriksaan ini tidak akan menjepit pemain.
    const doorBlocks = (fromX, toX, z) => {
        const crosses = (plane) => (fromX - plane) * (toX - plane) < 0;
        if (archDoors.west.open < 0.55 && z > -4.7 && z < -3.9 && crosses(-6.5)) return true;
        if (archDoors.east.open < 0.55 && z > 3.9 && z < 4.5 && crosses(6.5)) return true;
        return false;
    };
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
        if (disposed || exiting || readerActive()) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (isTypingTarget(e.target) || uiBlocked() || !stageInView()) return;
        if (e.code === 'Space') {
            // SPASI: lempar bola basket (bila sedang dipegang).
            e.preventDefault();
            shootBall();
            return;
        }
        if (e.code === 'KeyB') {
            // B: kembalikan bola ke titik tengah lapangan.
            e.preventDefault();
            resetBall();
            return;
        }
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
        const fast = runToggle || keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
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
        // Gerak per sumbu dengan uji area jalan: sumbu yang menabrak
        // dinding (termasuk dinding antar-ruangan di luar celah
        // pintu) ditahan, sumbu lain tetap jalan → kamera menyusuri
        // dinding dan meluncur masuk lewat archway.
        const prevX = camera.position.x;
        const prevZ = camera.position.z;
        const nx = prevX + velX * dt;
        if (canStand(nx, prevZ) && !doorBlocks(prevX, nx, prevZ)) camera.position.x = nx;
        const nz = prevZ + velZ * dt;
        if (canStand(camera.position.x, nz)) camera.position.z = nz;
        camera.position.y = EYE_Y;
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
        // Bila dorongan tabrakan furnitur malah menggeser kamera ke
        // luar area jalan (mis. menembus dinding), batalkan langkah
        // frame ini.
        if (!canStand(camera.position.x, camera.position.z)) {
            camera.position.x = prevX;
            camera.position.z = prevZ;
        }
    };

    // ---------- Animasi keluar lewat GERBANG halaman ----------
    // Sinematik seperti animasi pintu keluar versi lama (±2,5 dtk):
    // kamera meluncur dari posisi pemain saat ini → depan pintu →
    // menyusuri jalan setapak halaman → gerbang pagar TERBUKA dan
    // kamera melewatinya → layar memudar → history.back() (lewat
    // hooks.onExitComplete di komponen React).
    let exiting = false;
    let exitDoneSent = false;
    let exitStart = 0;
    let exitFrom = null;
    let exitPath = null;
    const EXIT_DURATION = 2500;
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
        // Arah target: menghadap selatan (+z) → yaw π, ambil
        // ekuivalen terdekat supaya putaran kamera tidak muter jauh.
        let targetYaw = Math.PI;
        while (targetYaw - yaw > Math.PI) targetYaw -= Math.PI * 2;
        while (yaw - targetYaw > Math.PI) targetYaw += Math.PI * 2;
        exitFrom = {
            x: camera.position.x, y: camera.position.y, z: camera.position.z,
            yaw, pitch, targetYaw,
        };
        // Susun jalur luncur: dari posisi pemain, lewati archway dulu
        // bila sedang di ruangan samping, lalu titik-titik wajib
        // (depan pintu → halaman → depan gerbang → balik gerbang).
        const pts = [{ x: exitFrom.x, z: exitFrom.z }];
        if (exitFrom.x < -6.4) pts.push({ x: -6.5, z: -4.3 }, { x: -3, z: -1 });
        else if (exitFrom.x > 6.4) pts.push({ x: 6.5, z: 4.35 }, { x: 3, z: 2 });
        [{ x: 0, z: 3.45 }, { x: 0, z: 8.8 }, { x: 0, z: 16.9 }, { x: 0, z: 21.8 }].forEach((p) => {
            const last = pts[pts.length - 1];
            if (p.z > last.z + 0.35 || Math.abs(p.x - last.x) > 1) pts.push(p);
        });
        const cum = [0];
        for (let i = 1; i < pts.length; i++) {
            cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
        }
        exitPath = { pts, cum, total: cum[cum.length - 1] };
        // Pintu halaman ikut membuka menyambut kamera.
        doorOpenTarget = 1;
        doorManualUntil = performance.now() + EXIT_DURATION + 1500;
        // Pintu archway juga dibuka penuh supaya kamera sinematik
        // tidak menembus daun yang tertutup di jalurnya.
        ['west', 'east'].forEach((key) => {
            archDoors[key].target = 1;
            archDoors[key].manualUntil = performance.now() + EXIT_DURATION + 1500;
        });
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

    // JARAK INTERAKSI MAKSIMUM global (Ronde 2): dulu raycast tak
    // berjarak — dari halaman (±10 m) kursor sudah bisa meng-hover
    // & mengklik buku Rak Buku di dalam aula, gerbang pun ter-hover
    // dari jauh. Kini hit terdekat yang berjarak > 4 m dari kamera
    // dianggap tidak ada: tanpa tooltip, tanpa klik. 4 m sejalan
    // dengan jarak elus kucing (3,5 m) dan cukup untuk semua objek
    // yang memang dirancang dijangkau dari posisi berdirinya
    // (rak, meja, pintu, NPC, lukisan, plakat, gerbang). Mekanisme
    // kedekatan fisik (pintu otomatis, ambil bola) tidak memakai
    // pick() dan tidak berubah.
    const INTERACT_MAX_DIST = 4.0;
    const pick = (clientX, clientY) => {
        const rect = dom.getBoundingClientRect();
        ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(interactives, false);
        if (!hits.length) return null;
        return hits[0].distance <= INTERACT_MAX_DIST ? hits[0].object : null;
    };

    let downPX = 0;
    let downPY = 0;
    const onPointerDown = (e) => {
        if (exiting) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return; // klik kanan/tengah bukan interaksi

        resetAnim = null;
        dragging = true;
        dragDist = 0;
        downPX = e.clientX;
        downPY = e.clientY;
        lastPX = e.clientX;
        lastPY = e.clientY;
        try { dom.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
    };
    const onPointerMove = (e) => {
        if (exiting) return;
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (pointerLocked) {
            // Mouse-look FPS: gerakan mouse langsung memutar kamera
            // (sensitivitas & batas pitch setara drag-look). Panel
            // terbuka melepas lock, jadi mengetik tidak memutar.
            if (!uiBlocked() && !readerActive()) {
                yaw -= (e.movementX || 0) * 0.0024;
                pitch -= (e.movementY || 0) * 0.0024;
                pitch = Math.max(-1.05, Math.min(1.05, pitch));
            }
            return;
        }
        if (dragging && !readerActive()) {
            const dx = e.clientX - lastPX;
            const dy = e.clientY - lastPY;
            // Jarak dari titik tekan (bukan akumulasi gerakan):
            // klik yang bergeser sedikit tetap terhitung klik.
            dragDist = Math.max(dragDist, Math.hypot(e.clientX - downPX, e.clientY - downPY));
            yaw -= dx * 0.0032;
            pitch -= dy * 0.0032;
            pitch = Math.max(-1.05, Math.min(1.05, pitch));
            lastPX = e.clientX;
            lastPY = e.clientY;
            if (dragDist > 12 && hovered) setHovered(null, e.clientX, e.clientY);
        }
    };
    const onPointerUp = (e) => {
        if (exiting) return;
        if (e.pointerType === 'mouse' && e.button !== 0) { dragging = false; return; }
        const wasDrag = dragDist > 12;
        const downX = downPX;
        const downY = downPY;
        dragging = false;
        // Overlay baca terbuka: klik tidak diteruskan ke ruangan
        // (overlay DOM menutupi canvas; ini pengaman saja).
        if (readerActive()) return;
        // Klik yang bergeser >12 px saat ditekan: tetap klik bila
        // titik tekan & titik lepas mengenai objek yang SAMA (mouse
        // meluncur sedikit di atas buku bukan niat drag-look).
        // Pick dilakukan SEBELUM keputusan pointer-lock di bawah,
        // supaya klik yang membuka panel/overlay tidak ikut
        // meminta kunci mouse (lihat catatan beginUiOpen).
        let mesh = null;
        let dragMismatch = false;
        if (pointerLocked) {
            mesh = centerPick();
        } else if (!wasDrag) {
            mesh = pick(e.clientX, e.clientY);
        } else {
            const a = pick(downX, downY);
            const b = pick(e.clientX, e.clientY);
            if (a && a === b) mesh = a;
            else dragMismatch = true;
        }
        // Klik pembuka UI (panel katalog/zine/artikel/Rak Saya/
        // Meja Penulis/lukisan/pustakawan + overlay baca buku):
        // tahan & lepas pointer-lock sinkron, TANPA meminta lock
        // baru — panel butuh kursor yang terlihat untuk memilih.
        // Klik lain di fullscreen tanpa lock tetap MEMINTA kunci
        // mouse sekaligus berinteraksi pada klik yang sama
        // (Perbaikan3): versi lama menelan klik pertama hanya
        // untuk mengunci, dan bila lock ditolak browser (cooldown
        // setelah Esc) setiap klik berikutnya ikut tertelan.
        // Dulu permintaan lock itu juga ikut terkirim pada klik
        // pembuka panel; karena grant-nya async, ia kadang menang
        // balapan melawan pelepasan lock dari effect React dan
        // kursor hilang di atas panel yang baru terbuka.
        const opensUi = !!mesh && (
            mesh.userData.action === 'author'
            || mesh.userData.action === 'shelf'
            || mesh.userData.action === 'painting'
            || mesh.userData.action === 'catalog'
            || mesh.userData.action === 'zines'
            || mesh.userData.action === 'articles'
            || !!mesh.userData.book
        );
        const opensTalk = !!mesh && ['librarian', 'visitor', 'reader'].includes(mesh.userData.action);
        if (opensTalk) {
            releaseLock();
        } else if (opensUi) {
            beginUiOpen();
        } else if (isFullscreenMode && !pointerLocked && canPointerLock() && !uiBlocked()) {
            requestLock();
        }
        if (dragMismatch) return;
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
        if (mesh.userData.action === 'zines') {
            // Pajangan Ruang Zine: buka panel zine di dalam ruangan.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenZines) hooks.onOpenZines();
            return;
        }
        if (mesh.userData.action === 'articles') {
            // Papan/meja Ruang Artikel: buka panel artikel di ruangan.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenArticles) hooks.onOpenArticles();
            return;
        }
        if (mesh.userData.action === 'door') {
            // Pintu ke halaman: buka/tutup manual (selain otomatis
            // saat didekati). Pemain berjalan sendiri keluar-masuk.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            doorOpenTarget = doorOpenTarget > 0.5 ? 0 : 1;
            doorManualUntil = performance.now() + 4000;
            return;
        }
        if (mesh.userData.action === 'archdoor') {
            // Pintu archway antar-ruangan: buka/tutup manual juga bisa
            // (selain otomatis saat didekati); anti-terjepit di
            // updateDoorGate tetap menahan penutupan di ambang.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            const d = archDoors[mesh.userData.door];
            if (d) {
                d.target = d.target > 0.5 ? 0 : 1;
                d.manualUntil = performance.now() + 4000;
            }
            return;
        }
        if (mesh.userData.action === 'cat') {
            // Kucing perpustakaan: elus dia (harus cukup dekat).
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            petCat(false);
            return;
        }
        if (mesh.userData.action === 'librarian') {
            // Pustakawan: buka panel rekomendasi buku acak.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            if (hooks.onOpenLibrarian) hooks.onOpenLibrarian();
            return;
        }
        if (mesh.userData.action === 'visitor') {
            // Pengunjung: gelembung sapaan sepele di atas kepalanya.
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            greetVisitor(mesh.userData.who);
            return;
        }
        if (mesh.userData.action === 'ball') {
            // Bola basket: ambil (lalu SPASI / tombol Lempar untuk
            // menembak ke ring).
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            tryPickupBall();
            return;
        }
        // Buku/zine/artikel: buka overlay baca BacaDiRuang di atas
        // ruangan (mekanisme jalur v7.1 yang aman dari nembus rak),
        // bukan navigasi keluar ruangan.
        if (mesh.userData.book) {
            lastTapMesh = null;
            setHovered(null, e.clientX, e.clientY);
            openReader(mesh.userData.book, mesh);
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
    // ===== Pointer Lock (fullscreen desktop non-sentuh) =====
    // Di layar penuh, mouse langsung memutar kamera gaya FPS tanpa
    // drag; interaksi dari tengah layar (crosshair di React).
    // Panel terbuka = lock dilepas (butuh kursor); klik canvas
    // setelah panel tutup = kunci lagi. Sentuh/embedded = drag lama.
    let isFullscreenMode = false;
    let pointerLocked = false;
    // Penahan lock selama panel/overlay terbuka. Di-set SINKRON di
    // mesin saat UI dibuka (beginUiOpen), dibersihkan React lewat
    // setUiOpen(false) saat panel & overlay sama-sama tertutup.
    // Tanpa ini ada balapan: klik pembuka panel meminta lock
    // (grant async), effect React melepas lock sebelum grant
    // tiba (flag pointerLocked masih false, pelepasan jadi
    // no-op), lalu grant datang dan kursor hilang di atas panel.
    let uiLockSuppressed = false;
    let runToggle = false; // tombol Lari di layar sentuh
    // Dialog NPC dengan pilihan jawaban: kursor harus tetap terlihat.
    let talkHold = false;
    const canPointerLock = () => !coarsePointer && !!dom.requestPointerLock;
    const requestLock = () => {
        if (!isFullscreenMode || !canPointerLock() || pointerLocked) return;
        // Panel/overlay terbuka (atau sedang dibuka) butuh kursor:
        // jangan pernah meminta lock — termasuk dari setFullscreen
        // (tombol F) saat panel masih tampil.
        if (uiLockSuppressed || talkHold || readerActive()) return;
        try {
            const r = dom.requestPointerLock();
            if (r && r.catch) r.catch(() => {});
        } catch { /* browser menolak: klik canvas berikutnya mencoba lagi */ }
    };
    const releaseLock = () => {
        // Cek elemen lock yang sebenarnya, bukan hanya flag lokal:
        // flag bisa tertinggal dari keadaan browser saat grant/
        // release async sedang berjalan.
        if (document.pointerLockElement === dom && document.exitPointerLock) {
            document.exitPointerLock();
        }
    };
    // Dipanggil sinkron tepat sebelum panel/overlay dibuka dari
    // mesin 3D (klik objek & openReader): tahan lock baru dan
    // lepas lock yang sedang aktif pada klik yang sama.
    const beginUiOpen = () => {
        uiLockSuppressed = true;
        releaseLock();
    };
    const onPointerLockChange = () => {
        pointerLocked = document.pointerLockElement === dom;
        dragging = false;
        // Grant yang tiba TERLAMBAT (permintaan dari klik/setFullscreen
        // sebelumnya) saat panel/overlay sudah terbuka: lepas lagi
        // seketika agar kursor tetap terlihat untuk memilih.
        if (pointerLocked && (uiLockSuppressed || talkHold || readerActive())) {
            releaseLock();
            return;
        }
        if (hooks.onPointerLock) hooks.onPointerLock(pointerLocked);
        if (!pointerLocked) setHovered(null, 0, 0);
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);
    const centerPick = () => {
        const rect = dom.getBoundingClientRect();
        return pick(rect.left + rect.width / 2, rect.top + rect.height / 2);
    };

    const onPointerCancel = () => { dragging = false; dragDist = 0; };
    const onPointerEnter = () => { mouseIn = true; };
    const onPointerLeave = () => { mouseIn = false; setHovered(null, 0, 0); };
    const onResize = () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(pixelRatio());
        renderer.setSize(w, h);
        renderer.shadowMap.needsUpdate = true;
        const pr = renderer.getPixelRatio();
        postRT.setSize(Math.max(2, Math.round(w * pr)), Math.max(2, Math.round(h * pr)));
    };
    onResizeRef.fn = onResize;
    onResize();

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerCancel);
    dom.addEventListener('pointerenter', onPointerEnter);
    dom.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', onResize);

    const lookTarget = new THREE.Vector3();
    let raf = 0;
    let lastFrameAt = performance.now();
    let fpsFrames = 0;
    let fpsWindowStart = performance.now();
    const animate = () => {
        raf = requestAnimationFrame(animate);
        const frameNow = performance.now();
        const dt = Math.min(0.1, Math.max(0.0005, (frameNow - lastFrameAt) / 1000));
        lastFrameAt = frameNow;
        // Berjalan hanya di luar animasi keluar; animasi keluar tetap
        // berangkat dari posisi kamera saat ini (di mana pun user
        // sedang berdiri) lewat exitFrom yang ditangkap di startExit.
        if (!exiting && !readerActive()) stepMovement(dt);
        if (exiting && exitFrom && exitPath) {
            const t = Math.min(1, (performance.now() - exitStart) / EXIT_DURATION);
            // Luncur menyusuri jalur (posisi pemain → pintu → halaman
            // → gerbang) dengan easing yang sama seperti versi lama.
            const dist = easeInOutCubic(t) * exitPath.total;
            let si = 0;
            while (si < exitPath.cum.length - 2 && exitPath.cum[si + 1] < dist) si += 1;
            const segLen = Math.max(0.0001, exitPath.cum[si + 1] - exitPath.cum[si]);
            const sf = Math.max(0, Math.min(1, (dist - exitPath.cum[si]) / segLen));
            const pa = exitPath.pts[si];
            const pb = exitPath.pts[si + 1];
            camera.position.set(
                pa.x + (pb.x - pa.x) * sf,
                exitFrom.y + (1.58 - exitFrom.y) * t,
                pa.z + (pb.z - pa.z) * sf
            );
            const ye = easeInOutCubic(Math.min(1, t / 0.45));
            yaw = exitFrom.yaw + (exitFrom.targetYaw - exitFrom.yaw) * ye;
            pitch = exitFrom.pitch + (0 - exitFrom.pitch) * ye;
            // Gerbang membuka saat kamera mendekatinya di halaman.
            if (camera.position.z > 13.5) gateOpenTarget = 1;
            // Akhir perjalanan: layar memudar ke putih hangat.
            const ft = Math.max(0, Math.min(1, (t - 0.78) / 0.22));
            if (hooks.onExitFade) hooks.onExitFade(ft * ft);
            if (t >= 1 && !exitDoneSent) {
                exitDoneSent = true;
                if (hooks.onExitComplete) hooks.onExitComplete();
            }
        }
        updateDoorGate(dt, frameNow);
        updateLife(dt, frameNow);
        updateBall(dt, frameNow);
        updateEnvironment(dt, frameNow);
        if (dustPoints && dustPoints.visible) {
            dustPoints.rotation.y = frameNow * 0.000008;
            dustPoints.position.y = Math.sin(frameNow * 0.00012) * 0.05;
        }
        if (shaftGroup && shaftGroup.visible) {
            shaftGroup.userData.mat.opacity = 0.012 + Math.min(1, sun.intensity / 1.6) * 0.04;
        }
        lookTarget.set(
            camera.position.x - Math.sin(yaw) * Math.cos(pitch),
            camera.position.y + Math.sin(pitch),
            camera.position.z - Math.cos(yaw) * Math.cos(pitch)
        );
        camera.lookAt(lookTarget);
        if (!exiting && !readerActive()) {
            if (pointerLocked) {
                const rect = dom.getBoundingClientRect();
                setHovered(centerPick(), rect.left + rect.width / 2, rect.top + rect.height / 2);
            } else if (!dragging && mouseIn) {
                setHovered(pick(mouseX, mouseY), mouseX, mouseY);
            }
        }
        if (frameNow - lastShadow >= 50) {
            lastShadow = frameNow;
            renderer.shadowMap.needsUpdate = true;
        }
        if (QUALITY[quality].post) {
            postFxMat.uniforms.uTime.value = frameNow / 1000;
            postFxMat.uniforms.uExposure.value = renderer.toneMappingExposure;
            renderer.setRenderTarget(postRT);
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            renderer.render(postScene, postCam);
        } else {
            renderer.render(scene, camera);
        }
        // Adaptasi kualitas dari sampel FPS (mode auto saja).
        if (qualityAuto && !disposed) {
            fpsFrames += 1;
            if (frameNow - fpsWindowStart > 2500) {
                const fps = fpsFrames / ((frameNow - fpsWindowStart) / 1000);
                fpsFrames = 0;
                fpsWindowStart = frameNow;
                if (fps < 42 && quality !== 'rendah') {
                    applyQuality(quality === 'tinggi' ? 'sedang' : 'rendah');
                } else if (fps > 58 && quality === 'sedang' && !coarsePointer) {
                    applyQuality('tinggi');
                }
            }
        }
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
        dom.removeEventListener('pointercancel', onPointerCancel);
        dom.removeEventListener('pointerenter', onPointerEnter);
        dom.removeEventListener('pointerleave', onPointerLeave);
        document.removeEventListener('pointerlockchange', onPointerLockChange);
        releaseLock();
        if (weatherTimer) window.clearInterval(weatherTimer);
        disposeReader();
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
        setPose: (x, z, newYaw) => {
            if (exiting || disposed) return;
            keysDown.clear();
            velX = 0;
            velZ = 0;
            resetAnim = null;
            camera.position.x = x;
            camera.position.z = z;
            yaw = newYaw;
            pitch = 0;
        },
        setJoystick: (x, y) => { joyVec.x = x; joyVec.y = y; },
        setFullscreen: (v) => {
            isFullscreenMode = !!v;
            if (isFullscreenMode) requestLock();
            else releaseLock();
        },
        releasePointerLock: () => releaseLock(),
        requestPointerLock: () => requestLock(),
        // React memberi tahu keadaan panel/overlay: terbuka = tahan
        // + lepas lock; tertutup semua = penahan dibersihkan,
        // klik canvas berikutnya mengunci mouse lagi seperti biasa.
        setUiOpen: (open) => {
            if (open) beginUiOpen();
            else uiLockSuppressed = false;
        },
        setRun: (on) => { runToggle = !!on; },
        // Tombol Aksi: sama dengan mengetuk objek di tengah layar.
        interact: () => {
            const rect = dom.getBoundingClientRect();
            dragDist = 0;
            onPointerUp({ pointerType: 'pen', button: 0, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
        },
        hasTarget: () => !!centerPick(),
        setTalkOpen: (open) => {
            talkHold = !!open;
            if (talkHold) releaseLock();
        },
        npcSay,
        npcEnd,
        setQuality: (q) => {
            qualityAuto = q === 'auto';
            fpsFrames = 0;
            fpsWindowStart = performance.now();
            applyQuality(qualityAuto ? autoQuality : q);
        },
        openBook: (book) => openReader(book),
        closeBook: () => closeReader(),
        syncReadingPage: (page, total) => syncReaderPage(page, total),
        shootBall,
        resetBall,
        petCat: () => petCat(true),
        setForcedTime: (h) => { forcedHour = (h == null || Number.isNaN(parseFloat(h))) ? null : parseFloat(h); },
        setWeather: (w) => {
            weatherLocked = true;
            setRaining(w === 'hujan' || w === true);
        },
        getState: () => ({
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z,
            yaw,
            pitch,
            exiting,
            inYard: camera.position.z > 5.55,
            raining,
            hour: currentHour,
            gateOpen: gateOpenCur,
            look: lookedNpc(),
            talkDist: talk ? distTo(npcPos(talk.who)) : 0,
            catDist: distTo(catG.position),
            catPetting: performance.now() < (cat.petUntil || 0),
            catState: cat.state,
            catPets: cat.pets,
            ballState: ballState.mode,
            score: ballState.score,
            streak: ballState.streak,
            best: ballState.best,
            quality,
            pointerLocked,
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            reading: readerState.phase,
            readPage: readerState.page,
            readTotal: readerState.total,
            weatherReal,
            cloudCover,
            weatherCity: WEATHER_CITY.name,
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

/**
 * Mesin suara ambience PROSEDURAL (WebAudio) — tanpa satu pun file
 * audio eksternal. Komponen: pad akor lo-fi pelan + noise vinyl,
 * balik halaman buku sesekali, langkah kaki lembut saat berjalan,
 * desis hujan saat cuaca hujan, dan "swish" saat bola masuk ring.
 * Konteks audio baru dibuat/dinyalakan setelah gestur pengguna
 * pertama (kebijakan autoplay browser).
 */
function createAmbience() {
    let ctx = null;
    let master = null;
    let padFilter = null;
    let rainGain = null;
    let noiseBuf = null;
    let started = false;
    let disposed = false;
    let chordIdx = 0;
    let padNodes = [];
    // Status suspend/resume tab: `hidden` membekukan semua
    // penjadwal; `muted`/`rainOn` diingat agar resume memulihkan
    // keadaan persis seperti sebelum tab disembunyikan (termasuk
    // tetap senyap bila suara dimatikan saat tab tersembunyi).
    let hidden = false;
    let muted = false;
    let rainOn = false;
    let rainLevel = 1; // 1 = di halaman, ~0.22 = di dalam gedung
    let rainTarget = -1;
    const MASTER_LEVEL = 0.9;
    const timers = new Set();
    const later = (fn, ms) => {
        const id = window.setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
        timers.add(id);
        return id;
    };
    const clearTimers = () => {
        timers.forEach((id) => window.clearTimeout(id));
        timers.clear();
    };
    // Matikan lapisan pad yang ada seketika (dipakai saat resume
    // agar pad lama tidak berlapis dengan pad baru).
    const stopPad = () => {
        if (ctx) {
            const now = ctx.currentTime;
            padNodes.forEach((n) => {
                try {
                    n.gain.gain.cancelScheduledValues(now);
                    n.gain.gain.setValueAtTime(0, now);
                    n.osc.stop(now);
                } catch { /* abaikan */ }
                try { n.osc.disconnect(); n.gain.disconnect(); } catch { /* abaikan */ }
            });
        }
        padNodes = [];
    };
    const CHORDS = [
        [130.81, 164.81, 196.0, 246.94], // Cmaj7
        [110.0, 130.81, 164.81, 196.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.63, 329.63], // G6
    ];
    const noiseSource = () => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        return src;
    };
    const playChord = () => {
        if (!ctx || disposed || hidden) return;
        const now = ctx.currentTime;
        padNodes.forEach((n) => {
            try {
                n.gain.gain.cancelScheduledValues(now);
                n.gain.gain.setValueAtTime(n.gain.gain.value, now);
                n.gain.gain.linearRampToValueAtTime(0, now + 3.4);
                n.osc.stop(now + 3.6);
            } catch { /* abaikan */ }
        });
        padNodes = [];
        const freqs = CHORDS[chordIdx % CHORDS.length];
        chordIdx += 1;
        freqs.forEach((f, i) => {
            const osc = ctx.createOscillator();
            osc.type = i === 0 ? 'sine' : 'triangle';
            osc.frequency.value = f;
            osc.detune.value = i % 2 ? 5 : -4;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, now);
            g.gain.linearRampToValueAtTime(i === 0 ? 0.15 : 0.07, now + 2.8);
            osc.connect(g);
            g.connect(padFilter);
            osc.start(now);
            padNodes.push({ osc, gain: g });
        });
        later(playChord, 9000);
    };
    const schedulePageFlip = () => {
        if (hidden || disposed) return;
        later(() => {
            if (hidden || disposed) return;
            api.pageFlip();
            schedulePageFlip();
        }, 20000 + Math.random() * 30000);
    };
    const scheduleCrackle = () => {
        if (hidden || disposed) return;
        later(() => {
            if (ctx && !disposed && !hidden) {
                const src = ctx.createBufferSource();
                src.buffer = noiseBuf;
                const hp = ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.value = 2600;
                const g = ctx.createGain();
                const now = ctx.currentTime;
                g.gain.setValueAtTime(0.012 + Math.random() * 0.02, now);
                g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
                src.connect(hp);
                hp.connect(g);
                g.connect(master);
                src.start(now, Math.random() * 1.5, 0.05);
            }
            scheduleCrackle();
        }, 2500 + Math.random() * 4000);
    };
    const burst = (dur, filterType, f0, f1, peak) => {
        if (!ctx || disposed || hidden) return;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const flt = ctx.createBiquadFilter();
        flt.type = filterType;
        const now = ctx.currentTime;
        flt.frequency.setValueAtTime(f0, now);
        if (f1) flt.frequency.exponentialRampToValueAtTime(f1, now + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(peak, now + dur * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(master);
        src.start(now, Math.random() * 1.2, dur + 0.05);
    };
    // Bunyi satu kali dan lapisan suasana; semua lewat master (ikut mute).
    let loops = null;
    let lifeTimer = null;
    const scene = { outF: 0, clockF: 0, purr: 0, rain: false };
    const live = () => ctx && !disposed && !hidden && !muted && ctx.state === 'running';
    const env = (node, peak, dur, delay, attack = 0.006) => {
        const g = ctx.createGain();
        const t = ctx.currentTime + delay;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        node.connect(g);
        g.connect(master);
        return t;
    };
    const filter = (type, f0, f1, t, dur, q = 0.8) => {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(f0, t);
        f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        return f;
    };
    const hiss = (dur, type, f0, f1, peak, delay = 0) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const f = filter(type, f0, f1, ctx.currentTime + delay, dur);
        src.connect(f);
        const t = env(f, peak, dur, delay);
        src.start(t, Math.random(), dur + 0.05);
    };
    const tone = (f0, f1, dur, peak, delay = 0, type = 'sine', attack = 0.006) => {
        const o = ctx.createOscillator();
        o.type = type;
        const t = env(o, peak, dur, delay, attack);
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        o.start(t);
        o.stop(t + dur + 0.05);
    };
    const SFX = {
        bookPull: () => { hiss(0.16, 'bandpass', 1400, 600, 0.07); tone(120, 70, 0.1, 0.08, 0.1); },
        bookOpen: () => { hiss(0.28, 'bandpass', 700, 1600, 0.08, 0.3); },
        page: () => hiss(0.22, 'bandpass', 950, 420, 0.11),
        bookClose: () => { hiss(0.09, 'lowpass', 1200, 300, 0.09); tone(130, 60, 0.14, 0.14, 0.05); },
        doorOpen: (v) => { hiss(0.04, 'highpass', 2200, 1800, 0.05 * v); tone(190, 150, 0.45, 0.018 * v, 0.08, 'triangle', 0.15); },
        doorClose: (v) => { tone(110, 62, 0.16, 0.13 * v); hiss(0.04, 'highpass', 2000, 1600, 0.045 * v, 0.07); },
        meow: () => { tone(520, 720, 0.18, 0.05, 0, 'triangle', 0.05); tone(720, 430, 0.26, 0.045, 0.16, 'triangle', 0.04); },
        stepStone: () => { hiss(0.05, 'bandpass', 1900, 900, 0.07); tone(150, 90, 0.05, 0.04); },
        stepGrass: () => hiss(0.13, 'highpass', 2400, 1500, 0.035),
        bounce: (v) => { tone(150, 75, 0.14, 0.18 * v); hiss(0.05, 'lowpass', 900, 300, 0.1 * v); },
        rim: () => { tone(620, 600, 0.35, 0.05); tone(933, 910, 0.25, 0.03); },
        board: () => { tone(230, 150, 0.14, 0.09); hiss(0.06, 'lowpass', 1500, 500, 0.08); },
    };
    const lifeTick = () => {
        if (!live()) return;
        if (scene.clockF > 0.02) hiss(0.018, 'bandpass', 3200, 3000, 0.035 * scene.clockF);
        if (!scene.rain && scene.outF > 0.1 && Math.random() < 0.18) {
            const base = 2300 + Math.random() * 1100;
            for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
                tone(base, base * 1.25, 0.08, 0.014 * scene.outF, i * 0.13);
            }
        }
    };
    const makeLoops = () => {
        const layer = (type, freq) => {
            const src = noiseSource();
            const f = ctx.createBiquadFilter();
            f.type = type;
            f.frequency.value = freq;
            const g = ctx.createGain();
            g.gain.value = 0;
            src.connect(f);
            f.connect(g);
            g.connect(master);
            src.start(0, Math.random());
            return g;
        };
        const wind = layer('lowpass', 420);
        const leaves = layer('highpass', 3600);
        const purr = layer('lowpass', 190);
        // Dengkur: amplitudo digetarkan sekitar 25 kali per detik.
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 25;
        const depth = ctx.createGain();
        depth.gain.value = 0;
        lfo.connect(depth);
        depth.connect(purr.gain);
        lfo.start();
        lifeTimer = window.setInterval(lifeTick, 1000);
        return { wind, leaves, purr, depth };
    };
    const api = {
        start() {
            if (disposed) return;
            hidden = typeof document !== 'undefined' && document.hidden;
            if (started) {
                api.resume();
                return;
            }
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                ctx = new AC();
                master = ctx.createGain();
                master.gain.value = MASTER_LEVEL;
                // Pengaman akhir: limiter di ujung rantai master.
                // Ambience normal berada di bawah ambangnya; lonjakan
                // apa pun (mis. bunyi yang terantre) tidak bisa
                // melebihi volume normal ambience.
                const limiter = ctx.createDynamicsCompressor();
                limiter.threshold.value = -16;
                limiter.knee.value = 0;
                limiter.ratio.value = 20;
                limiter.attack.value = 0.002;
                limiter.release.value = 0.2;
                master.connect(limiter);
                limiter.connect(ctx.destination);
                const len = ctx.sampleRate * 2;
                noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
                const d = noiseBuf.getChannelData(0);
                for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
                // Pad lo-fi: akor → lowpass → gain pelan.
                padFilter = ctx.createBiquadFilter();
                padFilter.type = 'lowpass';
                padFilter.frequency.value = 760;
                const padGain = ctx.createGain();
                padGain.gain.value = 0.24;
                padFilter.connect(padGain);
                padGain.connect(master);
                // Noise vinyl sangat halus.
                const vinyl = noiseSource();
                const vinylFlt = ctx.createBiquadFilter();
                vinylFlt.type = 'lowpass';
                vinylFlt.frequency.value = 380;
                const vinylGain = ctx.createGain();
                vinylGain.gain.value = 0.006;
                vinyl.connect(vinylFlt);
                vinylFlt.connect(vinylGain);
                vinylGain.connect(master);
                vinyl.start();
                // Hujan: noise kontinu, gain mengikuti status cuaca.
                const rainSrc = noiseSource();
                const rainFlt = ctx.createBiquadFilter();
                rainFlt.type = 'lowpass';
                rainFlt.frequency.value = 1250;
                rainGain = ctx.createGain();
                rainGain.gain.value = 0;
                rainSrc.connect(rainFlt);
                rainFlt.connect(rainGain);
                rainGain.connect(master);
                rainSrc.start();
                started = true;
                playChord();
                schedulePageFlip();
                scheduleCrackle();
            } catch { /* audio tidak tersedia: diam saja */ }
        },
        setMuted(m) {
            muted = !!m;
            // Saat tab tersembunyi cukup ingat keadaannya; gain
            // master diatur ulang oleh fade-in saat resume.
            if (!ctx || !master || hidden) return;
            const now = ctx.currentTime;
            master.gain.cancelScheduledValues(now);
            master.gain.setValueAtTime(master.gain.value, now);
            master.gain.linearRampToValueAtTime(muted ? 0 : MASTER_LEVEL, now + 0.25);
        },
        setRain(on, level = 1) {
            rainOn = !!on;
            rainLevel = Math.max(0, Math.min(1, level));
            if (!ctx || !rainGain || hidden) return;
            const target = rainOn ? 0.05 * rainLevel : 0;
            if (Math.abs(target - rainTarget) < 0.0015) return;
            rainTarget = target;
            const now = ctx.currentTime;
            rainGain.gain.cancelScheduledValues(now);
            rainGain.gain.setValueAtTime(rainGain.gain.value, now);
            // Fade mengikuti posisi pemain melewati pintu (dipanggil
            // berkala dari polling): halus, bukan potong kasar.
            rainGain.gain.linearRampToValueAtTime(target, now + 0.7);
        },
        pageFlip() { burst(0.22, 'bandpass', 950, 420, 0.13); },
        step(alt) {
            if (!ctx || disposed || hidden) return;
            const src = ctx.createBufferSource();
            src.buffer = noiseBuf;
            src.playbackRate.value = alt ? 0.92 : 1.06;
            const flt = ctx.createBiquadFilter();
            flt.type = 'lowpass';
            flt.frequency.value = 430;
            const g = ctx.createGain();
            const now = ctx.currentTime;
            g.gain.setValueAtTime(0.14, now);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
            src.connect(flt);
            flt.connect(g);
            g.connect(master);
            src.start(now, Math.random() * 1.2, 0.1);
        },
        swish() { burst(0.3, 'bandpass', 2600, 680, 0.22); },
        sfx(name, v = 1) { if (live() && SFX[name]) SFX[name](v); },
        setScene(next) {
            Object.assign(scene, next);
            if (!ctx || disposed || hidden || !started) return;
            if (!loops) loops = makeLoops();
            const t = ctx.currentTime;
            const clear = scene.rain ? 0.25 : 1;
            loops.wind.gain.setTargetAtTime(0.035 * scene.outF * clear, t, 0.4);
            loops.leaves.gain.setTargetAtTime(0.006 * scene.outF * clear, t, 0.4);
            loops.purr.gain.setTargetAtTime(0.09 * scene.purr, t, 0.25);
            loops.depth.gain.setTargetAtTime(0.06 * scene.purr, t, 0.25);
        },
        suspend() {
            // Tab tersembunyi: bekukan SEMUA penjadwal (progresi
            // akor, crackle, balik halaman) bersama konteksnya.
            // Tanpa ini timer setTimeout tetap berjalan sementara
            // ctx.currentTime membeku, sehingga puluhan bunyi
            // one-shot terantre di titik waktu audio yang sama
            // dan meledak serentak saat tab kembali terlihat.
            hidden = true;
            clearTimers();
            if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
        },
        resume() {
            if (!ctx || !master || disposed) return;
            if (typeof document !== 'undefined' && document.hidden) return;
            // Sudah jalan normal (mis. dipanggil tiap gestur):
            // jangan fade/restart apa pun.
            if (ctx.state === 'running' && !hidden) return;
            hidden = false;
            clearTimers();
            stopPad();
            const now = ctx.currentTime;
            // Fade-in halus dari 0 selama 1 dtk (otomasi dipasang
            // sebelum resume, jadi ramp mulai tepat saat konteks
            // jalan lagi). Sisa bunyi lama yang masih terjadwal
            // di titik beku ikut teredam, bukan meledak. Bila
            // suara sedang dimatikan, targetnya tetap 0.
            master.gain.cancelScheduledValues(now);
            master.gain.setValueAtTime(0, now);
            master.gain.linearRampToValueAtTime(muted ? 0 : MASTER_LEVEL, now + 1.0);
            if (rainGain) {
                rainGain.gain.cancelScheduledValues(now);
                rainGain.gain.setValueAtTime(rainGain.gain.value, now);
                rainTarget = rainOn ? 0.05 * rainLevel : 0;
                rainGain.gain.linearRampToValueAtTime(rainTarget, now + 1.4);
            }
            if (ctx.state !== 'running') ctx.resume().catch(() => {});
            // Penjadwal mulai ulang dari keadaan bersih: satu
            // lapisan pad saja, crackle & balik halaman segar.
            playChord();
            schedulePageFlip();
            scheduleCrackle();
        },
        dispose() {
            disposed = true;
            hidden = false;
            clearTimers();
            window.clearInterval(lifeTimer);
            loops = null;
            if (ctx) ctx.close().catch(() => {});
            ctx = null;
            started = false;
        },
    };
    return api;
}

/** Kerangka panel overlay di dalam pengalaman 3D (di atas canvas,
    tetap di dalam elemen layar penuh bila sedang fullscreen). */
// ================================================================
// BacaDiRuang — transplantasi pembaca overlay jalur v6->v7.1.
// Buku terbuka sebagai overlay DOM/CSS di atas ruangan: sampul
// membuka beranimasi, halaman PDF asli dirender pdf.js per halaman
// (malas, hanya sekitar halaman aktif), pindah halaman memakai
// animasi lembar berbalik CSS 3D. Karena overlay, bentangan tidak
// pernah beririsan geometri rak/dinding dari posisi berdiri mana
// pun — mekanisme inilah yang kemarin aman, menggantikan pembaca
// mesh 3D yang berulang kali menembus rak.
// Adaptasi dari versi v7.1: mulai dari progres terakhir
// (book.start_page), progres tersinkron endpoint reader lama,
// pesan gagal + tombol Coba lagi, klik halaman kiri/kanan untuk
// membalik, dan pratinjau tamu tanpa pdf_url (isi terkunci tidak
// pernah dimuat).
// ================================================================
function BacaDiRuang({ onFlip, book, guest, onClose, onProgress, onNavigate, loginUrl, detailUrl }) {
    const [phase, setPhase] = useState('cover'); // cover -> open -> closing
    // Layar sentuh: satu halaman utuh, bisa dicubit untuk zoom.
    const LAND = '(pointer: coarse)';
    const [phoneLand, setPhoneLand] = useState(() => window.matchMedia(LAND).matches);
    const [wide, setSpread] = useState(() => window.innerWidth >= 820);
    const spread = wide && !phoneLand;
    const scrollRef = useRef(null);
    const gestureRef = useRef(null);
    const [page, setPage] = useState(() => {
        const start = Math.max(1, book.start_page || 1);
        return start % 2 === 0 ? start - 1 : start;
    });
    const [total, setTotal] = useState(book.page_count || 0);
    const [zoom, setZoom] = useState(1);
    const [status, setStatus] = useState(book.pdf_url ? 'loading' : 'preview');
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [flip, setFlip] = useState(null); // {dir, from, to}
    const [images, setImages] = useState({});
    const docRef = useRef(null);
    const cacheRef = useRef(new Map());
    const touchRef = useRef(null);
    const step = spread ? 2 : 1;

    useEffect(() => {
        const onResize = () => setSpread(window.innerWidth >= 820);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const mq = window.matchMedia(LAND);
        const onChange = () => { setPhoneLand(mq.matches); setZoom(1); };
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    // Mode bentangan: halaman kiri selalu ganjil.
    useEffect(() => {
        if (spread && page % 2 === 0) setPage(page - 1);
    }, [spread, page]);

    const renderPage = useCallback(async (n, z = zoom) => {
        const doc = docRef.current;
        if (!doc || n < 1 || n > doc.numPages) return null;
        const key = phoneLand ? `${n}@land` : `${n}@${z}`;
        if (cacheRef.current.has(key)) return cacheRef.current.get(key);
        const pdfPage = await doc.getPage(n);
        const base = pdfPage.getViewport({ scale: 1 });
        const targetW = phoneLand ? 1500 : (spread ? 560 : 640) * z;
        const viewport = pdfPage.getViewport({ scale: targetW / base.width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        const url = canvas.toDataURL('image/jpeg', 0.86);
        cacheRef.current.set(key, url);
        if (cacheRef.current.size > 14) {
            cacheRef.current.delete(cacheRef.current.keys().next().value);
        }
        return url;
    }, [spread, zoom, phoneLand]);

    const ensurePages = useCallback(async (center, z = zoom) => {
        const wanted = [center, center + 1, center - 1, center + 2].filter((n) => n >= 1);
        const got = {};
        for (const n of wanted) {
            const url = await renderPage(n, z);
            if (url) got[n] = url;
        }
        setImages((prev) => ({ ...prev, ...got }));
    }, [renderPage, zoom]);

    useEffect(() => {
        const t = window.setTimeout(() => setPhase('open'), 650);
        return () => window.clearTimeout(t);
    }, []);

    useEffect(() => {
        if (!book.pdf_url) return undefined;
        let cancelled = false;
        setStatus('loading');
        setError(null);
        (async () => {
            try {
                const pdfjsLib = await import('pdfjs-dist');
                const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
                pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
                const doc = await pdfjsLib.getDocument(book.pdf_url).promise;
                if (cancelled) { doc.destroy(); return; }
                docRef.current = doc;
                setTotal(doc.numPages);
                setStatus('ready');
                setPage((p) => {
                    const clamped = Math.max(1, Math.min(p, doc.numPages));
                    return spread && clamped % 2 === 0 ? Math.max(1, clamped - 1) : clamped;
                });
            } catch (e) {
                if (!cancelled) {
                    setStatus('error');
                    setError('Gagal memuat isi — coba lagi, atau buka lewat halaman detail.');
                }
            }
        })();
        return () => {
            cancelled = true;
            if (docRef.current) docRef.current.destroy();
            docRef.current = null;
            cacheRef.current.clear();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [book.pdf_url, attempt]);

    useEffect(() => {
        if (status === 'ready') ensurePages(page, zoom);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status, page, zoom, phoneLand]);

    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTo(0, 0);
    }, [page]);

    // Progres sinkron dengan halaman Reader (endpoint lama dipakai
    // ulang oleh induk): simpan halaman terjauh yang terlihat.
    useEffect(() => {
        if (status === 'ready' && total > 0 && onProgress) {
            onProgress(Math.min(page + step - 1, total), total);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status, page, total]);

    const goTo = useCallback((next, dir) => {
        if (flip || status !== 'ready') return;
        const clamped = Math.max(1, Math.min(next, total || 1));
        if (clamped === page) return;
        if (onFlip) onFlip();
        setFlip({ dir, from: page, to: clamped });
        ensurePages(clamped);
        window.setTimeout(() => {
            setPage(clamped);
            setFlip(null);
        }, 620);
    }, [flip, status, total, page, ensurePages]);

    const next = useCallback(() => goTo(page + step, 'next'), [goTo, page, step]);
    const prev = useCallback(() => goTo(page - step, 'prev'), [goTo, page, step]);
    const close = useCallback(() => {
        setPhase('closing');
        window.setTimeout(onClose, 420);
    }, [onClose]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape' || e.key === 'q' || e.key === 'Q') close();
            else if (e.key === 'ArrowRight' || e.key === 'PageDown') next();
            else if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [close, next, prev]);

    const fingerGap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onLandStart = (e) => {
        const t = e.touches;
        gestureRef.current = t.length === 2
            ? { gap: fingerGap(t), zoom }
            : { x: t[0].clientX, y: t[0].clientY };
    };
    const onLandMove = (e) => {
        const g = gestureRef.current;
        if (g && g.gap && e.touches.length === 2) {
            setZoom(Math.max(1, Math.min(4, +(g.zoom * (fingerGap(e.touches) / g.gap)).toFixed(2))));
        }
    };
    const onLandEnd = (e) => {
        const g = gestureRef.current;
        if (!g || g.gap) return;
        gestureRef.current = null;
        const dx = e.changedTouches[0].clientX - g.x;
        const dy = e.changedTouches[0].clientY - g.y;
        if (zoom <= 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)();
    };

    const pageImg = (n, label) => (
        images[n]
            ? <img src={images[n]} alt={label} className="h-full w-full object-contain" draggable={false} />
            : (
                <div className="flex h-full w-full items-center justify-center bg-[#f7f1e3] text-sm text-neutral-500">
                    {status === 'loading' ? 'Memuat halaman…' : `Halaman ${n}`}
                </div>
            )
    );

    if (phoneLand && status === 'ready') {
        // Tegak: judul, halaman, tombol. Miring: halaman di kiri, tombol di kanan.
        const pill = 'h-10 min-w-10 rounded-full bg-white/15 px-3 text-sm font-bold disabled:opacity-40';
        return (
            <div role="dialog" aria-label={`Membaca ${book.title}`} data-testid="baca-di-ruang" className="absolute inset-0 z-40 flex flex-col gap-2 bg-[#171210] p-2 text-white landscape:grid landscape:grid-cols-[minmax(0,1fr)_9rem] landscape:grid-rows-[auto_minmax(0,1fr)]">
                <div className="flex items-start justify-between gap-3 landscape:col-start-2 landscape:row-start-1 landscape:flex-col">
                    <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-bold leading-snug landscape:line-clamp-4">{book.title}</p>
                        <p className="truncate text-xs text-white/70">{book.author || 'Penulis tidak diketahui'}</p>
                    </div>
                    <button type="button" onClick={close} className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-black landscape:order-first landscape:w-full">Tutup</button>
                </div>
                <div
                    ref={scrollRef}
                    className="flex min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain landscape:col-start-1 landscape:row-span-2 landscape:row-start-1"
                    style={{ touchAction: 'pan-x pan-y' }}
                    onTouchStart={onLandStart}
                    onTouchMove={onLandMove}
                    onTouchEnd={onLandEnd}
                >
                    {images[page]
                        ? <img src={images[page]} alt={`Halaman ${page}`} className="m-auto shrink-0 bg-white" style={{ maxWidth: `${zoom * 100}%`, maxHeight: `${zoom * 100}%` }} draggable={false} />
                        : <p className="m-auto text-sm">Memuat halaman…</p>}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 landscape:col-start-2 landscape:row-start-2 landscape:content-end">
                    <button type="button" aria-label="Halaman sebelumnya" onClick={prev} disabled={page <= 1} className={pill}>←</button>
                    <span className="whitespace-nowrap text-center text-sm">{page} / {total}</span>
                    <button type="button" aria-label="Halaman berikutnya" onClick={next} disabled={page >= total} className={pill}>→</button>
                    <button type="button" aria-label="Perkecil" onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))} disabled={zoom <= 1} className={pill}>−</button>
                    <span className="w-10 text-center text-xs">{Math.round(zoom * 100)}%</span>
                    <button type="button" aria-label="Perbesar" onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(2)))} disabled={zoom >= 4} className={pill}>+</button>
                </div>
            </div>
        );
    }

    return (
        <div
            role="dialog"
            aria-label={`Membaca ${book.title}`}
            data-testid="baca-di-ruang"
            className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-6"
            onTouchStart={(e) => { touchRef.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
                if (touchRef.current == null || zoom > 1) return;
                const dx = e.changedTouches[0].clientX - touchRef.current;
                touchRef.current = null;
                if (dx < -45) next();
                else if (dx > 45) prev();
            }}
        >
            <style>{`
                @keyframes bdr-cover { from { transform: rotateY(0deg); } to { transform: rotateY(-158deg); } }
                @keyframes bdr-flip-next { from { transform: rotateY(0deg); } to { transform: rotateY(-180deg); } }
                @keyframes bdr-flip-prev { from { transform: rotateY(-180deg); } to { transform: rotateY(0deg); } }
                @keyframes bdr-in { from { opacity: 0; transform: translateY(26px) scale(.94); } to { opacity: 1; transform: none; } }
                .bdr-book { animation: bdr-in .45s ease both; perspective: 1600px; }
                .bdr-cover-leaf { transform-origin: left center; transform-style: preserve-3d; backface-visibility: hidden; }
                .bdr-cover-open { animation: bdr-cover .85s cubic-bezier(.4,.1,.3,1) both; }
                .bdr-leaf { transform-origin: left center; transform-style: preserve-3d; backface-visibility: hidden; }
                .bdr-leaf-next { animation: bdr-flip-next .62s cubic-bezier(.4,.1,.3,1) both; }
                .bdr-leaf-prev { animation: bdr-flip-prev .62s cubic-bezier(.4,.1,.3,1) both; }
            `}</style>

            <div className="mb-2 flex w-full max-w-5xl items-center justify-between gap-3 text-white sm:mb-3">
                <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-bold leading-snug sm:text-base">{book.title}</p>
                    <p className="truncate text-xs text-white/70">{book.author || 'Penulis tidak diketahui'}</p>
                </div>
                <button type="button" onClick={close} className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-black transition hover:bg-red-600 hover:text-white">
                    Tutup<span className="hidden sm:inline"> · kembali ke ruangan</span>
                </button>
            </div>

            <div
                className={`bdr-book relative flex min-h-0 w-full max-w-5xl flex-1 ${zoom > 1 ? 'items-start justify-start overflow-auto' : 'items-stretch justify-center'}`}
                style={{ maxHeight: '72vh', opacity: phase === 'closing' ? 0 : 1, transition: 'opacity .4s' }}
            >
                {status === 'preview' || status === 'error' ? (
                    <div className="relative flex w-full max-w-3xl overflow-hidden rounded-r-xl rounded-l-sm bg-[#f7f1e3] shadow-2xl">
                        <div className="relative hidden w-2/5 shrink-0 sm:block">
                            {book.cover_url
                                ? <img src={book.cover_url} alt={`Sampul ${book.title}`} className="h-full w-full object-cover" />
                                : <div className="flex h-full items-center justify-center bg-red-700 p-6 text-center font-bold text-white">{book.title}</div>}
                            <div className={`bdr-cover-leaf absolute inset-0 bg-gradient-to-r from-black/35 via-transparent to-transparent ${phase === 'open' ? 'bdr-cover-open' : ''}`} />
                        </div>
                        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-5 text-neutral-800 sm:p-7">
                            <h3 className="text-xl font-extrabold">{book.title}</h3>
                            <p className="text-sm text-neutral-500">{book.author || ''}{book.page_count ? ` · ${book.page_count} halaman` : ''}</p>
                            {status === 'error' ? (
                                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>
                            ) : (
                                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                                    {guest
                                        ? 'Pratinjau sampul — masuk untuk membaca isi lengkapnya langsung di Ruang 3D.'
                                        : 'Berkas isi bacaan belum tersedia untuk judul ini.'}
                                </p>
                            )}
                            <div className="mt-auto flex flex-wrap gap-2">
                                {status === 'error' && (
                                    <button type="button" onClick={() => setAttempt((a) => a + 1)} className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700">
                                        Coba lagi
                                    </button>
                                )}
                                {guest && loginUrl && (
                                    <button type="button" onClick={() => onNavigate(loginUrl)} className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700">
                                        Masuk untuk membaca
                                    </button>
                                )}
                                {detailUrl && (
                                    <button type="button" onClick={() => onNavigate(detailUrl)} className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-bold transition hover:bg-neutral-100">
                                        Lihat detail
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="relative m-auto flex h-full w-full max-w-4xl shrink-0 justify-center" style={{ perspective: '1600px', width: `${zoom * 100}%`, height: `${zoom * 100}%`, maxWidth: `${zoom * 56}rem` }}>
                        {/* sampul membuka */}
                        {phase === 'cover' && (
                            <div className="absolute inset-y-0 left-1/2 z-20 w-1/2 max-w-md -translate-x-1/2 sm:left-auto sm:right-1/2 sm:translate-x-0">
                                <div className="bdr-cover-leaf bdr-cover-open h-full w-full overflow-hidden rounded-r-lg shadow-2xl">
                                    {book.cover_url
                                        ? <img src={book.cover_url} alt="" className="h-full w-full object-cover" />
                                        : <div className="flex h-full items-center justify-center bg-red-700 p-6 text-center font-bold text-white">{book.title}</div>}
                                </div>
                            </div>
                        )}
                        <div className="relative flex h-full w-full overflow-hidden rounded-md bg-[#f7f1e3] shadow-2xl">
                            {spread && (
                                <div
                                    className="relative h-full w-1/2 cursor-pointer border-r border-neutral-300/70"
                                    onClick={prev}
                                    title="Halaman sebelumnya"
                                >
                                    {pageImg(flip && flip.dir === 'prev' ? flip.to : page, `Halaman ${page}`)}
                                </div>
                            )}
                            <div
                                className={`relative h-full cursor-pointer ${spread ? 'w-1/2' : 'w-full'}`}
                                onClick={next}
                                title="Halaman berikutnya"
                            >
                                {pageImg(
                                    flip ? (flip.dir === 'next' ? flip.to + (spread ? 1 : 0) : page + 1) : page + (spread ? 1 : 0),
                                    `Halaman ${page + (spread ? 1 : 0)}`,
                                )}
                                {flip && (
                                    <div className={`bdr-leaf absolute inset-0 z-10 bg-[#f7f1e3] shadow-xl ${flip.dir === 'next' ? 'bdr-leaf-next' : 'bdr-leaf-prev'}`}>
                                        {pageImg(flip.dir === 'next' ? flip.from + (spread ? 1 : 0) : flip.to + (spread ? 1 : 0), 'Halaman berbalik')}
                                    </div>
                                )}
                            </div>
                            {spread && <div className="pointer-events-none absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gradient-to-r from-transparent via-black/15 to-transparent" />}
                        </div>
                    </div>
                )}
            </div>

            {status === 'ready' && (
                <div className="mt-2 flex items-center justify-center gap-1.5 text-white sm:mt-3 sm:gap-2">
                    <button type="button" onClick={prev} disabled={page <= 1 || !!flip} className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold backdrop-blur transition enabled:hover:bg-white/25 disabled:opacity-40">←<span className="hidden sm:inline"> Sebelumnya</span></button>
                    <span className="whitespace-nowrap rounded-full bg-black/50 px-3 py-2 text-sm" aria-live="polite">
                        <span className="hidden sm:inline">Halaman </span>{page}{spread && page + 1 <= total ? `–${page + 1}` : ''} / {total}
                    </span>
                    <button type="button" onClick={next} disabled={page + step > total || !!flip} className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold transition enabled:hover:bg-red-700 disabled:opacity-40"><span className="hidden sm:inline">Berikutnya </span>→</button>
                    <button type="button" aria-label="Perkecil" onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.2).toFixed(2)))} className="rounded-full bg-white/15 px-3 py-2 text-sm font-bold">−</button>
                    <span className="text-xs">{Math.round(zoom * 100)}%</span>
                    <button type="button" aria-label="Perbesar" onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(2)))} className="rounded-full bg-white/15 px-3 py-2 text-sm font-bold">+</button>
                </div>
            )}
            {status === 'loading' && (
                <p className="mt-3 rounded-full bg-black/50 px-4 py-2 text-sm text-white">Memuat halaman PDF…</p>
            )}
            <p className="mt-2 text-center text-xs text-white/60 landscape:max-sm:hidden [@media(pointer:coarse)_and_(orientation:landscape)]:hidden">
                {window.matchMedia('(pointer: coarse)').matches ? 'Ketuk atau geser untuk pindah halaman' : 'Klik halaman / geser / tombol panah untuk pindah halaman · Esc untuk tutup'}
            </p>
        </div>
    );
}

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

export default function Index({ shelfBooks = [], featuredBooks = [], allBooks = [], totalBooks = 0, authorPanel = null, myShelf = null, articles = [], zines = [], zineDisplay = [], articleDisplay = [] }) {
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
    // Panel di dalam 3D: null | 'catalog' | 'author' | 'shelf' |
    // 'painting' | 'zines' | 'articles' | 'librarian'
    const [panel, setPanel] = useState(null);
    const [paintingId, setPaintingId] = useState('mona');
    // Rekomendasi acak dari pustakawan (diundi dari katalog nyata).
    const [catalogQuery, setCatalogQuery] = useState('');
    const [zineQuery, setZineQuery] = useState('');
    const [articleQuery, setArticleQuery] = useState('');
    const exitCompleteRef = useRef(() => {});
    const hintTimer = useRef(null);
    // Status UI yang dibaca mesin gerak 3D (guard input): panel terbuka
    // atau layar loading tampil = WASD/joystick diblokir supaya mengetik
    // di form panel tidak ikut menggerakkan kamera.
    const uiRef = useRef({ panelOpen: false, loading: true });
    const [isTouch, setIsTouch] = useState(false);
    // Buku yang sedang dibaca di overlay BacaDiRuang + status pointer-lock.
    const [reading, setReading] = useState(null);
    const readingRef = useRef(null);
    const [pointerLocked, setPointerLocked] = useState(false);
    const saveTimerRef = useRef(null);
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
    // Parameter uji/debug tampilan lokal: ?jam=20 memaksa fase waktu,
    // ?cuaca=hujan|cerah memaksa cuaca (hanya memengaruhi klien ini).
    const debugRef = useRef(null);
    if (!debugRef.current) {
        const p = new URLSearchParams(window.location.search);
        debugRef.current = { jam: p.get('jam'), cuaca: p.get('cuaca'), grafis: p.get('grafis') };
        if (!debugRef.current.grafis) {
            try { debugRef.current.grafis = window.localStorage.getItem('ruang3d-grafis'); } catch { /* penyimpanan diblokir */ }
        }
    }
    const dataRef = useRef({ shelfBooks, featuredBooks, zineDisplay, articleDisplay, urls, debug: debugRef.current });
    dataRef.current = { shelfBooks, featuredBooks, zineDisplay, articleDisplay, urls, debug: debugRef.current };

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
                    // Klik buku di ruangan -> overlay BacaDiRuang.
                    // Admin tidak membaca: overlay tidak dibuka untuk
                    // akun admin (pdf_url juga tidak dikirim server).
                    onOpenBook: (book) => {
                        if (auth.user?.role === 'admin') return;
                        readingRef.current = book;
                        setPanel(null);
                        setReading(book);
                    },
                    onCloseBook: () => {
                        readingRef.current = null;
                        setReading(null);
                    },
                    onPointerLock: (locked) => setPointerLocked(locked),
                    onOpenCatalog: () => setPanel('catalog'),
                    onOpenZines: () => setPanel('zines'),
                    onOpenArticles: () => setPanel('articles'),
                    onOpenAuthor: () => setPanel('author'),
                    onOpenShelf: () => setPanel('shelf'),
                    onOpenPainting: (id) => { setPaintingId(id); setPanel('painting'); },
                    onOpenLibrarian: () => talkRef.current('librarian'),
                    onTalk: (who) => talkRef.current(who),
                    onSfx: (name, v) => { if (audioRef.current) audioRef.current.sfx(name, v); },
                    onCatPet: () => { if (audioRef.current) audioRef.current.sfx('meow'); },
                    onGoal: () => { if (audioRef.current) audioRef.current.swish(); },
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
        uiRef.current = { panelOpen: panel !== null || reading !== null, loading: overlay !== 'gone' };
        if (roomRef.current) {
            if (panel !== null || reading !== null) {
                roomRef.current.setJoystick(0, 0);
                // Panel & overlay baca butuh kursor terlihat: tahan
                // + lepas pointer lock di mesin. Penahan sinkron di
                // mesin (beginUiOpen saat klik pembuka) yang menutup
                // balapan grant async; effect ini pengaman kedua.
                if (roomRef.current.setUiOpen) roomRef.current.setUiOpen(true);
                else if (roomRef.current.releasePointerLock) roomRef.current.releasePointerLock();
            } else if (roomRef.current.setUiOpen) {
                // Semua panel/overlay tertutup: bersihkan penahan,
                // klik canvas berikutnya mengunci mouse lagi.
                roomRef.current.setUiOpen(false);
            }
        }
    }, [panel, overlay, reading]);
    // Fullscreen desktop = pointer lock mouse-look; keluar = lepas.
    useEffect(() => {
        if (roomRef.current && roomRef.current.setFullscreen) {
            roomRef.current.setFullscreen(immersive);
        }
    }, [immersive]);

    // Deteksi perangkat sentuh untuk joystick virtual & teks petunjuk.
    useEffect(() => {
        const mq = window.matchMedia('(pointer: coarse)');
        const update = () => setIsTouch(mq.matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
        update();
        if (mq.addEventListener) mq.addEventListener('change', update);
        return () => { if (mq.removeEventListener) mq.removeEventListener('change', update); };
    }, []);

    // ---------- Suara ambience prosedural (WebAudio) ----------
    const audioRef = useRef(null);
    const soundOnRef = useRef(true);
    const [soundOn, setSoundOn] = useState(true);
    const [graphics, setGraphics] = useState(() => (
        ['rendah', 'sedang', 'tinggi'].includes(debugRef.current.grafis) ? debugRef.current.grafis : 'auto'
    ));
    const changeGraphics = (e) => {
        const q = e.target.value;
        e.target.blur(); // tombol panah kembali dipakai untuk berjalan
        setGraphics(q);
        debugRef.current.grafis = q;
        try { window.localStorage.setItem('ruang3d-grafis', q); } catch { /* penyimpanan diblokir */ }
        if (roomRef.current) roomRef.current.setQuality(q);
    };
    const graphicsSelect = (className, short = false) => (
        <select value={graphics} onChange={changeGraphics} aria-label="Kualitas grafik" className={className}>
            <option value="auto">{short ? '' : 'Grafik: '}Otomatis</option>
            <option value="rendah">{short ? '' : 'Grafik: '}Rendah</option>
            <option value="sedang">{short ? '' : 'Grafik: '}Sedang</option>
            <option value="tinggi">{short ? '' : 'Grafik: '}Tinggi</option>
        </select>
    );
    const ensureAudio = () => {
        if (!audioRef.current) {
            audioRef.current = createAmbience();
            audioRef.current.start();
            audioRef.current.setMuted(!soundOnRef.current);
        } else {
            audioRef.current.resume();
        }
    };
    // Audio hanya boleh mulai setelah interaksi pertama pengguna.
    useEffect(() => {
        const kick = () => ensureAudio();
        window.addEventListener('pointerdown', kick);
        window.addEventListener('keydown', kick);
        return () => {
            window.removeEventListener('pointerdown', kick);
            window.removeEventListener('keydown', kick);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // Tab tidak aktif → ambience berhenti; kembali aktif → lanjut.
    useEffect(() => {
        const onVis = () => {
            if (!audioRef.current) return;
            if (document.hidden) audioRef.current.suspend();
            else audioRef.current.resume();
        };
        document.addEventListener('visibilitychange', onVis);
        return () => document.removeEventListener('visibilitychange', onVis);
    }, []);
    useEffect(() => () => { if (audioRef.current) audioRef.current.dispose(); }, []);
    const toggleSound = () => {
        const next = !soundOn;
        setSoundOn(next);
        soundOnRef.current = next;
        ensureAudio();
        if (audioRef.current) audioRef.current.setMuted(!next);
    };

    // ---------- Obrolan singkat dengan NPC ----------
    const [hasTarget, setHasTarget] = useState(false);
    const [running, setRunning] = useState(false);
    const [dialog, setDialog] = useState(null); // { who, choices, book }
    const [prompt, setPrompt] = useState(null);
    const dialogRef = useRef(null);
    dialogRef.current = dialog;
    const talkRef = useRef(() => {});
    const lastTalkRef = useRef({});
    const talkTimer = useRef(null);
    const NPC_NAMES = { librarian: 'Pustakawan', walker: 'Pengunjung', reader: 'Pembaca' };
    // relock hanya true bila dipanggil dari klik/tombol pengguna.
    const releaseTalk = (relock) => {
        const room = roomRef.current;
        if (!room || !room.setTalkOpen) return;
        room.setTalkOpen(false);
        if (relock) room.requestPointerLock();
    };
    const endTalk = (relock = false) => {
        window.clearTimeout(talkTimer.current);
        dialogRef.current = null;
        setDialog(null);
        if (roomRef.current && roomRef.current.npcEnd) roomRef.current.npcEnd();
        releaseTalk(relock);
    };
    const say = (who, text, choices = [], extra = {}) => {
        const room = roomRef.current;
        if (!room || !room.npcSay) return;
        window.clearTimeout(talkTimer.current);
        room.npcSay(who, text, extra.point);
        // Masih ada pilihan: tahan kursor. Kalimat penutup: kembalikan
        // kontrol (dialogRef terisi = berasal dari jawaban pemain).
        if (choices.length) room.setTalkOpen(true);
        else releaseTalk(!!dialogRef.current);
        setDialog({ who, text, choices, ...extra });
        talkTimer.current = window.setTimeout(endTalk, choices.length ? 30000 : 4500);
    };
    // Genre memakai kategori asli; "ringan/mikir" memakai jumlah halaman.
    const genreCounts = {};
    allBooks.filter((b) => b.type === 'book').forEach((b) => (b.categories || []).forEach((c) => {
        genreCounts[c] = (genreCounts[c] || 0) + 1;
    }));
    const genres = Object.keys(genreCounts).sort((x, y) => genreCounts[y] - genreCounts[x] || x.localeCompare(y)).slice(0, 8);
    const askGenre = () => say('librarian', 'Mau genre apa?', genres.map((g) => ({ label: g, pick: () => recommend({ genre: g }) })));
    const recommend = (mood, previous) => {
        const sized = allBooks.filter((b) => b.page_count > 0).sort((x, y) => x.page_count - y.page_count);
        const third = Math.ceil(sized.length / 3);
        let pool = allBooks;
        let line = 'Coba yang ini.';
        if (mood.genre) {
            pool = allBooks.filter((b) => b.type === 'book' && (b.categories || []).includes(mood.genre));
            line = pool.length > 1 ? 'Coba yang ini.' : 'Di genre ini baru ada satu.';
        } else if (mood !== 'bebas' && sized.length >= 3) {
            pool = mood === 'ringan' ? sized.slice(0, third) : sized.slice(-third);
            line = mood === 'ringan' ? 'Ini halamannya tidak banyak.' : 'Ini lebih tebal, nikmati pelan-pelan.';
        }
        const others = pool.filter((b) => !previous || b.slug !== previous.slug);
        const book = (others.length ? others : pool)[Math.floor(Math.random() * (others.length || pool.length))];
        if (!book) { say('librarian', 'Maaf, katalognya masih kosong.'); return; }
        say('librarian', line, [
            { label: 'Buka Buku', pick: () => { endTalk(); openBook3D(book); } },
            { label: 'Rekomendasi Lain', pick: () => recommend(mood, book) },
            { label: 'Nanti Saja', pick: () => say('librarian', 'Baik. Saya di sini kalau perlu.') },
            ...(genres.length ? [{ label: 'Ganti Genre', pick: askGenre }] : []),
        ], { book });
    };
    talkRef.current = (who) => {
        if (dialogRef.current && dialogRef.current.who === who) return;
        const again = Date.now() - (lastTalkRef.current[who] || 0) < 60000;
        lastTalkRef.current[who] = Date.now();
        const state = roomRef.current && roomRef.current.getState ? roomRef.current.getState() : {};
        if (who === 'librarian') {
            say(who, again ? 'Ya? Mau cari yang lain?' : 'Halo, lagi pengen bacaan yang seperti apa?', [
                { label: 'Yang ringan saja', pick: () => recommend('ringan') },
                { label: 'Yang bikin mikir', pick: () => recommend('mikir') },
                { label: 'Terserah, pilihkan saja', pick: () => recommend('bebas') },
                ...(genres.length ? [{ label: 'Pilih genre', pick: askGenre }] : []),
            ]);
            return;
        }
        if (who === 'reader') {
            say(who, again ? 'Sebentar lagi, ya…' : 'Sstt… bab ini lagi seru-serunya.', [
                { label: 'Maaf, lanjutkan', pick: () => say(who, 'Tidak apa-apa.') },
            ]);
            return;
        }
        const h = state.hour ?? 12;
        const time = h < 4 || h >= 18 ? 'malam' : h < 11 ? 'pagi' : h < 15 ? 'siang' : 'sore';
        const hello = state.raining ? `Hujan ${time} begini enaknya baca.`
            : time === 'malam' ? 'Masih betah malam-malam, ya?' : `Selamat ${time}. Lagi lihat-lihat?`;
        const show = (text, point) => () => say(who, text, [{ label: 'Terima kasih', pick: () => say(who, 'Sama-sama.') }], { point });
        say(who, again ? 'Eh, ketemu lagi.' : hello, [
            {
                label: 'Boleh tanya arah?',
                pick: () => say(who, 'Mau ke mana?', [
                    { label: 'Ruang Artikel / Zine', pick: show('Zine di pintu barat, Artikel di pintu timur.', { x: -6.5, z: -4.3 }) },
                    { label: 'Meja Penulis / halaman', pick: show('Di selatan: Meja Penulis, Rak Saya, pintu halaman.', { x: 0, z: 5 }) },
                ]),
            },
            { label: 'Sampai nanti', pick: () => say(who, 'Selamat membaca.') },
        ]);
    };
    useEffect(() => { if (panel || reading) endTalk(); }, [panel, reading]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => window.clearTimeout(talkTimer.current), []);
    useEffect(() => {
        if (!dialog) return undefined;
        const onKey = (e) => {
            if (e.repeat) return;
            const choice = dialog.choices[Number(e.key) - 1];
            if (e.key !== 'Escape' && !choice) return;
            e.preventDefault();
            e.stopPropagation();
            if (choice) choice.pick();
            else endTalk(false); // Esc bukan gestur sah untuk mengunci mouse
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [dialog]); // eslint-disable-line react-hooks/exhaustive-deps

    // Polling ringan status 3D: langkah kaki mengikuti gerak pemain,
    // gain hujan mengikuti cuaca, dan chip skor halaman diperbarui.
    const [yardUi, setYardUi] = useState({ inYard: false, ballHeld: false, score: 0, best: 0 });
    const pollRef = useRef({ x: 0, z: 0, acc: 0, alt: false, init: false });
    useEffect(() => {
        if (failed) return undefined;
        const id = window.setInterval(() => {
            const api = roomRef.current;
            if (!api || !api.getState) return;
            const s = api.getState();
            const a = audioRef.current;
            const pr = pollRef.current;
            if (pr.init && a && !s.exiting) {
                pr.acc += Math.hypot(s.x - pr.x, s.z - pr.z);
                if (pr.acc > 1.7) {
                    pr.acc = 0;
                    pr.alt = !pr.alt;
                    const court = s.x < -1.6 && s.z > 8 && s.z < 16;
                    if (s.z < 5.05) a.step(pr.alt);
                    else a.sfx(Math.abs(s.x) < 1.2 || court ? 'stepStone' : 'stepGrass');
                }
            }
            pr.x = s.x;
            pr.z = s.z;
            pr.init = true;
            if (a) {
                // Di dalam gedung desis hujan jauh lebih pelan;
                // transisi halus di sekitar ambang pintu (z 4.7..5.8).
                const outF = Math.max(0, Math.min(1, (s.z - 4.7) / 1.1));
                a.setRain(!!s.raining, 0.22 + 0.78 * outF);
            }
            if (a) {
                const clockD = Math.hypot(s.x - 5.65, s.z + 4.92);
                a.setScene({
                    outF: Math.max(0, Math.min(1, (s.z - 4.7) / 1.1)),
                    clockF: s.z < 5 && Math.abs(s.x) < 6.5 ? Math.max(0, 1 - clockD / 10) : 0,
                    purr: s.catPetting ? 1 : Math.max(0, 1 - s.catDist / 2.4),
                    rain: !!s.raining,
                });
            }
            setPrompt(dialogRef.current ? null : s.look);
            const room = roomRef.current;
            if (room && room.hasTarget && window.matchMedia('(pointer: coarse)').matches) setHasTarget(room.hasTarget());
            if (dialogRef.current && s.talkDist > 4.8) endTalk();
            setYardUi((prev) => {
                const next = {
                    inYard: !!s.inYard,
                    ballHeld: s.ballState === 'held',
                    score: s.score || 0,
                    best: s.best || 0,
                };
                return (prev.inYard === next.inYard && prev.ballHeld === next.ballHeld
                    && prev.score === next.score && prev.best === next.best) ? prev : next;
            });
        }, 180);
        return () => window.clearInterval(id);
    }, [failed]);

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
                if (readingRef.current) return; // overlay baca menangani Esc sendiri
                if (panel) { setPanel(null); return; }
                if (pseudoFs) exitFullscreen();
                return;
            }
            if ((e.key === 'f' || e.key === 'F') && !typing && !readingRef.current && !e.ctrlKey && !e.metaKey && !e.altKey && !failed) {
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
    const openBook3D = (book) => {
        if (!book) return;
        // Admin tidak membaca: overlay baca tidak dibuka (klik dari
        // panel katalog/zine/artikel maupun rekomendasi pustakawan).
        if (auth.user?.role === 'admin') return;
        setPanel(null);
        if (roomRef.current && roomRef.current.openBook) roomRef.current.openBook(book);
        else goTo(urls.book(book.slug)); // ruangan belum siap: jangan diam
    };
    // Tutup overlay baca lewat mesin 3D agar fase pembaca ikut
    // kembali idle (gerakan/look aktif lagi).
    const closeReading = () => {
        if (roomRef.current && roomRef.current.closeBook) roomRef.current.closeBook();
        else { readingRef.current = null; setReading(null); }
    };
    // Progres overlay baca -> endpoint progres reader yang sudah ada
    // (debounce), sinkron dengan halaman Reader.
    const saveReadingProgress = (book, currentPage, totalPages) => {
        if (roomRef.current && roomRef.current.syncReadingPage) {
            roomRef.current.syncReadingPage(currentPage, totalPages);
        }
        if (!auth.user || !book || !book.id || !book.pdf_url) return;
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
            router.post(route('books.progress', book.id),
                { current_page: currentPage, total_pages: totalPages },
                { preserveScroll: true, preserveState: true });
        }, 500);
    };
    const selectFromCatalog = (slug) => {
        const book = allBooks.find((b) => b.slug === slug)
            || zines.find((b) => b.slug === slug)
            || articles.find((b) => b.slug === slug);
        if (book) openBook3D(book);
        else goTo(urls.book(slug));
    };

    // Panel Rak Buku HANYA buku (type=book) — zine & artikel punya
    // panelnya sendiri di ruangannya, tidak dicampur di sini.
    const onlyBooks = allBooks.filter((b) => !b.type || b.type === 'book');
    const catalogList = catalogQuery.trim()
        ? onlyBooks.filter((b) => {
            const q = catalogQuery.trim().toLowerCase();
            return b.title.toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q);
        })
        : onlyBooks;

    // Panel Ruang Zine: zine dikelompokkan per tema (kategori),
    // urutan kelompok mengikuti kemunculan pertama di daftar.
    const filteredZines = zineQuery.trim()
        ? zines.filter((z) => {
            const q = zineQuery.trim().toLowerCase();
            return z.title.toLowerCase().includes(q) || (z.author || '').toLowerCase().includes(q) || (z.theme || '').toLowerCase().includes(q);
        })
        : zines;
    const zineGroups = [];
    filteredZines.forEach((z) => {
        const theme = z.theme || 'Lainnya';
        let group = zineGroups.find((g) => g[0] === theme);
        if (!group) {
            group = [theme, []];
            zineGroups.push(group);
        }
        group[1].push(z);
    });

    // Panel Ruang Artikel: daftar baris dengan nama jurnal + tahun.
    const filteredArticles = articleQuery.trim()
        ? articles.filter((a) => {
            const q = articleQuery.trim().toLowerCase();
            return a.title.toLowerCase().includes(q) || (a.author || '').toLowerCase().includes(q) || (a.journal_name || '').toLowerCase().includes(q);
        })
        : articles;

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

    // CATATAN: deretan tombol zona 2D di bawah canvas SUDAH DIHAPUS
    // atas permintaan user — semua panel (katalog, penulis, rak saya,
    // zine, artikel, pustakawan) kini HANYA dibuka lewat klik objek
    // di dalam dunia 3D (hooks onOpen* dari buildRoom), yang memang
    // selalu menjadi jalur utamanya.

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
                        <button key={b.slug} type="button" onClick={() => openBook3D(b)} className="group w-[86px] shrink-0 text-left">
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
                            Jelajahi perpustakaan dalam 3D — {totalBooks} koleksi di 3 ruangan: aula buku, Ruang Zine, Ruang Artikel & halaman basket di luar.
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
                        <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto sm:justify-end">
                            {graphicsSelect('rounded-full border border-line bg-white py-2 pl-4 pr-9 text-sm font-semibold shadow-sm dark:border-ink-border dark:bg-ink-surface')}
                            <button
                                type="button"
                                onClick={toggleSound}
                                aria-label="Suara ambience"
                                className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold shadow-sm transition hover:border-primary hover:text-primary dark:border-ink-border dark:bg-ink-surface"
                            >
                                {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />} Suara
                            </button>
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
                        {isTouch && overlay === 'gone' && !panel && !reading && (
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
                        {immersive && !reading && (
                            <div className="absolute right-3 top-3 z-30 flex flex-wrap justify-end gap-2">
                                {graphicsSelect('rounded-full border-0 bg-[#F7F1E3] py-2 pl-4 pr-9 text-sm font-semibold text-[#171210] shadow-lg', isTouch)}
                                <button
                                    type="button"
                                    onClick={toggleSound}
                                    aria-label="Suara ambience"
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}<span className={isTouch ? 'sr-only' : ''}>Suara</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { if (roomRef.current) roomRef.current.resetPosition(); }}
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    <Home size={16} /><span className={isTouch ? 'sr-only' : ''}>Posisi awal</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={exitFullscreen}
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    <Minimize size={16} /><span className={isTouch ? 'sr-only' : ''}>Keluar layar penuh</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { if (roomRef.current) roomRef.current.playExit(); }}
                                    className="flex items-center gap-2 rounded-full bg-[#F7F1E3]/95 px-4 py-2 text-sm font-semibold text-[#171210] shadow-lg backdrop-blur transition hover:bg-white"
                                >
                                    <DoorOpen size={16} /><span className={isTouch ? 'sr-only' : ''}>Keluar</span>
                                </button>
                            </div>
                        )}
                        <div
                            className={`pointer-events-none absolute bottom-3 left-1/2 z-10 w-max max-w-[92%] -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-center text-xs font-medium text-white transition-opacity duration-700 sm:text-sm ${immersive && showHint && !isTouch ? 'opacity-100' : 'opacity-0'}`}
                        >
                            {isTouch
                                ? 'Joystick untuk berjalan · Seret untuk melihat · Keluar lewat gerbang KELUAR di halaman'
                                : 'WASD/panah untuk berjalan · Mouse untuk melihat · Klik untuk berinteraksi · R = posisi awal · Keluar lewat gerbang KELUAR'}
                        </div>
                        {(yardUi.inYard || yardUi.ballHeld) && overlay === 'gone' && !panel && (
                            <div className={`${isTouch ? 'top-28 landscape:top-16' : 'bottom-16'} absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-black/65 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur`}>
                                <span>Skor: {yardUi.score} <span className="text-white/60">• Beruntun terbaik: {yardUi.best}</span></span>
                                {yardUi.ballHeld && (
                                    <button
                                        type="button"
                                        onClick={() => { if (roomRef.current) roomRef.current.shootBall(); }}
                                        className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white transition hover:bg-primary-dark"
                                    >
                                        <Target size={14} /> Lempar
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => { if (roomRef.current) roomRef.current.resetBall(); }}
                                    className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
                                >
                                    <RotateCcw size={14} /> Bola
                                </button>
                            </div>
                        )}
                        <div
                            ref={fadeRef}
                            className="pointer-events-none absolute inset-0 z-40 bg-[#FFF8EC] opacity-0"
                        />

                        {pointerLocked && !panel && (
                            <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
                                <div className="h-1.5 w-1.5 rounded-full bg-white/85 shadow-[0_0_6px_rgba(0,0,0,0.8)] ring-1 ring-black/30" />
                            </div>
                        )}
                        {immersive && !isTouch && !pointerLocked && !panel && !reading && !(dialog && dialog.choices.length) && overlay === 'gone' && (
                            <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-full bg-black/65 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur">
                                Klik untuk melihat sekeliling
                            </div>
                        )}
                        {reading && (
                            <BacaDiRuang
                                onFlip={() => { if (audioRef.current) audioRef.current.sfx('page'); }}
                                key={reading.slug}
                                book={reading}
                                guest={!auth.user}
                                onClose={closeReading}
                                onProgress={(page, total) => saveReadingProgress(reading, page, total)}
                                onNavigate={goTo}
                                loginUrl={route('login')}
                                detailUrl={route('books.show', reading.slug)}
                            />
                        )}

                        {panel === 'catalog' && (
                            <PanelShell
                                title={<>Katalog <span className="text-primary">Buku</span></>}
                                sub={`${onlyBooks.length} buku — ketuk bukunya untuk langsung membaca`}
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
                                                    <span className="mt-1.5 line-clamp-2 block h-8 text-xs font-semibold leading-4 group-hover:text-primary">{book.title}</span>
                                                    <span className="line-clamp-1 block h-4 text-[11px] leading-4 text-white/55">{book.author}</span>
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

                        {isTouch && overlay === 'gone' && !panel && !reading && !dialog && (
                            <>
                                <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 ring-1 ring-black/40" />
                                <div className="absolute bottom-6 right-4 z-20 flex select-none flex-col items-center gap-3">
                                    <button
                                        type="button"
                                        aria-pressed={running}
                                        onClick={() => { setRunning(!running); if (roomRef.current) roomRef.current.setRun(!running); }}
                                        className={`h-12 w-12 rounded-full border border-white/25 text-xs font-bold text-white ${running ? 'bg-primary' : 'bg-black/45'}`}
                                    >
                                        Lari
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { if (roomRef.current) roomRef.current.interact(); }}
                                        className={`h-20 w-20 rounded-full border border-white/30 text-sm font-bold text-white shadow-lg transition ${hasTarget || prompt ? 'bg-primary' : 'bg-black/45 opacity-60'}`}
                                    >
                                        {prompt ? 'Bicara' : 'Aksi'}
                                    </button>
                                </div>
                            </>
                        )}
                        {prompt && !isTouch && !dialog && !panel && !reading && (
                            <button
                                type="button"
                                onClick={() => talkRef.current(prompt)}
                                className={`${window.matchMedia('(pointer: coarse)').matches ? 'bottom-40' : 'bottom-24'} absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#171210]/85 px-4 py-2 text-sm font-semibold text-white shadow-lg`}
                            >
                                {window.matchMedia('(pointer: coarse)').matches ? 'Ketuk' : 'Klik'} — Bicara
                            </button>
                        )}
                        {dialog && !panel && !reading && (
                            <div className={`${isTouch ? 'bottom-36 max-h-[50%] landscape:bottom-3 landscape:left-auto landscape:right-3 landscape:max-h-[75%] landscape:w-[min(55%,24rem)] landscape:translate-x-0' : 'bottom-3 max-h-[55%]'} absolute left-1/2 z-30 w-[min(94%,26rem)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-white/10 bg-[#171210]/95 p-4 text-white shadow-2xl`}>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-bold text-primary">{NPC_NAMES[dialog.who]}</span>
                                    <button type="button" onClick={() => endTalk(true)} className="rounded-full bg-white/10 px-3 py-1 text-xs">Tutup</button>
                                </div>
                                {isTouch && <p className="mt-2 text-sm leading-snug">{dialog.text}</p>}
                                {dialog.book && (
                                    <div className="mt-3 flex gap-3">
                                        {dialog.book.cover_url && <img src={dialog.book.cover_url} alt={dialog.book.title} className="h-24 w-16 shrink-0 rounded-md object-cover" />}
                                        <span className="min-w-0">
                                            <span className="line-clamp-2 block font-bold leading-snug">{dialog.book.title}</span>
                                            <span className="mt-1 block text-sm text-white/55">{dialog.book.author}</span>
                                            {dialog.book.categories && dialog.book.categories.length > 0 && (
                                                <span className="mt-1 block text-xs text-white/45">{dialog.book.categories.join(' · ')}</span>
                                            )}
                                        </span>
                                    </div>
                                )}
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {dialog.choices.map((c) => (
                                        <button key={c.label} type="button" onClick={c.pick} className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition hover:bg-primary">
                                            {c.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {panel === 'zines' && (
                            <PanelShell
                                title={<>Ruang <span className="text-primary">Zine</span></>}
                                sub={`${zines.length} zine — dikelompokkan per tema, ketuk zine-nya untuk membaca`}
                                onClose={closePanel}
                            >
                                <div className="border-b border-white/10 px-4 py-3 sm:px-5">
                                    <div className="relative">
                                        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                                        <input
                                            type="text"
                                            value={zineQuery}
                                            onChange={(e) => setZineQuery(e.target.value)}
                                            placeholder="Cari judul, pembuat, atau tema…"
                                            className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-white/35 focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="overflow-y-auto p-4 sm:p-5">
                                    {zineGroups.length === 0 ? (
                                        <p className="py-8 text-center text-sm text-white/60">Tidak ada zine yang cocok dengan pencarianmu.</p>
                                    ) : (
                                        zineGroups.map(([theme, items]) => (
                                            <div key={theme} className="mb-6 last:mb-0">
                                                <p className="mb-2.5 flex items-baseline gap-2 font-bold">
                                                    {theme}
                                                    <span className="text-xs font-medium text-white/45">{items.length} zine</span>
                                                </p>
                                                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5">
                                                    {items.map((z) => (
                                                        <button key={z.slug} type="button" onClick={() => selectFromCatalog(z.slug)} className="group text-left">
                                                            <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-lg bg-gradient-to-br from-primary to-primary-dark shadow">
                                                                {z.cover_url ? (
                                                                    <img src={z.cover_url} alt={z.title} loading="lazy" className="h-full w-full object-cover" />
                                                                ) : (
                                                                    <span className="flex h-full w-full items-center justify-center p-2 text-center text-[11px] font-bold leading-snug text-white">{z.title}</span>
                                                                )}
                                                            </span>
                                                            <span className="mt-1.5 line-clamp-2 block h-8 text-xs font-semibold leading-4 group-hover:text-primary">{z.title}</span>
                                                            <span className="line-clamp-1 block h-4 text-[11px] leading-4 text-white/55">{z.author}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </PanelShell>
                        )}

                        {panel === 'articles' && (
                            <PanelShell
                                title={<>Ruang <span className="text-primary">Artikel</span></>}
                                sub={`${articles.length} artikel jurnal open-access — ketuk artikelnya untuk membaca`}
                                onClose={closePanel}
                            >
                                <div className="border-b border-white/10 px-4 py-3 sm:px-5">
                                    <div className="relative">
                                        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                                        <input
                                            type="text"
                                            value={articleQuery}
                                            onChange={(e) => setArticleQuery(e.target.value)}
                                            placeholder="Cari judul, penulis, atau jurnal…"
                                            className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-white/35 focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="overflow-y-auto p-4 sm:p-5">
                                    {filteredArticles.length === 0 ? (
                                        <p className="py-8 text-center text-sm text-white/60">Tidak ada artikel yang cocok dengan pencarianmu.</p>
                                    ) : (
                                        <div className="flex flex-col gap-2">
                                            {filteredArticles.map((a) => (
                                                <button key={a.slug} type="button" onClick={() => selectFromCatalog(a.slug)} className="group flex items-center gap-3 rounded-xl bg-white/5 p-2.5 text-left transition hover:bg-white/10">
                                                    <span className="relative block aspect-[2/3] w-11 shrink-0 overflow-hidden rounded bg-gradient-to-br from-primary to-primary-dark">
                                                        {a.cover_url ? (
                                                            <img src={a.cover_url} alt={a.title} loading="lazy" className="h-full w-full object-cover" />
                                                        ) : (
                                                            <span className="flex h-full w-full items-center justify-center p-1 text-center text-[8px] font-bold leading-tight text-white">{a.title}</span>
                                                        )}
                                                    </span>
                                                    <span className="min-w-0">
                                                        <span className="line-clamp-2 block text-sm font-semibold leading-snug group-hover:text-primary">{a.title}</span>
                                                        <span className="line-clamp-1 block text-xs text-white/55">{a.author}</span>
                                                        <span className="line-clamp-1 block text-xs font-medium text-primary">{a.journal_name}{a.year ? ` · ${a.year}` : ''}</span>
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </PanelShell>
                        )}
                    </div>
                )}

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
                        {zines.length > 0 && (
                            <>
                                <h2 className="mt-8 text-xl font-extrabold">Zine</h2>
                                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                                    {zines.map((book) => (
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
                                                <p className="text-sm text-muted dark:text-darkmuted">{book.theme || book.author}</p>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </>
                        )}
                        {articles.length > 0 && (
                            <>
                                <h2 className="mt-8 text-xl font-extrabold">Artikel</h2>
                                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                                    {articles.map((book) => (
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
                                                <p className="line-clamp-1 text-sm text-muted dark:text-darkmuted">{book.journal_name}{book.year ? ` · ${book.year}` : ''}</p>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </>
                        )}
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
