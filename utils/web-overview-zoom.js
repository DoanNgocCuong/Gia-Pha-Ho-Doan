/**
 * @module web-overview-zoom
 * @description Chế độ Toàn cảnh (Overview / Fit-to-Screen) mặc định khi mở web,
 *   dàn đều câu đối hai bên giống bản xuất in, kéo chuột Pan chống bôi đen chữ,
 *   và thanh điều khiển Zoom giữ tâm nhìn (+ hỗ trợ Ctrl + Lăn chuột).
 *
 * Nguyên lý thiết kế:
 *   - CSS chỉ nhắm vào `body.web-overview-active > #giaPhaExportRegion` (con trực tiếp)
 *     → bản clone off-screen trong `captureTreeSnapshot()` luôn 100% nguyên bản.
 *   - KHÔNG bao giờ tháo/gắn lại `transform` trên DOM thật lúc bấm Xuất Ảnh/PDF
 *     → không race-condition, không nhấp nháy, không kích observer thừa.
 *   - Toàn bộ module hình học (`ghi-chu-decor`, `rong-phuong-decor`, `tree-edges-v2`,
 *     `tree-layout-v2`) đã tự chia hệ số `scale` nên bất biến ở mọi mức zoom.
 *
 * Gỡ hẳn: xoá dòng <script type="module" src="./utils/web-overview-zoom.js"> trong index.html.
 */

const MIN_SCALE = 0.03;
const MAX_SCALE = 2.0;

let isFitMode = true;
let currentScale = 1;
let isInitialized = false;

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
        /* Chỉ áp cho #giaPhaExportRegion trực tiếp trong body → bản clone của html2canvas không bị ảnh hưởng */
        body.web-overview-active > #giaPhaExportRegion {
            width: max-content !important;
            max-width: none !important;
            flex-wrap: nowrap !important;
            transform-origin: top left;
            cursor: grab;
        }
        body.web-overview-active.web-panning > #giaPhaExportRegion,
        body.web-overview-active.web-panning {
            cursor: grabbing !important;
            user-select: none !important;
            -webkit-user-select: none !important;
        }
        body.web-overview-active > #giaPhaExportRegion > .tree-stage {
            flex: 0 0 auto !important;
            width: max-content !important;
            max-width: none !important;
        }
        body.web-overview-active > #giaPhaExportRegion .tree-wrapper {
            overflow: visible !important;
            width: max-content !important;
            min-width: max-content !important;
            cursor: inherit !important;
        }
        body.web-overview-active > #giaPhaExportRegion .couplet-outer {
            width: auto !important;
            min-width: var(--couplet-column-min-width, 5.25rem) !important;
            max-width: var(--couplet-column-max-width, 7rem) !important;
            order: 0 !important;
            user-select: none;
            -webkit-user-select: none;
        }
        body.web-overview-active > #giaPhaExportRegion .gen-label {
            user-select: none;
            -webkit-user-select: none;
        }
        body.web-overview-active > .footer {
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

/**
 * Dàn đều khoảng cách các chữ câu đối trên Web theo đúng chiều cao 1:1 của .tree-stage,
 * khớp đồng nhất với normalizeClonedExportRegionForHtml2Canvas trong tree-export.js.
 */
function syncLiveCoupletGap() {
    const region = getRegion();
    const stage = region && region.querySelector('.tree-stage');
    if (!region || !stage) return;

    const stageH = stage.offsetHeight;
    if (stageH <= 0) return;

    region.querySelectorAll('.couplet-words').forEach((el) => {
        const words = el.querySelectorAll('.couplet-word');
        if (words.length < 2) return;
        const cs = getComputedStyle(el);
        const fontSizePx = parseFloat(cs.fontSize) || 22;
        const lineHPx = parseFloat(cs.lineHeight) || fontSizePx * 1.2;
        const wordsH = words.length * lineHPx;
        const padY = 28;
        const raw = (stageH - wordsH - padY) / (words.length - 1);
        const gapPx = Math.max(12, Math.min(raw, 600));
        el.style.gap = Math.round(gapPx) + 'px';
    });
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

function applyScale(scale, anchor) {
    const region = getRegion();
    if (!region) return;

    const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
    const w = region.offsetWidth;
    const h = region.offsetHeight;
    if (w <= 0 || h <= 0) return;

    let contentX = 0;
    let contentY = 0;
    let anchorClientX = 0;
    let anchorClientY = 0;
    let hasAnchor = false;

    if (anchor && currentScale > 0) {
        const rect = region.getBoundingClientRect();
        anchorClientX = anchor.clientX;
        anchorClientY = anchor.clientY;
        contentX = (anchorClientX - rect.left) / currentScale;
        contentY = (anchorClientY - rect.top) / currentScale;
        hasAnchor = true;
    }

    currentScale = clamped;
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

    if (hasAnchor) {
        const nextRect = region.getBoundingClientRect();
        const targetScreenX = nextRect.left + contentX * clamped;
        const targetScreenY = nextRect.top + contentY * clamped;
        window.scrollBy({
            left: targetScreenX - anchorClientX,
            top: targetScreenY - anchorClientY,
            behavior: 'instant'
        });
    }

    updateBarUi();
}

function computeFitScale(region) {
    const w = region.offsetWidth;
    const h = region.offsetHeight;
    if (w <= 0 || h <= 0) return 1;

    const availW = Math.max(240, window.innerWidth - 28);
    // Chừa 56px phía dưới cho thanh Zoom & dải nút Export + lề trên/footer
    const availH = Math.max(240, window.innerHeight - 92);
    return Math.max(MIN_SCALE, Math.min(availW / w, availH / h, 1));
}

function getViewportCenterAnchor() {
    return {
        clientX: window.innerWidth / 2,
        clientY: (window.innerHeight - 56) / 2
    };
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
        syncLiveCoupletGap();
        applyScale(computeFitScale(region));
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    });

    document.getElementById('webZoomOutBtn').addEventListener('click', () => {
        isFitMode = false;
        document.body.classList.add('web-overview-active');
        applyScale(currentScale * 0.75, getViewportCenterAnchor());
    });

    document.getElementById('webZoomInBtn').addEventListener('click', () => {
        isFitMode = false;
        document.body.classList.add('web-overview-active');
        applyScale(currentScale * 1.35, getViewportCenterAnchor());
    });

    document.getElementById('webZoom100Btn').addEventListener('click', () => {
        isFitMode = false;
        document.body.classList.add('web-overview-active');
        applyScale(1, getViewportCenterAnchor());
    });
}

function initWindowPanAndWheelZoom() {
    const region = getRegion();
    if (!region || region.__webPanInit) return;
    region.__webPanInit = true;

    let isPanning = false;
    let startX = 0;
    let startY = 0;
    let startScrollX = 0;
    let startScrollY = 0;

    region.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        isPanning = true;
        startX = e.clientX;
        startY = e.clientY;
        startScrollX = window.scrollX;
        startScrollY = window.scrollY;
        document.body.classList.add('web-panning');
        e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
        if (!isPanning) return;
        e.preventDefault();
        window.scrollTo({
            left: startScrollX - (e.clientX - startX),
            top: startScrollY - (e.clientY - startY),
            behavior: 'instant'
        });
    });

    const endPan = () => {
        if (!isPanning) return;
        isPanning = false;
        document.body.classList.remove('web-panning');
    };
    window.addEventListener('mouseup', endPan);
    window.addEventListener('mouseleave', endPan);

    // Ctrl + Lăn chuột (hoặc pinch trackpad) → zoom mượt ngay tại vị trí con trỏ
    window.addEventListener('wheel', (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        if (!document.body.classList.contains('web-overview-active')) return;
        e.preventDefault();
        isFitMode = false;
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        applyScale(currentScale * factor, { clientX: e.clientX, clientY: e.clientY });
    }, { passive: false });
}

function fitWhenReady() {
    const region = getRegion();
    if (!region) return;
    syncLiveCoupletGap();
    if (isFitMode) {
        applyScale(computeFitScale(region));
    }
}

function waitForTreeAndInit() {
    if (isInitialized) return;
    ensureStyle();
    createZoomBar();
    dockExportButtons();

    // Bật width: max-content ngay từ đầu để .tree-wrapper không bao giờ bị co về 0px
    document.body.classList.add('web-overview-active');
    initWindowPanAndWheelZoom();

    const treeRoot = document.getElementById('treeRoot');
    if (!treeRoot) return;

    let started = false;
    let rafPending = 0;
    const scheduleSync = () => {
        if (rafPending) return;
        rafPending = requestAnimationFrame(() => {
            rafPending = 0;
            fitWhenReady();
        });
    };

    const startOverview = () => {
        if (started) return;
        started = true;
        isInitialized = true;
        dockExportButtons();

        // Đồng bộ câu đối & áp Fit Overview ngay sau frame layout hoàn tất
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                fitWhenReady();
            });
        });

        // Theo dõi khi chiều cao nội dung cây (.tree-stage) ổn định lại sau khi banner/decor render
        const stage = document.querySelector('.tree-stage');
        if (stage && typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(scheduleSync).observe(stage);
        }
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
}

let resizeTimer = null;
window.addEventListener('resize', () => {
    if (!isInitialized || !isFitMode) return;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        const region = getRegion();
        if (region && isFitMode) {
            applyScale(computeFitScale(region));
        }
    }, 150);
});

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForTreeAndInit);
} else {
    waitForTreeAndInit();
}
