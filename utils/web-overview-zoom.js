/**
 * @module web-overview-zoom
 * @description Chế độ Toàn cảnh (Overview / Fit-to-Screen) mặc định khi mở web,
 *   kèm thanh công cụ phóng to / thu nhỏ nổi ở góc dưới trái và dải nút xuất gọn ở góc dưới phải.
 *
 * Nguyên tắc chống lệch tọa độ:
 *   1. Mở rộng khung #giaPhaExportRegion về kích thước thật (width: max-content) trước,
 *      khi CHƯA gắn transform: scale(...) → tất cả module (edges, rồng, hạc rùa, biển tiêu đề,
 *      bảng ghi chú, nhãn đời, viền hồi văn) đo và vẽ ở đúng tỉ lệ 1:1 gốc.
 *   2. Chỉ sau khi toàn bộ lớp đã vẽ ổn định mới áp transform: scale(fitScale).
 *   3. Khi xuất Ảnh PNG / PDF hoặc In, tự tạm gỡ transform để giữ nguyên 100% chất lượng bạt in.
 *
 * Gỡ hẳn: xoá dòng <script type="module" src="./utils/web-overview-zoom.js"> trong index.html.
 */

const MIN_SCALE = 0.03;
const MAX_SCALE = 2.0;

let isFitMode = true;
let currentScale = 1;
let isExporting = false;
let isInitialized = false;
let isRefreshing1x = false;

function ensureStyle() {
    if (document.getElementById('web-overview-zoom-style')) return;
    const st = document.createElement('style');
    st.id = 'web-overview-zoom-style';
    st.textContent = `
        body.web-overview-active {
            padding: 12px 12px 58px 12px !important;
            overflow: auto;
            align-items: flex-start !important;
        }
        body.web-overview-active #giaPhaExportRegion {
            width: max-content !important;
            max-width: none !important;
            flex-wrap: nowrap !important;
            transform-origin: top left;
        }
        body.web-overview-active #giaPhaExportRegion > .tree-stage {
            flex: 0 0 auto !important;
            width: max-content !important;
            max-width: none !important;
        }
        body.web-overview-active .tree-wrapper {
            overflow: visible !important;
            width: max-content !important;
            min-width: max-content !important;
        }
        body.web-overview-active .couplet-outer {
            width: auto !important;
            min-width: var(--couplet-column-min-width, 5.25rem) !important;
            max-width: var(--couplet-column-max-width, 7rem) !important;
            order: 0 !important;
        }
        body.web-overview-active .couplet-outer-right {
            order: 0 !important;
        }
        body.web-overview-active .footer {
            align-self: center;
            margin-top: 8px;
            font-size: 12px;
        }

        /* Dàn gọn 5 nút xuất thành 1 hàng ngang góc dưới phải để không che phả đồ */
        .web-export-dock {
            position: fixed;
            right: 12px;
            bottom: 10px;
            z-index: 9999;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 6px;
            background: rgba(255, 255, 255, 0.94);
            border: 1px solid #c8c8c6;
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.14);
            backdrop-filter: blur(6px);
        }
        .web-export-dock .export-btn,
        .web-export-dock .export-data-btn {
            position: static !important;
            right: auto !important;
            bottom: auto !important;
            margin: 0 !important;
            padding: 6px 10px !important;
            font-size: 12px !important;
            line-height: 1.2 !important;
            border-radius: 6px !important;
            box-shadow: none !important;
            white-space: nowrap !important;
        }

        .web-zoom-bar {
            position: fixed;
            left: 12px;
            bottom: 10px;
            z-index: 9999;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 4px 6px;
            background: rgba(255, 255, 255, 0.94);
            border: 1px solid #c8c8c6;
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.14);
            backdrop-filter: blur(6px);
            font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif;
            font-size: 12px;
            color: #111;
            user-select: none;
        }
        .web-zoom-bar button {
            border: 1px solid #d0d0ce;
            background: #ffffff;
            color: #111111;
            border-radius: 6px;
            padding: 5px 9px;
            font-size: 12px;
            font-weight: 600;
            line-height: 1.2;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease;
        }
        .web-zoom-bar button:hover {
            background: #f3f1eb;
            border-color: #a8191c;
        }
        .web-zoom-bar button.is-active {
            background: #a8191c;
            border-color: #7a0a0e;
            color: #ffffff;
        }
        .web-zoom-bar .web-zoom-pct {
            min-width: 42px;
            text-align: center;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
            color: #1a1a1a;
        }
        @media (max-width: 900px) {
            .web-export-dock {
                max-width: calc(100vw - 240px);
                overflow-x: auto;
            }
        }
        @media print {
            .web-zoom-bar,
            .web-export-dock {
                display: none !important;
            }
        }
    `;
    document.head.appendChild(st);
}

function getRegion() {
    return document.getElementById('giaPhaExportRegion');
}

function dockExportButtons() {
    if (document.getElementById('webExportDock')) return;
    const ids = ['openJsonViewerBtn', 'exportJsonBtn', 'exportYamlBtn', 'exportPdfBtn', 'exportBtn'];
    const btns = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!btns.length) return;

    const dock = document.createElement('div');
    dock.id = 'webExportDock';
    dock.className = 'web-export-dock';
    btns.forEach((b) => dock.appendChild(b));
    document.body.appendChild(dock);
}

function updateBarUi() {
    const pctEl = document.getElementById('webZoomPct');
    const fitBtn = document.getElementById('webZoomFitBtn');
    const fullBtn = document.getElementById('webZoom100Btn');
    if (pctEl) {
        const pct = Math.round(currentScale * 100);
        pctEl.textContent = (pct < 1 ? (currentScale * 100).toFixed(1) : String(pct)) + '%';
    }
    if (fitBtn) fitBtn.classList.toggle('is-active', isFitMode);
    if (fullBtn) fullBtn.classList.toggle('is-active', !isFitMode && Math.abs(currentScale - 1) < 0.01);
}

function clearTransform(region) {
    if (!region) return;
    region.style.transform = '';
    region.style.marginLeft = '';
    region.style.marginRight = '';
    region.style.marginBottom = '';
}

function applyScale(scale) {
    const region = getRegion();
    if (!region || isExporting) return;

    const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
    currentScale = clamped;

    const w = region.offsetWidth;
    const h = region.offsetHeight;
    if (w <= 0 || h <= 0) return;

    const scaledW = w * clamped;
    const scaledH = h * clamped;
    const availW = Math.max(200, window.innerWidth - 24);

    region.style.transform = 'scale(' + clamped + ')';
    region.style.marginRight = (-Math.round(w - scaledW)) + 'px';
    region.style.marginBottom = (-Math.round(h - scaledH)) + 'px';

    if (scaledW < availW) {
        region.style.marginLeft = Math.floor((availW - scaledW) / 2) + 'px';
    } else {
        region.style.marginLeft = '0px';
    }

    updateBarUi();
}

function computeFitScale(region) {
    const w = region.offsetWidth;
    const h = region.offsetHeight;
    if (w <= 0 || h <= 0) return 1;

    const availW = Math.max(240, window.innerWidth - 28);
    // Chừa 56px phía dưới cho thanh Zoom & dải nút Export + 24px lề trên/footer
    const availH = Math.max(240, window.innerHeight - 92);
    return Math.max(MIN_SCALE, Math.min(availW / w, availH / h, 1));
}

/**
 * Mở rộng khung về kích thước thật 1:1 (không có transform), chờ tất cả module
 * vẽ lại xong đúng tọa độ, RỒI MỚI thu nhỏ bằng transform: scale().
 */
function redrawAt1xThenFit() {
    const region = getRegion();
    if (!region || isExporting || isRefreshing1x) return;

    isRefreshing1x = true;
    isFitMode = true;
    document.body.classList.add('web-overview-active');
    clearTransform(region);

    requestAnimationFrame(() => {
        // Kích các listener resize (edges, rồng, hạc rùa, viền, ghi chú) ở đúng tỉ lệ 1:1
        window.dispatchEvent(new Event('resize'));
        setTimeout(() => {
            isRefreshing1x = false;
            if (!isExporting && isFitMode) {
                applyScale(computeFitScale(region));
            }
        }, 700);
    });
}

function createZoomBar() {
    if (document.getElementById('webZoomBar')) return;
    const bar = document.createElement('div');
    bar.id = 'webZoomBar';
    bar.className = 'web-zoom-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Điều khiển thu phóng phả đồ');
    bar.innerHTML = [
        '<button type="button" id="webZoomFitBtn" title="Xem toàn cảnh vừa màn hình">🖼 Toàn cảnh</button>',
        '<button type="button" id="webZoomOutBtn" title="Thu nhỏ">−</button>',
        '<span class="web-zoom-pct" id="webZoomPct">100%</span>',
        '<button type="button" id="webZoomInBtn" title="Phóng to">+</button>',
        '<button type="button" id="webZoom100Btn" title="Xem kích thước thật 100%">100%</button>',
    ].join('');
    document.body.appendChild(bar);

    document.getElementById('webZoomFitBtn').addEventListener('click', () => {
        const region = getRegion();
        if (!region) return;
        isFitMode = true;
        document.body.classList.add('web-overview-active');
        applyScale(computeFitScale(region));
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    });

    document.getElementById('webZoomOutBtn').addEventListener('click', () => {
        isFitMode = false;
        document.body.classList.add('web-overview-active');
        applyScale(currentScale * 0.75);
    });

    document.getElementById('webZoomInBtn').addEventListener('click', () => {
        isFitMode = false;
        document.body.classList.add('web-overview-active');
        applyScale(currentScale * 1.35);
    });

    document.getElementById('webZoom100Btn').addEventListener('click', () => {
        isFitMode = false;
        document.body.classList.add('web-overview-active');
        applyScale(1);
    });
}

function wrapExportFn(name) {
    const original = window[name];
    if (typeof original !== 'function' || original.__webOverviewWrapped) return;

    const wrapped = async function (...args) {
        const region = getRegion();
        const prevActive = document.body.classList.contains('web-overview-active');
        const prevFit = isFitMode;
        const prevScale = currentScale;

        isExporting = true;
        document.body.classList.remove('web-overview-active');
        clearTransform(region);

        try {
            return await original.apply(this, args);
        } finally {
            isExporting = false;
            if (prevActive) {
                document.body.classList.add('web-overview-active');
                isFitMode = prevFit;
                if (prevFit) {
                    applyScale(computeFitScale(region));
                } else {
                    applyScale(prevScale);
                }
            }
        }
    };
    wrapped.__webOverviewWrapped = true;
    window[name] = wrapped;
}

function hookExports() {
    wrapExportFn('exportImage');
    wrapExportFn('exportPdf');
}

function waitForTreeAndInit() {
    if (isInitialized) return;
    ensureStyle();
    createZoomBar();
    dockExportButtons();

    // Bật width: max-content NGAY TỪ ĐẦU (chưa transform) để mọi module layout/decor
    // tính đúng ngay lần render đầu tiên ở tỉ lệ 1:1.
    document.body.classList.add('web-overview-active');

    const treeRoot = document.getElementById('treeRoot');
    if (!treeRoot) return;

    let started = false;
    const startOverview = () => {
        if (started) return;
        started = true;
        isInitialized = true;
        dockExportButtons();
        hookExports();

        // Đợi các module decor (banner, rồng, hạc rùa, viền, ghi chú) vẽ xong ở 1:1 rồi mới scale
        setTimeout(() => {
            if (!isExporting && isFitMode) {
                redrawAt1xThenFit();
            }
        }, 900);
    };

    if (treeRoot.querySelector('.node') && treeRoot.querySelector('svg.tree-edges')) {
        startOverview();
        return;
    }

    const observer = new MutationObserver(() => {
        if (treeRoot.querySelector('.node') && treeRoot.querySelector('svg.tree-edges')) {
            observer.disconnect();
            startOverview();
        }
    });
    observer.observe(treeRoot, { childList: true, subtree: true });

    setTimeout(() => {
        observer.disconnect();
        startOverview();
    }, 3500);
}

let resizeTimer = null;
window.addEventListener('resize', () => {
    if (!isInitialized || isExporting || isRefreshing1x || !isFitMode) return;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        const region = getRegion();
        if (region && isFitMode && !isExporting && !isRefreshing1x) {
            applyScale(computeFitScale(region));
        }
    }, 150);
});

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForTreeAndInit);
} else {
    waitForTreeAndInit();
}
