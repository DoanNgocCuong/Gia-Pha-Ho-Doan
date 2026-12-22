/**
 * @module thu-phap-decor
 * @description Câu đối hai lề viết kiểu thư pháp: chữ nét bút (Dancing Script, có dấu tiếng Việt),
 *   màu nâu đỏ, cỡ lớn, viết hoa chữ đầu như bản gốc (bỏ kiểu IN HOA), cột rộng hơn, ẩn dấu câu.
 *
 * - Thêm CSS cho .couplet-outer / .couplet-word sẵn có trong index.html; không sửa chữ câu đối trong file
 *   (dấu câu chỉ được bọc vào span ẩn lúc chạy).
 * - Phông tải từ Google Fonts (cần mạng khi mở trang, giống html2canvas/jsPDF từ CDN).
 *   Không tải được thì rơi về phông viết tay của máy (Segoe Script / Brush Script…).
 * - html2canvas vẽ chữ bằng phông đã nạp nên ảnh/PDF xuất ra có nét thư pháp.
 *
 * Chỉnh: THU_PHAP_OPTIONS. Tắt: enabled = false. Gỡ: xoá dòng script trong index.html.
 */

export const THU_PHAP_OPTIONS = {
    enabled: true,
    fontUrl: 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&display=swap',
    fontFamily: "'Dancing Script', 'Segoe Script', 'Brush Script MT', cursive",
    /** Cỡ chữ (px) và bề rộng cột (px). */
    fontSizePx: 96,
    columnWidthPx: 230,
    color: '#8a2a10',
    /** Viền chữ mảnh màu vàng đậm cho nổi trên nền. */
    shadow: '0 0 1px rgba(120, 60, 10, 0.35)',
    /** Bỏ dấu phẩy/chấm cuối chữ (thư pháp câu đối thường không viết dấu câu). */
    hidePunctuation: true,
};

/** Bọc dấu câu cuối chữ trong span ẩn (không đổi chữ trong index.html, aria-label giữ nguyên). */
function wrapPunctuation() {
    document.querySelectorAll('.couplet-word').forEach(function (w) {
        if (w.querySelector('.tp-dau')) return;
        const m = w.textContent.match(/^(.*?)([,.;:!?]+)$/);
        if (!m) return;
        w.textContent = m[1];
        const sp = document.createElement('span');
        sp.className = 'tp-dau';
        sp.textContent = m[2];
        w.appendChild(sp);
    });
}

function apply() {
    const o = THU_PHAP_OPTIONS;
    wrapPunctuation();
    let st = document.getElementById('thu-phap-decor-style');
    if (!o.enabled) { if (st) st.remove(); return; }
    if (o.fontUrl && !document.getElementById('thu-phap-font')) {
        const ln = document.createElement('link');
        ln.id = 'thu-phap-font';
        ln.rel = 'stylesheet';
        ln.href = o.fontUrl;
        document.head.appendChild(ln);
    }
    if (!st) { st = document.createElement('style'); st.id = 'thu-phap-decor-style'; document.head.appendChild(st); }
    st.textContent =
        '.couplet-outer{' +
        'min-width:' + o.columnWidthPx + 'px !important;max-width:' + o.columnWidthPx + 'px !important;width:' + o.columnWidthPx + 'px !important;' +
        'padding-left:0 !important;padding-right:0 !important;' +
        'font-family:' + o.fontFamily + ' !important;font-weight:700 !important;' +
        'font-size:' + o.fontSizePx + 'px !important;letter-spacing:0 !important;color:' + o.color + ' !important;}' +
        (o.hidePunctuation ? '.couplet-word .tp-dau{display:none;}' : '') +
        '.couplet-word{text-transform:none !important;line-height:1.15 !important;white-space:nowrap;text-shadow:' + o.shadow + ';}';
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
    else apply();
    window.THU_PHAP_OPTIONS = THU_PHAP_OPTIONS;
    window.applyThuPhap = apply;
}
