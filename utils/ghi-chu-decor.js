/**
 * @module ghi-chu-decor
 * @description Ô "GHI CHÚ" ở giữa đáy băng rôn, ngay trên dải hoa sen: giải thích NS / NM và màu ô cụ ông / cụ bà.
 *
 * - Nội dung: GHI_CHU_OPTIONS.columns (đoạn người dùng viết). Để null thì lấy "legend" trong data/GiaPhaHoDoan.json (vd "NS: Năm sinh, NM: Năm mất; màu xanh: cụ ông, màu hồng: cụ bà").
 *   Mục có chữ "màu ..." được vẽ kèm ô màu lấy đúng màu nền/viền của ô nam/nữ đang hiển thị.
 * - Là một <div> HTML đặt tuyệt đối trong .tree (căn giữa bề rộng cây, giữa hàng đời cuối và dải sen) → cuộn theo cây
 *   khi xem, bản clone khi xuất giữ nguyên vị trí, html2canvas chụp được.
 * - Cỡ chữ theo độ dày viền của nen-vien-decor.js (data-nv-t), rồi tự thu nhỏ để ô nằm gọn giữa dải sen và
 *   hàng đời cuối (không đè lên ô nào); căn giữa khoảng trống đó.
 *
 * Chỉnh: GHI_CHU_OPTIONS. Tắt: enabled = false. Gỡ: xoá dòng script trong index.html.
 */

export const GHI_CHU_OPTIONS = {
    enabled: true,
    title: 'GHI CHÚ',
    /** Nội dung theo đúng lời người dùng (2026-11-24), chia cột/dòng cho dễ đọc; chữ giữ nguyên.
     *  Mỗi cột là một mảng dòng. Để null thì lấy "legend" trong JSON như trước. */
    columns: [
        [
            'NS: NĂM SINH, NM: NĂM MẤT (TÍNH THEO ÂM LỊCH);',
            'MÀU XANH: CỤ ÔNG, MÀU HỒNG: CỤ BÀ;',
            '+ CB1: CON BÀ 1, CB2: CON BÀ HAI, CB3: CON BÀ BA; CB4: CON BÀ TƯ.',
            '+ TRƯỞNG HỌ ÔNG ĐOÀN VĂN CẨM.',
        ],
        [
            '+ GIÚP ĐIỀU HÀNH CÔNG VIỆC THƯỜNG XUYÊN ÔNG ĐOÀN VĂN MÂU.',
            '+ THỐNG KÊ VÀ CHỊU TRÁCH NHIỆM NỘI DUNG: CÁC ÔNG TRƯỞNG TỪNG NGÀNH.',
            '+ TỔNG HỢP – THIẾT KẾ TOÀN BỘ NỘI DUNG GIA PHẢ ÔNG ĐOÀN VĂN NGẬN.',
            '+ THIẾT KẾ KỸ THUẬT DỰNG GIA SƠ ĐỒ GIA PHẢ ÔNG ĐOÀN NGỌC CƯỜNG.',
        ],
    ],
    /** Cỡ chữ = tỉ lệ độ dày viền. */
    fontRatio: 0.42,
    /** Cỡ chữ nhỏ nhất (px) khi phải thu cho vừa. */
    minFontPx: 14,
    /** Khoảng cách tối thiểu từ đáy hàng đời cuối tới mép trên ô = tỉ lệ độ dày viền. */
    clearRatio: 0.3,
    /** Ô không rộng quá tỉ lệ này của vùng in. */
    maxWidthRatio: 0.7,
    /** Khoảng cách đáy ô tới mép trên dải sen = tỉ lệ độ dày viền. */
    gapRatio: 0.15,
    colors: {
        bg: '#fffaf0',
        frame: '#8f1d16',      // viền đỏ nâu ngoài
        gold: '#c79a3a',       // chỉ vàng trong, vạch chia cột
        title: '#a8191c',
        text: '#4a2810',
        bullet: '#a8191c',
    },
};

const ID = 'ghiChuDecor';

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

let legendItems = null;
function loadItems() {
    if (GHI_CHU_OPTIONS.columns) return Promise.resolve(null);
    if (legendItems) return Promise.resolve(legendItems);
    return fetch('./data/GiaPhaHoDoan.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
        let s = Array.isArray(d.legend) ? d.legend.join('; ') : (d.legend || '');
        s = String(s).replace(/^\s*Ghi chú\s*:\s*/i, '');
        legendItems = s.split(/\s*[;,]\s*/).filter(Boolean).map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
        return legendItems;
    }).catch(function () { legendItems = []; return legendItems; });
}

/** Màu nền/viền thật của ô nam/nữ (đọc từ ô đang hiển thị), có giá trị dự phòng. */
function swatchColors(kind) {
    const fb = kind === 'female' ? ['#f8eef3', '#c49aad'] : ['#eef4fa', '#8aa4c0'];
    const n = document.querySelector('.tree .node.' + kind);
    if (!n) return fb;
    const cs = getComputedStyle(n);
    return [cs.backgroundColor || fb[0], cs.borderTopColor || fb[1]];
}

/** Một dòng chữ giữ nguyên; dấu "+" đầu dòng tô đỏ; chèn ô màu ngay trước "MÀU XANH" / "MÀU HỒNG". */
function lineHtml(txt, fs) {
    const c = GHI_CHU_OPTIONS.colors;
    let h = esc(txt);
    const sw = function (kind) {
        const k = swatchColors(kind);
        return '<span style="display:inline-block;width:' + f1(fs * 1.15) + 'px;height:' + f1(fs * 0.78) + 'px;margin-right:' + f1(fs * 0.3) +
            'px;vertical-align:-' + f1(fs * 0.04) + 'px;background:' + k[0] + ';border:' + f1(Math.max(1, fs * 0.07)) + 'px solid ' + k[1] +
            ';border-radius:' + f1(fs * 0.12) + 'px;"></span>';
    };
    h = h.replace('MÀU XANH', sw('male') + 'MÀU XANH').replace('MÀU HỒNG', sw('female') + 'MÀU HỒNG');
    h = h.replace(/^\+\s*/, '<span style="color:' + c.bullet + ';font-weight:700;margin-right:' + f1(fs * 0.3) + 'px;">+</span>');
    return '<div style="white-space:nowrap;line-height:1.35;">' + h + '</div>';
}

function f1(n) { return Math.round(n * 10) / 10; }

/**
 * Bảng ghi chú kiểu biển gỗ: viền đỏ nâu + chỉ vàng trong, bốn góc ô vuông vàng,
 * tiêu đề "GHI CHÚ" giữa có hai vạch vàng, nội dung hai cột cân nhau ngăn bằng vạch vàng.
 */
function render(box, cols, fs) {
    const o = GHI_CHU_OPTIONS, c = o.colors;
    const bw = Math.max(2, Math.round(fs * 0.14));        // viền ngoài
    const corner = Math.round(fs * 0.55);
    const corners = [['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']].map(function (p) {
        return '<div style="position:absolute;' + p[0] + ':-' + Math.round(corner / 2 + bw / 2) + 'px;' + p[1] + ':-' + Math.round(corner / 2 + bw / 2) +
            'px;width:' + corner + 'px;height:' + corner + 'px;background:' + c.gold + ';border:' + Math.max(1, Math.round(bw * 0.6)) + 'px solid ' + c.frame +
            ';transform:rotate(45deg);"></div>';
    }).join('');
    const rule = '<div style="flex:1 1 auto;height:0;border-top:' + Math.max(1, Math.round(fs * 0.06)) + 'px solid ' + c.gold + ';"></div>';
    const header =
        '<div style="display:flex;align-items:center;gap:' + Math.round(fs * 0.7) + 'px;margin-bottom:' + Math.round(fs * 0.45) + 'px;">' +
        rule +
        '<div style="font-family:\'Times New Roman\',Times,serif;font-weight:700;font-size:' + Math.round(fs * 1.45) + 'px;letter-spacing:' +
        f1(fs * 0.25) + 'px;color:' + c.title + ';line-height:1;">' + esc(o.title) + '</div>' +
        rule + '</div>';
    const body =
        '<div style="display:flex;align-items:flex-start;justify-content:center;">' +
        cols.map(function (col, i) {
            return '<div style="display:flex;flex-direction:column;gap:' + Math.round(fs * 0.12) + 'px;' +
                (i ? 'margin-left:' + Math.round(fs * 1.1) + 'px;padding-left:' + Math.round(fs * 1.1) + 'px;border-left:' +
                    Math.max(1, Math.round(fs * 0.06)) + 'px solid ' + c.gold + ';' : '') + '">' +
                col.map(function (t) { return lineHtml(t, fs); }).join('') + '</div>';
        }).join('') + '</div>';
    box.innerHTML =
        corners +
        '<div style="border:' + Math.max(1, Math.round(fs * 0.06)) + 'px solid ' + c.gold + ';border-radius:' + Math.round(fs * 0.12) + 'px;' +
        'padding:' + Math.round(fs * 0.6) + 'px ' + Math.round(fs * 1.3) + 'px ' + Math.round(fs * 0.7) + 'px;">' +
        header + body + '</div>';
}

function boxCss(fs, bottom) {
    const c = GHI_CHU_OPTIONS.colors;
    const bw = Math.max(2, Math.round(fs * 0.14));
    return 'position:absolute;left:50%;top:0;transform:translateX(-50%);z-index:3;pointer-events:none;' +
        'white-space:nowrap;padding:' + Math.round(fs * 0.22) + 'px;' +
        'background:' + c.bg + ';color:' + c.text + ';' +
        'font-family:\'Times New Roman\',Times,serif;font-weight:700;font-size:' + fs + 'px;letter-spacing:' + f1(fs * 0.02) + 'px;' +
        'border:' + bw + 'px solid ' + c.frame + ';border-radius:' + Math.round(fs * 0.18) + 'px;';
}

/** Đáy ô thấp nhất của cây trong hệ tọa độ nội bộ 1:1 của .tree, -Infinity nếu chưa có ô. */
function lastRowBottom(tree, trTop, scale) {
    let maxB = -Infinity;
    const s = scale || 1;
    tree.querySelectorAll('.node').forEach(function (n) {
        const r = n.getBoundingClientRect();
        if (r.height > 0) {
            const b = (r.bottom - trTop) / s;
            if (b > maxB) maxB = b;
        }
    });
    return maxB;
}

let lastKey = '';
/**
 * Đặt ô vào trong .tree (cuộn theo cây khi xem, đúng chỗ khi xuất), căn giữa theo bề rộng cây,
 * nằm gọn giữa hàng đời cuối và mép trên dải sen; chữ tự thu nếu không đủ chỗ.
 * Bất biến với mọi mức transform: scale(...) trên #giaPhaExportRegion.
 */
export function placeGhiChu() {
    const region = document.getElementById('giaPhaExportRegion');
    const tree = region && region.querySelector('.tree.svg-edges-active');
    let box = document.getElementById(ID);
    const o = GHI_CHU_OPTIONS;
    if (!region || !tree || !o.enabled) { if (box && !o.enabled) box.remove(); return; }
    if (region.offsetWidth <= 0 || tree.offsetWidth <= 0) return;

    const cols = o.columns || (legendItems && legendItems.length ? [legendItems] : null);
    const regRect = region.getBoundingClientRect();
    const tr = tree.getBoundingClientRect();
    const scale = (regRect.width / region.offsetWidth) || 1;
    const nodeBottomInTree = lastRowBottom(tree, tr.top, scale);
    if (!cols || nodeBottomInTree === -Infinity) return;

    const T = parseFloat(region.dataset.nvT || '0') || 120;
    const nv = window.NEN_VIEN_OPTIONS;
    const lotusH = nv && nv.lotus ? T * nv.lotusHeightRatio : 0;

    if (!box || box.parentNode !== tree) {
        if (box) box.remove();
        box = document.createElement('div');
        box.id = ID;
        box.className = 'ghi-chu-decor';
        tree.appendChild(box);
    }

    const regionBottomInTree = (regRect.bottom - tr.top) / scale;
    const lotusTopInTree = regionBottomInTree - T - lotusH;
    const yTop = nodeBottomInTree + T * o.clearRatio;      // mép trên được phép (hệ 1:1)
    const yBot = lotusTopInTree - T * o.gapRatio;          // mép dưới được phép (hệ 1:1)
    const avail = yBot - yTop;
    const W = Math.max(tree.scrollWidth, tree.offsetWidth);
    const key = [T, Math.round(avail), Math.round(W), Math.round(yTop), JSON.stringify(cols)].join('#');
    if (key === lastKey && box.firstChild) return;
    lastKey = key;

    let fs = Math.max(o.minFontPx, Math.round(T * o.fontRatio));
    render(box, cols, fs);
    box.style.cssText = boxCss(fs, 0);
    const h = box.offsetHeight, w = box.offsetWidth;
    const k = Math.min(1, avail > 0 ? avail / h : 1, (W * o.maxWidthRatio) / w);
    if (k < 1) {
        fs = Math.max(o.minFontPx, Math.floor(fs * k));
        render(box, cols, fs);
        box.style.cssText = boxCss(fs, 0);
    }
    const top = yTop + Math.max(0, avail - box.offsetHeight) / 2;   // căn giữa khoảng trống (hệ 1:1)
    box.style.bottom = '';
    box.style.top = Math.round(top) + 'px';
    box.style.left = Math.round(W / 2) + 'px';
    box.dataset.fs = String(fs);
}

let pending = 0;
function schedule() {
    if (pending) cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () { pending = 0; placeGhiChu(); });
}

function start() {
    loadItems().then(function () {
        placeGhiChu();
        const region = document.getElementById('giaPhaExportRegion');
        if (!region) return;
        // Độ dày viền đổi, cây dựng lại (đường nối vẽ lại), cỡ vùng in đổi → đặt lại.
        new MutationObserver(function (recs) {
            for (const r of recs) {
                const t = r.target;
                if (t.nodeType === 1 && t.closest && t.closest('#' + ID)) continue;
                if (r.attributeName === 'data-nv-t' || (r.type === 'childList' && !t.closest('#' + ID) && !document.getElementById(ID)) || (t.matches && (t.matches('svg.tree-edges') || t.closest('svg.tree-edges')))) { schedule(); return; }
            }
        }).observe(region, { attributes: true, attributeFilter: ['data-nv-t', 'width', 'height'], childList: true, subtree: true });
        if (typeof ResizeObserver !== 'undefined') {
            const observeTarget = region.querySelector('.tree') || region.querySelector('.tree-stage') || region;
            new ResizeObserver(schedule).observe(observeTarget);
        }
        setTimeout(schedule, 1500);
    });
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    window.placeGhiChu = placeGhiChu;
    window.GHI_CHU_OPTIONS = GHI_CHU_OPTIONS;
}
