/**
 * @module nen-vien-decor
 * @description Nền vàng hoa văn chìm + viền đỏ–vàng kiểu hồi văn bao quanh vùng in (#giaPhaExportRegion).
 *
 * - Không sửa file khác: tự chèn CSS + một lớp SVG khung (.nv-khung) vào #giaPhaExportRegion.
 * - Khung vẽ bằng SVG nhúng (kích thước px đo thật) → html2canvas chụp được khi xuất PNG/PDF.
 *   Khung dùng % nên bản clone lúc xuất (rộng hơn) vẫn khít viền.
 * - Độ dày viền tính theo CHIỀU CAO vùng in để xem trên màn hình và ảnh xuất cùng tỉ lệ.
 * - Không đụng ô, đường nối, rồng, phượng: khung chỉ nằm trong phần đệm (padding) quanh vùng in.
 *
 * Tắt: NEN_VIEN_OPTIONS.enabled = false.
 * Gỡ hẳn: xoá dòng <script type="module" src="./utils/nen-vien-decor.js"> trong index.html.
 */

export const NEN_VIEN_OPTIONS = {
    enabled: true,
    /** Độ dày viền = tỉ lệ chiều cao vùng in (0,026 × ~84cm ≈ 2,2cm trên bạt). */
    borderRatio: 0.022,
    /** Khe giữa viền và nội dung = tỉ lệ độ dày viền. */
    innerGapRatio: 0.35,
    /** Dải hoa sen đứng trên viền dưới (như ảnh mẫu). */
    lotus: true,
    /** Chiều cao dải sen = tỉ lệ độ dày viền; phần đệm dưới thêm = lotusPadRatio × chiều cao dải. */
    lotusHeightRatio: 1.3,
    lotusPadRatio: 1.0,
    colors: {
        paper: '#fdf6dc',      // nền vàng giấy (nhạt)
        paperDeep: '#f1e2ae',  // hoa văn chìm trên nền
        red: '#a8191c',        // dải đỏ của viền
        redDark: '#6b0d0f',    // chỉ viền đỏ sẫm
        gold: '#e2b23a',       // hồi văn + chỉ vàng
        goldLight: '#f6d77a',
        lotusPink: '#f39ab6',
        lotusDeep: '#d9467a',
        lotusLight: '#fde0ea',
        leaf: '#4f8a3c',
        leafDeep: '#2f6526',
        leafLight: '#8cc06a',
    },
    /** Độ đậm hoa văn chìm trên nền (0..1). */
    patternOpacity: 0.45,
    /** Kích thước một ô hoa văn nền (px). */
    patternTilePx: 220,
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function f(n) { return Math.round(n * 100) / 100; }

/* ─────────────── Nền: ô hoa văn mây–dây leo, mã hoá data URI cho CSS ─────────────── */

function backgroundTileSvg() {
    const c = NEN_VIEN_OPTIONS.colors;
    const s = NEN_VIEN_OPTIONS.patternTilePx;
    const k = s / 220;
    const o = NEN_VIEN_OPTIONS.patternOpacity;
    // Hai cụm mây cuộn đặt so le + dây leo nối → lặp liền mạch.
    const cloud = function (x, y, r) {
        return '<g transform="translate(' + f(x * k) + ' ' + f(y * k) + ') scale(' + f(r * k) + ')">' +
            '<path d="M-30 6 C-34 -10 -14 -18 -6 -8 C-4 -22 20 -22 20 -6 C34 -10 38 8 24 10 Z" />' +
            '<path d="M-14 4 C-14 -4 -4 -4 -4 2 M6 2 C6 -8 18 -8 16 0" fill="none" />' +
            '</g>';
    };
    const vine = 'M0 165 C40 140 70 190 110 165 S180 140 220 165 M0 55 C40 30 70 80 110 55 S180 30 220 55';
    const svg =
        '<svg xmlns="' + SVG_NS + '" width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '">' +
        '<g fill="none" stroke="' + c.paperDeep + '" stroke-width="' + f(3 * k) + '" stroke-linecap="round" opacity="' + o + '">' +
        '<path d="' + vine.replace(/[\d.]+/g, function (n) { return f(parseFloat(n) * k); }) + '" />' +
        '</g>' +
        '<g fill="' + c.paperDeep + '" stroke="' + c.paper + '" stroke-width="1.2" opacity="' + o + '">' +
        cloud(55, 110, 1.1) + cloud(165, 0, 1.1) + cloud(165, 220, 1.1) +
        '</g>' +
        '<g fill="' + c.paperDeep + '" opacity="' + o + '">' +
        '<circle cx="' + f(110 * k) + '" cy="' + f(55 * k) + '" r="' + f(5 * k) + '" />' +
        '<circle cx="' + f(0) + '" cy="' + f(165 * k) + '" r="' + f(5 * k) + '" />' +
        '<circle cx="' + f(220 * k) + '" cy="' + f(165 * k) + '" r="' + f(5 * k) + '" />' +
        '</g></svg>';
    return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
}

/* ─────────────── CSS ─────────────── */

function ensureStyle() {
    if (document.getElementById('nen-vien-decor-style')) return;
    const c = NEN_VIEN_OPTIONS.colors;
    const st = document.createElement('style');
    st.id = 'nen-vien-decor-style';
    st.textContent =
        '#giaPhaExportRegion.nv-on{position:relative;background-color:' + c.paper + ';' +
        'background-image:' + backgroundTileSvg() + ';background-repeat:repeat;' +
        'background-size:' + NEN_VIEN_OPTIONS.patternTilePx + 'px ' + NEN_VIEN_OPTIONS.patternTilePx + 'px;}' +
        /* Nền trong suốt để thấy giấy vàng (export đặt inline #FEFEFE → cần !important). */
        '#giaPhaExportRegion.nv-on .tree-stage{background:transparent !important;border-color:transparent !important;box-shadow:none !important;}' +
        '#giaPhaExportRegion.nv-on .tree-rail{background:transparent !important;}' +
        '#giaPhaExportRegion.nv-on .couplet-outer{background:transparent !important;border-color:transparent !important;}' +
        '#giaPhaExportRegion.nv-on > .nv-khung{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:hidden;}';
    document.head.appendChild(st);
}

/* ─────────────── Khung SVG ─────────────── */

function el(tag, attrs, parent) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
}

/** Một ô sen 190×100 (đáy y=100 chạm viền): lá sen, một bông nở giữa, một nụ, đối xứng nhẹ. */
function lotusTile(g) {
    const c = NEN_VIEN_OPTIONS.colors;
    const gid = 'sg' + Math.random().toString(36).slice(2, 7);
    const defs = el('defs', {}, g);
    const lg = el('linearGradient', { id: gid, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
    el('stop', { offset: 0, 'stop-color': c.lotusLight }, lg);
    el('stop', { offset: 0.55, 'stop-color': c.lotusPink }, lg);
    el('stop', { offset: 1, 'stop-color': c.lotusDeep }, lg);
    const petal = 'url(#' + gid + ')';
    // Lá sen: hai lá tròn dẹt hai bên, một lá giữa thấp.
    [[38, 92, 34, 11], [152, 92, 34, 11], [95, 97, 46, 8]].forEach(function (L) {
        el('ellipse', { cx: L[0], cy: L[1], rx: L[2], ry: L[3], fill: c.leaf, stroke: c.leafDeep, 'stroke-width': 1.2 }, g);
        el('path', { d: 'M' + (L[0] - L[2] * 0.8) + ' ' + L[1] + ' Q' + L[0] + ' ' + (L[1] - L[3] * 1.4) + ' ' + (L[0] + L[2] * 0.8) + ' ' + L[1],
            fill: 'none', stroke: c.leafLight, 'stroke-width': 1.2 }, g);
        for (let k = -2; k <= 2; k++) {
            el('line', { x1: L[0], y1: L[1], x2: L[0] + k * L[2] * 0.38, y2: L[1] - L[3] * 0.85, stroke: c.leafDeep, 'stroke-width': 0.7, opacity: 0.7 }, g);
        }
    });
    // Cuống
    el('path', { d: 'M95 92 Q93 80 95 70', fill: 'none', stroke: c.leafDeep, 'stroke-width': 2.4 }, g);
    el('path', { d: 'M162 90 Q166 72 160 56', fill: 'none', stroke: c.leafDeep, 'stroke-width': 2 }, g);
    // Bông sen nở (giữa): cánh sau → cánh bên → cánh trước.
    const P = function (d) { el('path', { d: d, fill: petal, stroke: c.lotusDeep, 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, g); };
    P('M95 72 C84 58 86 36 95 22 C104 36 106 58 95 72Z');            // cánh giữa sau
    P('M95 72 C78 64 68 46 70 30 C84 38 94 54 95 72Z');              // cánh sau trái
    P('M95 72 C112 64 122 46 120 30 C106 38 96 54 95 72Z');          // cánh sau phải
    P('M95 74 C74 72 58 60 52 46 C70 46 88 58 95 74Z');              // cánh bên trái
    P('M95 74 C116 72 132 60 138 46 C120 46 102 58 95 74Z');         // cánh bên phải
    P('M95 76 C82 70 76 54 80 40 C90 48 96 62 95 76Z');              // cánh trước trái
    P('M95 76 C108 70 114 54 110 40 C100 48 94 62 95 76Z');          // cánh trước phải
    el('ellipse', { cx: 95, cy: 66, rx: 7, ry: 3.2, fill: '#f6c94a', stroke: '#c9902a', 'stroke-width': 0.8 }, g);  // gương sen
    // Nụ sen
    el('path', { d: 'M160 58 C150 48 152 32 160 22 C168 32 170 48 160 58Z', fill: petal, stroke: c.lotusDeep, 'stroke-width': 0.9 }, g);
    el('path', { d: 'M160 58 C155 50 155 40 160 30', fill: 'none', stroke: c.lotusDeep, 'stroke-width': 0.7, opacity: 0.7 }, g);
    // Lá non cuộn bên trái
    el('path', { d: 'M30 86 Q22 70 34 60 Q40 72 30 86Z', fill: c.leafLight, stroke: c.leafDeep, 'stroke-width': 1 }, g);
}

/**
 * Vẽ khung với dải viền dày T. Mọi chiều dài dùng % (rộng/cao 100%) để khung tự giãn theo
 * kích thước phần tử: html2canvas chép DOM đồng bộ rồi đặt width/height của <svg> theo kích thước
 * bản clone, nên khung vẫn khít khi xuất ảnh dù vùng in rộng hơn lúc xem.
 * (Thêm dải hoa sen trên mép trong viền dưới khi NEN_VIEN_OPTIONS.lotus.)
 * Lớp: chỉ đỏ sẫm ngoài · dải đỏ có hồi văn vàng · chỉ vàng hai mép dải · chỉ đỏ sẫm trong · góc vuông vàng.
 */
function buildFrame(svg, T) {
    const c = NEN_VIEN_OPTIONS.colors;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');

    const line = Math.max(1, T * 0.06);       // độ dày chỉ viền
    const bandIn = line * 1.6;                // dải đỏ bắt đầu
    const bandW = T - bandIn * 2;             // bề rộng dải đỏ
    const u = bandW;                          // một ô hồi văn vuông = bề rộng dải
    const sw = Math.max(1, u * 0.09);         // nét hồi văn

    const defs = el('defs', {}, svg);
    // Ô hồi văn (đơn vị 10×10): xoắn vuông nối vào đường chân → chạy liền.
    const uid = 'nv' + Math.random().toString(36).slice(2, 7);
    const mk = function (id, vertical) {
        const p = el('pattern', {
            id: id, patternUnits: 'userSpaceOnUse', width: f(u), height: f(u),
            x: f(bandIn), y: f(bandIn),
        }, defs);
        if (vertical) p.setAttribute('patternTransform', 'rotate(90 ' + f(bandIn) + ' ' + f(bandIn) + ') scale(1 -1)');
        el('rect', { width: f(u), height: f(u), fill: c.red }, p);
        el('path', {
            d: 'M0 8.6 H10 M1.4 8.6 V1.4 H8.6 V6.6 H3.6 V3.6 H6.4 V4.8',
            transform: 'scale(' + f(u / 10) + ')',
            fill: 'none', stroke: c.gold, 'stroke-width': f(sw / (u / 10)),
            'stroke-linecap': 'square', 'stroke-linejoin': 'miter',
        }, p);
        return 'url(#' + id + ')';
    };
    const pH = mk(uid + 'h', false);
    const pV = mk(uid + 'v', true);

    // Dải hoa sen: vẽ TRƯỚC khung để hai cạnh bên và viền dưới che phần thừa; đứng trên mép trong viền dưới.
    if (NEN_VIEN_OPTIONS.lotus) {
        const Hs = T * NEN_VIEN_OPTIONS.lotusHeightRatio;
        const Ws = Hs * 1.9;                          // một ô lặp: 1 sen nở + 1 nụ + lá
        const p = el('pattern', {
            id: uid + 'sen', patternUnits: 'userSpaceOnUse', width: f(Ws), height: f(Hs), x: 0, y: f(-T + line - Hs),
        }, defs);
        const tile = el('g', { transform: 'scale(' + f(Ws / 190) + ' ' + f(Hs / 100) + ')' }, p);
        lotusTile(tile);
        const host = el('svg', { x: 0, y: '100%', overflow: 'visible' }, svg);
        el('rect', { x: 0, y: f(-T + line - Hs), width: '100%', height: f(Hs), fill: 'url(#' + uid + 'sen)' }, host);
    }

    // 4 góc phần tư: TL vẽ thẳng; TR, BL, BR là bản lật đặt ở mép phải/dưới (svg lồng x/y = 100%).
    const quad = function (atRight, atBottom) {
        const host = el('svg', { x: atRight ? '100%' : '0', y: atBottom ? '100%' : '0', overflow: 'visible' }, svg);
        return el('g', { transform: 'scale(' + (atRight ? -1 : 1) + ' ' + (atBottom ? -1 : 1) + ')' }, host);
    };
    const TL = quad(false, false), BR = quad(true, true);
    const TR = quad(true, false), BL = quad(false, true);

    // Cạnh trên + trái (TL) và cạnh dưới + phải (BR, xoay 180° → hồi văn hướng vào trong đối xứng).
    [TL, BR].forEach(function (g) {
        el('rect', { x: 0, y: 0, width: '100%', height: f(T), fill: c.red }, g);
        el('rect', { x: 0, y: 0, width: f(T), height: '100%', fill: c.red }, g);
        el('rect', { x: 0, y: f(bandIn), width: '100%', height: f(bandW), fill: pH }, g);
        el('rect', { x: f(bandIn), y: 0, width: f(bandW), height: '100%', fill: pV }, g);
        // chỉ viền: [vị trí tâm, màu, độ dày]
        [[line / 2, c.redDark, line],
         [bandIn - line * 0.4, c.gold, line * 0.8],
         [T - bandIn + line * 0.4, c.gold, line * 0.8],
         [T - line * 0.3, c.redDark, line * 0.6]].forEach(function (ln) {
            el('line', { x1: 0, x2: '100%', y1: f(ln[0]), y2: f(ln[0]), stroke: ln[1], 'stroke-width': f(ln[2]) }, g);
            el('line', { y1: 0, y2: '100%', x1: f(ln[0]), x2: f(ln[0]), stroke: ln[1], 'stroke-width': f(ln[2]) }, g);
        });
    });

    // Góc: ô vuông vàng có hoa thị 4 cánh.
    [TL, TR, BL, BR].forEach(function (g) {
        const x = bandIn, y = bandIn, s = bandW, cx = x + s / 2, cy = y + s / 2;
        el('rect', { x: f(x), y: f(y), width: f(s), height: f(s), fill: c.gold, stroke: c.redDark, 'stroke-width': f(line * 0.6) }, g);
        el('rect', { x: f(x + s * 0.14), y: f(y + s * 0.14), width: f(s * 0.72), height: f(s * 0.72), fill: 'none', stroke: c.red, 'stroke-width': f(sw * 0.8) }, g);
        const r = s * 0.27;
        el('path', {
            d: 'M' + f(cx) + ' ' + f(cy - r) + ' Q' + f(cx + r * 0.25) + ' ' + f(cy - r * 0.25) + ' ' + f(cx + r) + ' ' + f(cy) +
                ' Q' + f(cx + r * 0.25) + ' ' + f(cy + r * 0.25) + ' ' + f(cx) + ' ' + f(cy + r) +
                ' Q' + f(cx - r * 0.25) + ' ' + f(cy + r * 0.25) + ' ' + f(cx - r) + ' ' + f(cy) +
                ' Q' + f(cx - r * 0.25) + ' ' + f(cy - r * 0.25) + ' ' + f(cx) + ' ' + f(cy - r) + 'Z',
            fill: c.red,
        }, g);
        el('circle', { cx: f(cx), cy: f(cy), r: f(r * 0.22), fill: c.goldLight }, g);
    });
}

/* ─────────────── Đặt khung vào vùng in ─────────────── */

/** Độ dày viền tính từ chiều cao nội dung (không gồm padding của chính khung). */
function thicknessFor(region) {
    const padV = parseFloat(region.dataset.nvPadV || '0');      // tổng đệm trên + dưới
    const innerH = region.offsetHeight - padV;
    return Math.max(8, Math.round(innerH * NEN_VIEN_OPTIONS.borderRatio));
}

export function placeNenVien(region) {
    region = region || document.getElementById('giaPhaExportRegion');
    if (!region) return;
    if (!NEN_VIEN_OPTIONS.enabled) {
        region.classList.remove('nv-on');
        const old = region.querySelector(':scope > .nv-khung');
        if (old) old.remove();
        region.style.padding = '';
        delete region.dataset.nvPad;
        delete region.dataset.nvPadV;
        return;
    }
    ensureStyle();
    region.classList.add('nv-on');

    const T = thicknessFor(region);
    if (Math.abs(T - parseFloat(region.dataset.nvT || '0')) < 2 && region.querySelector(':scope > svg.nv-khung')) return;
    region.dataset.nvT = String(T);
    const pad = Math.round(T * (1 + NEN_VIEN_OPTIONS.innerGapRatio));
    const padB = NEN_VIEN_OPTIONS.lotus
        ? pad + Math.round(T * NEN_VIEN_OPTIONS.lotusHeightRatio * NEN_VIEN_OPTIONS.lotusPadRatio) : pad;
    region.dataset.nvPad = String(pad);
    region.dataset.nvPadV = String(pad + padB);
    region.style.padding = pad + 'px ' + pad + 'px ' + padB + 'px ' + pad + 'px';

    let svg = region.querySelector(':scope > svg.nv-khung');
    if (!svg) {
        svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'nv-khung');
        svg.setAttribute('aria-hidden', 'true');
        region.insertBefore(svg, region.firstChild);
    }
    buildFrame(svg, T);
}

/* ─────────────── Theo dõi ─────────────── */

function start() {
    const region = document.getElementById('giaPhaExportRegion');
    if (!region) return;
    placeNenVien(region);
    // Hoãn sang rAF và quan sát phần nội dung bên trong (.tree-stage) để không tạo vòng lặp ResizeObserver
    let pending = 0;
    const schedule = function () {
        if (pending) return;
        pending = requestAnimationFrame(function () {
            pending = 0;
            placeNenVien(region);
        });
    };
    if (typeof ResizeObserver !== 'undefined') {
        const target = region.querySelector('.tree-stage') || region;
        new ResizeObserver(schedule).observe(target);
    }
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    window.placeNenVien = placeNenVien;
    window.NEN_VIEN_OPTIONS = NEN_VIEN_OPTIONS;
}
