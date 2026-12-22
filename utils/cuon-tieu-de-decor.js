/**
 * @module cuon-tieu-de-decor
 * @description Hai cuộn thư đỏ–vàng đối xứng ở khoảng trống phía trên cây, hai bên cặp rồng:
 *   - cuộn trái: tiêu đề "GIA PHẢ HỌ ĐOÀN" + dòng quê quán;
 *   - cuộn phải: ghi chú (lấy từ "legend" trong data/GiaPhaHoDoan.json nếu có).
 *
 * Vì sao hai cuộn hai bên mà không đặt một cuộn ở chính giữa như ảnh mẫu: ô Thủy tổ nằm sát mép trên,
 * không còn chỗ phía trên rồng; thêm dải tiêu đề sẽ làm cây cao hơn khổ 250×84cm và ảnh xuất bị nén dọc.
 *
 * - Tự đo khoảng trống: giữa phượng chìm (lề) và rồng, từ mép trên cây xuống trên ô/đường nối gần nhất.
 * - SVG nhúng (chữ là <text>) → html2canvas chụp được. Lớp .cuon-tieu-de-decor nằm trong .tree.
 * - Không sửa file khác: theo dõi svg.tree-edges bằng MutationObserver như phuong-chim-decor.js.
 *
 * Sửa chữ: CUON_TIEU_DE_OPTIONS.title / subtitle / note. Tắt: enabled = false.
 * Gỡ hẳn: xoá dòng <script type="module" src="./utils/cuon-tieu-de-decor.js"> trong index.html.
 */

export const CUON_TIEU_DE_OPTIONS = {
    enabled: true,
    title: 'GIA PHẢ HỌ ĐOÀN',
    /** Quê quán — ĐOÁN từ dữ liệu ("đều ở làng Khê Kiều"); cần bổ sung xã/huyện/tỉnh. */
    subtitle: 'Làng Khê Kiều',
    /** Tiêu đề cuộn phải. */
    noteTitle: 'GHI CHÚ',
    /** Dòng ghi chú; null = lấy từ legend trong JSON. */
    noteLines: null,
    /** Hiện cuộn phải (ghi chú). */
    showNote: true,
    /** Khe với rồng/phượng/ô (px). */
    marginPx: 40,
    /** Tỉ lệ rộng:cao tối đa của cuộn. */
    maxAspect: 7.5,
    /** Phần chiều rộng khoảng trống mà cuộn chiếm. */
    fillRatio: 0.9,
    colors: {
        red: '#b3161c',
        redDeep: '#7d0b10',
        gold: '#e9b941',
        goldDeep: '#a8761a',
        goldLight: '#fbe39a',
        text: '#ffd94d',
        textStroke: '#5e0709',
        noteText: '#fff3c4',
    },
};

const SVG_NS = 'http://www.w3.org/2000/svg';
function f(n) { return Math.round(n * 10) / 10; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/* ─────────────── Hình cuộn thư (w × h px) ─────────────── */

function scrollSvg(w, h, inner) {
    const c = CUON_TIEU_DE_OPTIONS.colors;
    const rw = h * 0.2;                 // bề rộng trục cuộn hai đầu
    const px0 = rw * 0.75, px1 = w - rw * 0.75;
    const top = h * 0.1, bot = h * 0.9;
    const arch = h * 0.05;              // độ cong võng của mép trên/dưới
    const uid = 'ct' + Math.random().toString(36).slice(2, 7);

    // Thân cuộn: mép trên võng lên ở giữa, mép dưới võng xuống → dáng băng thư.
    const body = 'M' + f(px0) + ' ' + f(top + arch) +
        ' Q' + f(w / 2) + ' ' + f(top - arch) + ' ' + f(px1) + ' ' + f(top + arch) +
        ' L' + f(px1) + ' ' + f(bot - arch) +
        ' Q' + f(w / 2) + ' ' + f(bot + arch) + ' ' + f(px0) + ' ' + f(bot - arch) + 'Z';
    const ins = h * 0.07;
    const innerPath = 'M' + f(px0 + ins) + ' ' + f(top + arch + ins) +
        ' Q' + f(w / 2) + ' ' + f(top - arch + ins) + ' ' + f(px1 - ins) + ' ' + f(top + arch + ins) +
        ' L' + f(px1 - ins) + ' ' + f(bot - arch - ins) +
        ' Q' + f(w / 2) + ' ' + f(bot + arch - ins) + ' ' + f(px0 + ins) + ' ' + f(bot - arch - ins) + 'Z';

    const roll = function (x) {
        const y0 = h * 0.03, y1 = h * 0.97, e = rw * 0.22;
        return '<rect x="' + f(x - rw / 2) + '" y="' + f(y0) + '" width="' + f(rw) + '" height="' + f(y1 - y0) +
            '" rx="' + f(rw * 0.18) + '" fill="url(#' + uid + 'rl)" stroke="' + c.goldDeep + '" stroke-width="' + f(h * 0.012) + '"/>' +
            [0.18, 0.5, 0.82].map(function (t) {
                const y = y0 + (y1 - y0) * t;
                return '<line x1="' + f(x - rw / 2) + '" x2="' + f(x + rw / 2) + '" y1="' + f(y) + '" y2="' + f(y) +
                    '" stroke="' + c.goldDeep + '" stroke-width="' + f(h * 0.01) + '" opacity="0.6"/>';
            }).join('') +
            '<ellipse cx="' + f(x) + '" cy="' + f(y0) + '" rx="' + f(rw / 2) + '" ry="' + f(e) + '" fill="' + c.goldLight + '" stroke="' + c.goldDeep + '" stroke-width="' + f(h * 0.012) + '"/>' +
            '<ellipse cx="' + f(x) + '" cy="' + f(y1) + '" rx="' + f(rw / 2) + '" ry="' + f(e) + '" fill="' + c.gold + '" stroke="' + c.goldDeep + '" stroke-width="' + f(h * 0.012) + '"/>' +
            '<circle cx="' + f(x) + '" cy="' + f(y0) + '" r="' + f(e * 0.45) + '" fill="' + c.red + '"/>';
    };

    // Hoa văn mây vàng nhỏ ở hai đầu thân cuộn.
    const cloud = function (cx, cy, s, flip) {
        return '<g transform="translate(' + f(cx) + ' ' + f(cy) + ') scale(' + f(flip ? -s : s) + ' ' + f(s) + ')" fill="none" stroke="' +
            c.gold + '" stroke-width="2.2" stroke-linecap="round">' +
            '<path d="M-20 6 C-24 -8 -8 -14 -2 -4 C0 -16 18 -16 18 -2 C28 -6 30 8 20 10 Z"/>' +
            '<path d="M-8 3 C-8 -3 0 -3 0 2"/></g>';
    };
    const cs = h / 70;

    return '<svg xmlns="' + SVG_NS + '" width="' + f(w) + '" height="' + f(h) + '" viewBox="0 0 ' + f(w) + ' ' + f(h) + '" style="display:block;overflow:visible">' +
        '<defs>' +
        '<linearGradient id="' + uid + 'bd" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + c.red + '"/><stop offset="0.55" stop-color="' + c.red + '"/><stop offset="1" stop-color="' + c.redDeep + '"/></linearGradient>' +
        '<linearGradient id="' + uid + 'rl" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="' + c.goldDeep + '"/><stop offset="0.35" stop-color="' + c.goldLight + '"/><stop offset="0.7" stop-color="' + c.gold + '"/><stop offset="1" stop-color="' + c.goldDeep + '"/></linearGradient>' +
        '</defs>' +
        '<path d="' + body + '" fill="url(#' + uid + 'bd)" stroke="' + c.goldDeep + '" stroke-width="' + f(h * 0.02) + '"/>' +
        '<path d="' + innerPath + '" fill="none" stroke="' + c.gold + '" stroke-width="' + f(h * 0.014) + '"/>' +
        cloud(px0 + rw * 1.2, h / 2, cs, false) + cloud(px1 - rw * 1.2, h / 2, cs, true) +
        roll(rw / 2) + roll(w - rw / 2) +
        inner +
        '</svg>';
}

/* ─────────────── Chữ ─────────────── */

/** Ước lượng bề rộng chữ (em) cho kiểu chữ có chân, đậm. */
function textEm(s, caps) { return s.length * (caps ? 0.68 : 0.5); }

function titleInner(w, h) {
    const o = CUON_TIEU_DE_OPTIONS, c = o.colors;
    const avail = w - h * 0.2 * 2 - h * 0.9;             // trừ trục cuộn + mây
    const fs1 = Math.min(h * 0.4, avail / textEm(o.title, true));
    const fs2 = Math.min(h * 0.15, avail / textEm(o.subtitle || '', false) || h);
    const hasSub = !!o.subtitle;
    const y1 = hasSub ? h * 0.52 : h * 0.62;
    let s = '<text x="' + f(w / 2) + '" y="' + f(y1) + '" text-anchor="middle" font-family="\'Times New Roman\', Times, serif" font-weight="700"' +
        ' font-size="' + f(fs1) + '" letter-spacing="' + f(fs1 * 0.04) + '" fill="' + c.text + '" stroke="' + c.textStroke + '" stroke-width="' + f(fs1 * 0.05) +
        '" paint-order="stroke" stroke-linejoin="round">' + esc(o.title) + '</text>';
    if (hasSub) {
        s += '<text x="' + f(w / 2) + '" y="' + f(h * 0.74) + '" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700"' +
            ' font-size="' + f(fs2) + '" letter-spacing="' + f(fs2 * 0.08) + '" fill="' + c.noteText + '">' + esc(o.subtitle.toUpperCase()) + '</text>';
    }
    return s;
}

function noteInner(w, h, lines) {
    const o = CUON_TIEU_DE_OPTIONS, c = o.colors;
    const avail = w - h * 0.2 * 2 - h * 0.9;
    const longest = lines.reduce(function (a, b) { return b.length > a.length ? b : a; }, '');
    const fsT = Math.min(h * 0.2, avail / textEm(o.noteTitle, true));
    const n = lines.length;
    const yA = h * 0.47, yB = h * 0.8;                     // vùng các dòng ghi chú
    const lh = (yB - yA) / Math.max(1, n);
    const fsL = Math.min(lh * 0.78, h * 0.14, avail / textEm(longest, false));
    let s = '<text x="' + f(w / 2) + '" y="' + f(h * 0.37) + '" text-anchor="middle" font-family="\'Times New Roman\', Times, serif" font-weight="700"' +
        ' font-size="' + f(fsT) + '" letter-spacing="' + f(fsT * 0.12) + '" fill="' + c.text + '" stroke="' + c.textStroke + '" stroke-width="' + f(fsT * 0.05) +
        '" paint-order="stroke">' + esc(o.noteTitle) + '</text>';
    lines.forEach(function (ln, i) {
        s += '<text x="' + f(w / 2) + '" y="' + f(yA + lh * (i + 0.5) + fsL * 0.35) + '" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700"' +
            ' font-size="' + f(fsL) + '" fill="' + c.noteText + '">' + esc(ln) + '</text>';
    });
    return s;
}

/* ─────────────── Ghi chú từ JSON ─────────────── */

let legendLines = null;
function loadLegend() {
    if (legendLines !== null) return Promise.resolve(legendLines);
    return fetch('./data/GiaPhaHoDoan.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
        let s = Array.isArray(d.legend) ? d.legend.join('; ') : (d.legend || '');
        s = String(s).replace(/^\s*Ghi chú\s*:\s*/i, '');
        // Tách theo dấu ; hoặc , → từng mục, viết hoa chữ đầu.
        const items = s.split(/\s*[;,]\s*/).filter(Boolean).map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
        // Ghép từng cặp mục thành một dòng cho gọn trong cuộn.
        legendLines = [];
        for (let i = 0; i < items.length; i += 2) legendLines.push(items.slice(i, i + 2).join('   ·   '));
        return legendLines;
    }).catch(function () { legendLines = []; return legendLines; });
}

/* ─────────────── Đo khoảng trống ─────────────── */

function relRect(el, sr) {
    const r = el.getBoundingClientRect();
    return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
}

/** y nhỏ nhất của ô / đường nối trong dải ngang [x0,x1], bỏ qua những thứ nằm trên yMin. */
function firstObstacleBelow(strat, sr, x0, x1, yMin) {
    let best = Infinity;
    strat.querySelectorAll('.node').forEach(function (n) {
        const r = relRect(n, sr);
        if (r.x + r.w < x0 || r.x > x1 || r.y + r.h <= yMin) return;
        best = Math.min(best, r.y);
    });
    const edges = strat.querySelector('svg.tree-edges');
    if (edges) {
        const er = edges.getBoundingClientRect();
        const sx = er.width / (edges.viewBox && edges.viewBox.baseVal && edges.viewBox.baseVal.width || er.width);
        const sy = er.height / (edges.viewBox && edges.viewBox.baseVal && edges.viewBox.baseVal.height || er.height);
        const ox = er.left - sr.left, oy = er.top - sr.top;
        edges.querySelectorAll('path, line, polyline').forEach(function (p) {
            let bb;
            try { bb = p.getBBox(); } catch (e) { return; }
            const bx0 = ox + bb.x * sx, bx1 = ox + (bb.x + bb.width) * sx;
            if (bx1 < x0 || bx0 > x1) return;
            if (oy + (bb.y + bb.height) * sy <= yMin) return;
            if (typeof p.getTotalLength !== 'function') { best = Math.min(best, oy + bb.y * sy); return; }
            const L = p.getTotalLength();
            const step = Math.max(6, L / 400);
            for (let t = 0; t <= L; t += step) {
                const q = p.getPointAtLength(t);
                const x = ox + q.x * sx, y = oy + q.y * sy;
                if (x >= x0 && x <= x1 && y > yMin) best = Math.min(best, y);
            }
        });
    }
    return best;
}

/* ─────────────── Đặt vào trang ─────────────── */

export function placeCuonTieuDe(strat) {
    strat = strat || document.querySelector('.tree.svg-edges-active');
    if (!strat) return;
    let layer = strat.querySelector(':scope > .cuon-tieu-de-decor');
    const o = CUON_TIEU_DE_OPTIONS;
    if (!o.enabled) { if (layer) layer.remove(); return; }
    const rong = strat.querySelector('.rong-phuong-decor .rp-rong');
    const phuongR = strat.querySelector('.rong-phuong-decor .rp-phuong');
    if (!rong || !strat.querySelector('.node')) return;

    const sr = strat.getBoundingClientRect();
    const W = Math.max(strat.scrollWidth, strat.offsetWidth);
    const rL = relRect(rong, sr);
    const rR = phuongR ? relRect(phuongR, sr) : { x: W - rL.x - rL.w, y: rL.y, w: rL.w, h: rL.h };
    const pcL = strat.querySelector('.phuong-chim-decor .pc-trai');
    const pcR = strat.querySelector('.phuong-chim-decor .pc-phai');
    const m = o.marginPx;
    const leftEdge = pcL ? relRect(pcL, sr).x + relRect(pcL, sr).w * 0.75 : W * 0.08;
    const rightEdge = pcR ? relRect(pcR, sr).x + relRect(pcR, sr).w * 0.25 : W * 0.92;
    const yTop = Math.max(0, Math.min(rL.y, rR.y));

    const zones = [
        { x0: leftEdge + m, x1: rL.x - m },
        { x0: rR.x + rR.w + m, x1: rightEdge - m },
    ];
    // Hai cuộn cùng kích thước → lấy vùng nhỏ hơn.
    let zw = Infinity, zh = Infinity;
    zones.forEach(function (z) {
        z.bottom = firstObstacleBelow(strat, sr, z.x0, z.x1, yTop) - m;
        zw = Math.min(zw, z.x1 - z.x0);
        zh = Math.min(zh, z.bottom - yTop);
    });
    if (!(zw > 200 && zh > 60)) { if (layer) layer.remove(); return; }

    let w = zw * o.fillRatio, h = Math.min(zh, w / 4);
    if (w / h > o.maxAspect) w = h * o.maxAspect;

    if (!layer) {
        layer = document.createElement('div');
        layer.className = 'cuon-tieu-de-decor';
        layer.setAttribute('aria-hidden', 'true');
        strat.appendChild(layer);
    }
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:3;overflow:visible;';

    const key = [f(w), f(h)].concat(zones.map(function (z) { return f(z.x0); })).join(',') + '|' + (legendLines || []).join('|');
    if (layer.dataset.key !== key) {
        layer.dataset.key = key;
        const lines = o.noteLines || legendLines || [];
        let html = '<div class="ct-item ct-trai">' + scrollSvg(w, h, titleInner(w, h)) + '</div>';
        if (o.showNote && lines.length) html += '<div class="ct-item ct-phai">' + scrollSvg(w, h, noteInner(w, h, lines)) + '</div>';
        layer.innerHTML = html;
    }
    const y = yTop + (zh - h) / 2;
    const items = [layer.querySelector('.ct-trai'), layer.querySelector('.ct-phai')];
    items.forEach(function (el, i) {
        if (!el) return;
        const z = zones[i];
        const x = z.x0 + (z.x1 - z.x0 - w) / 2;
        el.style.cssText = 'position:absolute;left:' + f(x) + 'px;top:' + f(y) + 'px;width:' + f(w) + 'px;height:' + f(h) + 'px;';
    });
}

/* ─────────────── Theo dõi ─────────────── */

function treeOf(node) {
    if (!node || node.nodeType !== 1) return null;
    if (node.matches && node.matches('.tree.svg-edges-active')) return node;
    return node.closest ? node.closest('.tree.svg-edges-active') : null;
}

let pending = null;
function schedule(t) {
    if (!t) return;
    if (pending) cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () { pending = null; if (t.isConnected) placeCuonTieuDe(t); });
}

function start() {
    loadLegend().then(function () {
        document.querySelectorAll('.tree.svg-edges-active').forEach(function (t) { placeCuonTieuDe(t); });
    });
    const mo = new MutationObserver(function (recs) {
        for (const r of recs) {
            const t = r.target;
            if (t.nodeType !== 1 || (t.closest && t.closest('.cuon-tieu-de-decor'))) continue;
            if (t.matches('svg.tree-edges') || t.closest('.rong-phuong-decor') ||
                (r.type === 'attributes' && t.matches('.tree.svg-edges-active'))) {
                // chỉ cây đang hiển thị (bản clone khi xuất đã mang sẵn cuộn từ bản gốc)
                const tr = treeOf(t);
                if (tr && tr.closest('#giaPhaExportRegion') && !tr.closest('[style*="-100000px"]')) schedule(tr);
            }
        }
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['width', 'height', 'class', 'style'] });
    window.addEventListener('resize', function () { schedule(document.querySelector('.tree.svg-edges-active')); });
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    window.placeCuonTieuDe = placeCuonTieuDe;
    window.CUON_TIEU_DE_OPTIONS = CUON_TIEU_DE_OPTIONS;
}
