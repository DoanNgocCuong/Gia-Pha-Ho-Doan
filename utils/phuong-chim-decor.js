/**
 * @module phuong-chim-decor
 * @description Phượng chìm (mờ, cam nhạt) vươn dọc hai lề trái/phải của cây gia phả, đối xứng.
 *
 * - Hình vẽ SVG sinh bằng code, nhúng thẳng vào trang → html2canvas chụp được khi xuất PNG/PDF.
 * - Lớp .phuong-chim-decor nằm DƯỚI ô (.node) và đường nối (svg.tree-edges): z-index 0, không bắt chuột.
 * - Không sửa file khác: tự theo dõi .tree.svg-edges-active bằng MutationObserver, vẽ lại khi đường nối vẽ lại
 *   (kể cả bản clone lúc xuất ảnh).
 * - Thay phượng chìm cũ của rong-phuong-decor.js (.rp-chim-trai / .rp-chim-phai) bằng một luật CSS ẩn
 *   (display:none !important). Rồng chầu ở ô Thủy tổ giữ nguyên.
 *
 * Tắt: PHUONG_CHIM_OPTIONS.enabled = false (phượng chìm cũ sẽ hiện lại).
 * Gỡ hẳn: xoá dòng <script type="module" src="./utils/phuong-chim-decor.js"> trong index.html.
 */

export const PHUONG_CHIM_OPTIONS = {
    enabled: true,
    /** Ẩn phượng chìm cũ (.rp-chim-trai/.rp-chim-phai) của rong-phuong-decor.js. */
    hideOldSunken: true,
    /** Độ đậm chung (0..1). Ảnh mẫu rất mờ. */
    opacity: 0.4,
    /** Mép trên và chiều cao hình = tỉ lệ chiều cao cây. */
    topRatio: 0.015,
    heightRatio: 0.95,
    /** Chiều rộng tối đa = tỉ lệ chiều rộng cây. */
    maxWidthRatio: 0.11,
    /** Cách mép trái/phải của cây (px). */
    sideInsetPx: 0,
    colors: {
        fill: '#f7b97c',
        line: '#e08a3e',
        deep: '#d4712a',
        light: '#fde3c4',
    },
};

/* ────────────────────────── Hình học ────────────────────────── */

const VB_W = 520;
const VB_H = 1500;

function f(n) { return Math.round(n * 10) / 10; }

/** Lấy mẫu đường cong bậc ba → mảng điểm. */
function cubic(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        out.push([
            u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
            u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
    }
    return out;
}

/** Nối thêm một vòng xoắn cuộn ở cuối đường (đuôi phượng cuộn tròn). dir = +1 xoắn thuận, -1 ngược. */
function withCurl(pts, r0, turns, dir) {
    const a = pts[pts.length - 2], b = pts[pts.length - 1];
    let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    // tâm xoắn nằm vuông góc với hướng đi
    const cx = b[0] + Math.cos(ang + dir * Math.PI / 2) * r0;
    const cy = b[1] + Math.sin(ang + dir * Math.PI / 2) * r0;
    let th = Math.atan2(b[1] - cy, b[0] - cx);
    const steps = Math.round(turns * 28);
    const out = pts.slice();
    for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        const r = r0 * (1 - 0.78 * k);
        const t = th + dir * k * turns * 2 * Math.PI;
        out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
    }
    return out;
}

/** Dải lông có bề rộng thay đổi dọc theo đường tâm → path kín. wfn(t) trả về nửa bề rộng. */
function ribbon(pts, wfn) {
    const L = [], R = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
        const p = pts[i];
        const q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(n - 1, i + 1)];
        const dx = q1[0] - q0[0], dy = q1[1] - q0[1];
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const w = wfn(i / (n - 1));
        L.push([p[0] + nx * w, p[1] + ny * w]);
        R.push([p[0] - nx * w, p[1] - ny * w]);
    }
    const all = L.concat(R.reverse());
    return 'M' + all.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z';
}

function polyline(pts) {
    return 'M' + pts.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L');
}

/** Gân lông: các vạch xiên từ gân giữa ra mép (tạo nét "lông vũ" như ảnh mẫu). */
function barbs(pts, wfn, every, slant, t0, t1) {
    let d = '';
    const n = pts.length;
    for (let i = 1; i < n - 1; i += every) {
        const t = i / (n - 1);
        if (t < t0 || t > t1) continue;
        const p = pts[i], q0 = pts[i - 1], q1 = pts[i + 1];
        const dx = q1[0] - q0[0], dy = q1[1] - q0[1];
        const len = Math.hypot(dx, dy) || 1;
        const tx = dx / len, ty = dy / len, nx = -ty, ny = tx;
        const w = wfn(t) * 0.9;
        [1, -1].forEach(function (s) {
            const ex = p[0] + nx * w * s + tx * w * slant, ey = p[1] + ny * w * s + ty * w * slant;
            d += 'M' + f(p[0]) + ' ' + f(p[1]) + 'L' + f(ex) + ' ' + f(ey);
        });
    }
    return d;
}

function profile(w0, wMax, w1, peak) {
    return function (t) {
        if (t <= peak) return w0 + (wMax - w0) * Math.sin((t / peak) * Math.PI / 2);
        const k = (t - peak) / (1 - peak);
        return w1 + (wMax - w1) * Math.cos(k * Math.PI / 2);
    };
}

/** Hình "mắt" lông đuôi (hai elip lồng) đặt dọc đường tâm. */
function eyeAt(pts, t, size, c) {
    const i = Math.round(t * (pts.length - 1));
    const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const ang = Math.atan2(q[1] - o[1], q[0] - o[0]) * 180 / Math.PI;
    const tr = 'translate(' + f(p[0]) + ' ' + f(p[1]) + ') rotate(' + f(ang) + ')';
    return '<g transform="' + tr + '">' +
        '<ellipse rx="' + f(size * 1.5) + '" ry="' + f(size) + '" fill="' + c.light + '" stroke="' + c.line + '" stroke-width="2"/>' +
        '<ellipse rx="' + f(size * 0.8) + '" ry="' + f(size * 0.52) + '" fill="' + c.deep + '" fill-opacity="0.55"/>' +
        '</g>';
}

/** Một sợi lông (lông cánh/lông đuôi). */
function feather(pts, wfn, c, opt) {
    opt = opt || {};
    let s = '<path d="' + ribbon(pts, wfn) + '" fill="' + c.fill + '" fill-opacity="' + (opt.fo || 0.55) +
        '" stroke="' + c.line + '" stroke-width="' + (opt.sw || 2.2) + '" stroke-linejoin="round"/>';
    const mid = pts.slice(0, Math.max(2, Math.round(pts.length * (opt.ribEnd || 0.92))));
    s += '<path d="' + polyline(mid) + '" fill="none" stroke="' + c.line + '" stroke-width="' + (opt.rib || 1.6) + '" stroke-linecap="round"/>';
    if (opt.barbEvery) {
        s += '<path d="' + barbs(pts, wfn, opt.barbEvery, opt.slant || 0.9, opt.b0 || 0.05, opt.b1 || 0.9) +
            '" fill="none" stroke="' + c.line + '" stroke-width="1.1" stroke-opacity="0.8" stroke-linecap="round"/>';
    }
    return s;
}

/** Dãy vảy hình bán nguyệt (lông phủ cánh, vảy cổ). */
function scales(cx, cy, cols, rows, r, rot, c) {
    let d = '';
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols - (j % 2 ? 1 : 0); i++) {
            const x = (i + (j % 2 ? 0.5 : 0)) * r * 1.7 - (cols - 1) * r * 0.85;
            const y = j * r * 1.05;
            d += 'M' + f(x - r) + ' ' + f(y) + 'A' + f(r) + ' ' + f(r) + ' 0 0 0 ' + f(x + r) + ' ' + f(y);
        }
    }
    return '<path transform="translate(' + f(cx) + ' ' + f(cy) + ') rotate(' + f(rot) + ')" d="' + d +
        '" fill="' + c.fill + '" fill-opacity="0.45" stroke="' + c.line + '" stroke-width="1.6"/>';
}

/**
 * Phượng quay mặt sang PHẢI (dùng cho lề trái, nhìn vào giữa cây).
 * Bố cục theo ảnh mẫu: đầu ở trên, cổ uốn chữ S, một cánh giương lên phía lề, một cánh xoè vào trong,
 * 5 lông đuôi dài uốn lượn xuống gần hết chiều cao, cuối cuộn tròn có "mắt".
 */
function phoenixBody(c) {
    let s = '';

    // ── Đuôi: 5 lông chính + 4 sợi tua mảnh ──
    const tails = [
        { p: [[232, 560], [150, 760], [40, 900], [70, 1130]], curl: [34, 1.2, -1], w: [9, 30, 5, 0.55] },
        { p: [[240, 570], [210, 820], [110, 1000], [150, 1290]], curl: [40, 1.3, 1], w: [10, 34, 5, 0.5] },
        { p: [[250, 575], [300, 840], [200, 1120], [255, 1400]], curl: [44, 1.35, -1], w: [11, 36, 5, 0.5] },
        { p: [[262, 568], [380, 820], [330, 1060], [380, 1300]], curl: [40, 1.3, 1], w: [10, 32, 5, 0.52] },
        { p: [[272, 556], [430, 720], [470, 900], [440, 1120]], curl: [34, 1.2, -1], w: [9, 28, 5, 0.55] },
    ];
    // tua mảnh vẽ trước (nằm dưới)
    [[[236, 565], [120, 800], [10, 1000], [40, 1240]], [[246, 570], [250, 900], [140, 1200], [190, 1460]],
     [[258, 570], [360, 900], [300, 1200], [330, 1470]], [[268, 560], [470, 820], [500, 1000], [480, 1230]]]
        .forEach(function (p, k) {
            const pts = withCurl(cubic(p[0], p[1], p[2], p[3], 50), 22, 1.1, k % 2 ? -1 : 1);
            s += '<path d="' + polyline(pts) + '" fill="none" stroke="' + c.line + '" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.85"/>';
        });
    tails.forEach(function (tl) {
        const pts = withCurl(cubic(tl.p[0], tl.p[1], tl.p[2], tl.p[3], 70), tl.curl[0], tl.curl[1], tl.curl[2]);
        const base = 71;  // số điểm trước đoạn cuộn
        const wf = function (t) {
            const tt = Math.min(1, t * (pts.length - 1) / (base - 1));
            const w = profile(tl.w[0], tl.w[1], tl.w[2], tl.w[3])(tt);
            return t * (pts.length - 1) > base - 1 ? Math.max(2, w * (1 - (t * (pts.length - 1) - base + 1) / (pts.length - base)) + 2) : w;
        };
        s += feather(pts, wf, c, { barbEvery: 2, slant: 1.4, b0: 0.08, b1: 0.62, ribEnd: 1, fo: 0.5 });
        const tEye = (base - 1) / (pts.length - 1);
        s += eyeAt(pts, tEye * 0.5, tl.w[1] * 0.42, c);
        s += eyeAt(pts, tEye * 0.82, tl.w[1] * 0.36, c);
    });

    // ── Cánh sau: giương lên phía lề (trên-trái) ──
    const backTips = [[30, 470], [20, 390], [30, 300], [60, 215], [100, 140], [150, 85], [205, 55]];
    backTips.forEach(function (tp, k) {
        const b = [205 - k * 4, 430 - k * 10];
        const m1 = [b[0] - 40, b[1] - 30 - k * 6], m2 = [tp[0] + 30 + k * 4, tp[1] + 50 - k * 2];
        const pts = cubic(b, m1, m2, tp, 30);
        s += feather(pts, profile(8, 20 - k * 0.6, 2, 0.6), c, { barbEvery: 2, slant: 1.1, b0: 0.3, b1: 0.95, fo: 0.5 });
    });
    s += scales(170, 330, 4, 4, 15, -55, c);

    // ── Cổ chữ S ──
    const neck = cubic([318, 185], [250, 250], [205, 330], [240, 445], 40);
    s += feather(neck, profile(18, 30, 34, 0.7), c, { fo: 0.6, rib: 0, ribEnd: 0.01 });
    for (let k = 0; k < 7; k++) {
        const i = 6 + k * 5, p = neck[i];
        s += '<path d="M' + f(p[0] - 18) + ' ' + f(p[1] - 4) + 'Q' + f(p[0]) + ' ' + f(p[1] + 12) + ' ' + f(p[0] + 20) + ' ' + f(p[1] - 2) +
            '" fill="none" stroke="' + c.line + '" stroke-width="1.5"/>';
    }

    // ── Thân ──
    s += '<path d="M190 420 C170 480 190 560 240 585 C290 600 320 560 318 500 C316 440 290 400 250 395 C220 392 200 400 190 420 Z" fill="' +
        c.fill + '" fill-opacity="0.6" stroke="' + c.line + '" stroke-width="2.4"/>';
    s += scales(255, 455, 4, 5, 14, 10, c);

    // ── Cánh trước: xoè vào trong (phải-dưới) ──
    const frontTips = [[505, 300], [512, 370], [508, 440], [495, 510], [470, 575], [435, 630], [395, 665]];
    frontTips.forEach(function (tp, k) {
        const b = [290 + k * 2, 440 + k * 12];
        const m1 = [b[0] + 60, b[1] - 50 + k * 4], m2 = [tp[0] - 50, tp[1] + 10 - k * 6];
        const pts = cubic(b, m1, m2, tp, 30);
        s += feather(pts, profile(8, 21 - k * 0.8, 2, 0.6), c, { barbEvery: 2, slant: 1.1, b0: 0.3, b1: 0.95, fo: 0.55 });
    });
    s += scales(345, 445, 4, 4, 15, -25, c);

    // ── Đầu, mỏ, mào ──
    [[[300, 130], [260, 90], [240, 60], [215, 25]], [[306, 126], [290, 80], [285, 50], [270, 12]],
     [[312, 124], [320, 85], [330, 55], [322, 22]]].forEach(function (p, k) {
        const pts = withCurl(cubic(p[0], p[1], p[2], p[3], 24), 12, 1.1, k === 2 ? 1 : -1);
        s += feather(pts, profile(5, 9, 2, 0.4), c, { fo: 0.55, ribEnd: 0.8 });
    });
    s += '<path d="M290 160 C288 128 312 110 338 116 C356 120 366 132 372 142 L404 150 L376 158 C372 170 360 178 346 182 L334 196 L322 186 C300 186 291 176 290 160 Z" fill="' +
        c.fill + '" fill-opacity="0.65" stroke="' + c.line + '" stroke-width="2.4" stroke-linejoin="round"/>';
    s += '<path d="M372 142 L404 150 L376 158 Z M346 182 C350 200 340 214 326 214 C332 204 332 194 334 190" fill="' + c.deep +
        '" fill-opacity="0.45" stroke="' + c.line + '" stroke-width="1.8" stroke-linejoin="round"/>';
    s += '<ellipse cx="345" cy="140" rx="7" ry="5" fill="' + c.light + '" stroke="' + c.deep + '" stroke-width="1.6"/>' +
        '<circle cx="346" cy="140" r="2.6" fill="' + c.deep + '"/>' +
        '<path d="M352 136 C364 128 380 128 392 134 M300 150 C292 138 280 132 266 134" fill="none" stroke="' + c.line + '" stroke-width="1.6" stroke-linecap="round"/>';

    return s;
}

/** Chuỗi SVG một con phượng. mirror=true → quay mặt sang trái (lề phải). */
export function phuongChimSvg(mirror, opt) {
    opt = opt || PHUONG_CHIM_OPTIONS;
    const g = mirror ? '<g transform="translate(' + VB_W + ' 0) scale(-1 1)">' : '<g>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VB_W + ' ' + VB_H + '" preserveAspectRatio="xMidYMin meet"' +
        ' width="100%" height="100%" style="display:block;overflow:visible">' +
        '<g opacity="' + opt.opacity + '">' + g + phoenixBody(opt.colors) + '</g></g></svg>';
}

/* ────────────────────────── Gắn vào trang ────────────────────────── */

const STYLE_ID = 'phuong-chim-decor-style';

function ensureStyle() {
    let st = document.getElementById(STYLE_ID);
    const css = PHUONG_CHIM_OPTIONS.enabled && PHUONG_CHIM_OPTIONS.hideOldSunken
        ? '.rong-phuong-decor .rp-chim-trai,.rong-phuong-decor .rp-chim-phai{display:none !important;}' : '';
    if (!st) {
        st = document.createElement('style');
        st.id = STYLE_ID;
        document.head.appendChild(st);
    }
    if (st.textContent !== css) st.textContent = css;
}

let svgCache = null;

/** Đặt (hoặc cập nhật vị trí) hai con phượng chìm trong một phần tử .tree. */
export function placePhuongChim(strat) {
    ensureStyle();
    strat = strat || document.querySelector('.tree.svg-edges-active');
    if (!strat) return;
    let layer = strat.querySelector(':scope > .phuong-chim-decor');
    if (!PHUONG_CHIM_OPTIONS.enabled) { if (layer) layer.remove(); return; }
    if (!strat.querySelector('.node')) return;

    const W = Math.max(strat.scrollWidth, strat.offsetWidth);
    const H = Math.max(strat.scrollHeight, strat.offsetHeight);
    if (W < 50 || H < 50) return;

    if (!layer) {
        if (!svgCache) svgCache = [phuongChimSvg(false), phuongChimSvg(true)];
        layer = document.createElement('div');
        layer.className = 'phuong-chim-decor';
        layer.setAttribute('aria-hidden', 'true');
        layer.innerHTML = '<div class="pc-item pc-trai">' + svgCache[0] + '</div><div class="pc-item pc-phai">' + svgCache[1] + '</div>';
        strat.insertBefore(layer, strat.firstChild);
    } else if (layer !== strat.firstElementChild) {
        strat.insertBefore(layer, strat.firstChild);
    }
    layer.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + H +
        'px;pointer-events:none;z-index:0;overflow:visible;';

    let h = H * PHUONG_CHIM_OPTIONS.heightRatio;
    let w = h * VB_W / VB_H;
    const maxW = W * PHUONG_CHIM_OPTIONS.maxWidthRatio;
    if (w > maxW) { w = maxW; h = w * VB_H / VB_W; }
    const top = H * PHUONG_CHIM_OPTIONS.topRatio;
    const inset = PHUONG_CHIM_OPTIONS.sideInsetPx;
    [[layer.querySelector('.pc-trai'), inset], [layer.querySelector('.pc-phai'), W - inset - w]].forEach(function (pr) {
        const el = pr[0];
        el.style.cssText = 'position:absolute;display:block;left:' + f(pr[1]) + 'px;top:' + f(top) +
            'px;width:' + f(w) + 'px;height:' + f(h) + 'px;';
    });
}

/* Theo dõi: mỗi khi svg.tree-edges được vẽ lại (thêm/bớt path, đổi kích thước) → đặt lại phượng.
   Dùng chung một observer cho cả trang để bắt luôn bản clone khi xuất ảnh.
   Callback của MutationObserver chạy ở microtask ngay sau lần vẽ, trước khi html2canvas kịp chụp. */
function treeOf(node) {
    if (!node || node.nodeType !== 1) return null;
    if (node.matches && node.matches('.tree.svg-edges-active')) return node;
    return node.closest ? node.closest('.tree.svg-edges-active') : null;
}

function start() {
    ensureStyle();
    document.querySelectorAll('.tree.svg-edges-active').forEach(function (t) { placePhuongChim(t); });
    const mo = new MutationObserver(function (recs) {
        const trees = new Set();
        for (const r of recs) {
            const t = r.target;
            if (t.nodeType !== 1 || (t.closest && t.closest('.phuong-chim-decor'))) continue;
            if (t.matches('svg.tree-edges') || (r.type === 'attributes' && t.matches('.tree.svg-edges-active'))) {
                trees.add(treeOf(t));
            } else if (r.type === 'childList') {
                for (const n of r.addedNodes) {
                    if (n.nodeType !== 1) continue;
                    if (n.matches('.tree.svg-edges-active')) trees.add(n);
                    else if (n.matches('svg.tree-edges')) trees.add(treeOf(n));
                    else n.querySelectorAll('.tree.svg-edges-active').forEach(function (x) { trees.add(x); });
                }
            }
        }
        trees.forEach(function (x) { if (x && x.isConnected) placePhuongChim(x); });
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['width', 'height', 'class'] });
    window.addEventListener('resize', function () {
        document.querySelectorAll('.tree.svg-edges-active').forEach(function (t) { placePhuongChim(t); });
    });
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    window.placePhuongChim = placePhuongChim;
}
