/**
 * @module tree-edges
 * @description SVG edge (arrow) drawing for the family tree.
 *
 * Dependencies:
 *   - tree-state.js (reads `treeState.stratifiedGraphModel`,
 *                    reads/writes `treeState.edgesRedrawScheduled`)
 *
 * APPROACH: "Orthogonal bus" — classic org-chart routing.
 *
 * Each parent→child connection is a 3-segment orthogonal path:
 *   1. Vertical drop from parent bottom center to a horizontal bus line
 *   2. Horizontal bus segment to the child's X position
 *   3. Vertical drop from bus into child top center (arrowhead lands here)
 *
 * The bus Y for each parent's children sits midway between the parent's
 * bottom and the topmost child's top. Because sibling/parent ordering is
 * monotonic (eldest → youngest, left → right), the X-ranges of different
 * parents' children are DISJOINT — so all buses on the same generation
 * can share Y without overlapping.
 *
 * Each parent's edges use a DISTINCT, VIBRANT color (not gray shades),
 * making it trivially easy to trace which children belong to which parent.
 */

import { treeState } from './tree-state-v2.js';
import { giaPhaLog } from './print-config-v2.js';
import { placeRongPhuongDecor } from './rong-phuong-decor.js';

// ── Constants ─────────────────────────────────────────────────────────────────

/**
 * Vibrant, print-friendly palette. Adjacent parents get maximally
 * different colors so overlapping curves are easily distinguishable.
 */
const EDGE_COLOR_PALETTE = [
    '#1d4ed8', // blue
    '#dc2626', // red
    '#15803d', // green
    '#7e22ce', // purple
    '#ea580c', // orange
    '#0e7490', // teal
    '#be185d', // magenta
    '#4d7c0f', // olive
    '#7c2d12', // brown
    '#0f172a', // navy-black
    '#a16207', // mustard
    '#64748b', // slate
];

/** Bo góc đường nối (px). Đoán: 6. */
const CORNER_RADIUS = 6;

/** Khoảng ngang tối thiểu (px) giữa hai nhà cùng làn. */
const LANE_X_MARGIN = 6;

/** Bước làn tối đa (px). */
const MAX_LANE_STEP = 14;

/** SVG stroke width for all edges (px). */
const EDGE_STROKE_WIDTH = 1.6;

/** Vertical offset (px) from parent bottom to the first lane (lane 0). */
const LANE_BASE_OFFSET = 12;

/** Vertical step (px) between adjacent lanes — lane i sits LANE_STEP px below lane i-1. */
const LANE_STEP = 8;

/** Lanes wrap modulo this number. Caps the vertical footprint of the lane stack. */
const MAX_LANES = 25;

/** Minimum px gap required between the last lane and the topmost child. */
const LANE_TAIL_CLEARANCE = 12;

// ── Arrow markers ────────────────────────────────────────────────────────────

function markerIdForEdge(hex) {
    return 'gp-arrow-' + String(hex).replace(/#/g, '');
}

function ensureArrowMarkersForColors(svg, colors) {
    var defs = svg.querySelector('defs');
    if (!defs) {
        defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        svg.insertBefore(defs, svg.firstChild);
    }
    colors.forEach(function (color) {
        var id = markerIdForEdge(color);
        if (defs.querySelector('[id="' + id + '"]')) return;

        var marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
        marker.setAttribute('id', id);
        marker.setAttribute('markerWidth', '8');
        marker.setAttribute('markerHeight', '8');
        marker.setAttribute('refX', '7');
        marker.setAttribute('refY', '3');
        marker.setAttribute('orient', 'auto');
        marker.setAttribute('markerUnits', 'strokeWidth');
        var arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arrowPath.setAttribute('d', 'M0,0 L0,6 L7,3 z');
        arrowPath.setAttribute('fill', color);
        marker.appendChild(arrowPath);
        defs.appendChild(marker);
    });
}

// ── Xếp làn giảm cắt chéo ────────────────────────────────────────────────────
//
// Hai nhà A, B cùng đời có khoảng ngang chồng nhau. Nếu làn A nằm TRÊN làn B:
//   - thanh ngang A cắt thân dọc của cha B khi cha B nằm trong khoảng của A;
//   - thanh ngang B cắt các đường xuống con của A nằm trong khoảng của B.
// Tính "giá" hai cách xếp cho từng cặp, tìm thứ tự trên→dưới ít giá nhất
// (sắp ban đầu + dời từng nhà tới chỗ tốt hơn), rồi dồn làn: nhà nào không chồng
// nhau thì được dùng chung làn.
function assignLanesMinCross(pids, byParent, ext, parentLane) {
    var n = pids.length;
    if (!n) return 0;
    var px = [], kids = [], lo = [], hi = [];
    pids.forEach(function (pid, i) {
        px[i] = byParent[pid][0].p.cx;
        kids[i] = byParent[pid].map(function (e) { return e.c.cx; });
        lo[i] = ext[pid].lo; hi[i] = ext[pid].hi;
    });
    function inside(x, j) { return x > lo[j] + 0.5 && x < hi[j] - 0.5; }
    function overlap(i, j) { return lo[i] <= hi[j] + LANE_X_MARGIN && lo[j] <= hi[i] + LANE_X_MARGIN; }
    // w[i][j] = số chỗ cắt nếu i nằm trên j
    var w = [], ov = [];
    for (var i = 0; i < n; i++) { w[i] = []; ov[i] = []; }
    for (var a = 0; a < n; a++) {
        for (var b = a + 1; b < n; b++) {
            var o = overlap(a, b);
            ov[a][b] = ov[b][a] = o;
            if (!o) { w[a][b] = w[b][a] = 0; continue; }
            var ab = inside(px[b], a) ? 1 : 0, ba = inside(px[a], b) ? 1 : 0;
            kids[a].forEach(function (x) { if (inside(x, b)) ab++; });
            kids[b].forEach(function (x) { if (inside(x, a)) ba++; });
            w[a][b] = ab; w[b][a] = ba;
        }
    }
    // Thứ tự ban đầu: nhà nào "nên ở trên" nhiều hơn thì lên trước; hoà thì theo mép trái.
    var score = [];
    for (var s = 0; s < n; s++) {
        var sc = 0;
        for (var t = 0; t < n; t++) if (t !== s && ov[s][t]) sc += w[s][t] - w[t][s];
        score[s] = sc;
    }
    var order = [];
    for (var k = 0; k < n; k++) order.push(k);
    order.sort(function (x, y) { return (score[x] - score[y]) || (lo[x] - lo[y]); });
    // Dời từng nhà tới vị trí làm tổng giá nhỏ nhất (lặp tối đa 8 lượt).
    for (var pass = 0; pass < 8; pass++) {
        var improved = false;
        for (var idx = 0; idx < n; idx++) {
            var v = order[idx];
            var rest = order.slice(0, idx).concat(order.slice(idx + 1));
            // giá khi đặt v ở vị trí pos: các nhà trước pos ở trên v
            var cost = 0;
            for (var q = 0; q < rest.length; q++) cost += w[v][rest[q]];
            var best = cost, bestPos = 0, cur = (idx === 0) ? cost : null;
            for (var pos = 1; pos <= rest.length; pos++) {
                var u = rest[pos - 1];
                cost += w[u][v] - w[v][u];
                if (pos === idx) cur = cost;
                if (cost < best - 1e-9) { best = cost; bestPos = pos; }
            }
            if (best < cur - 1e-9) {
                rest.splice(bestPos, 0, v);
                order = rest;
                improved = true;
            }
        }
        if (!improved) break;
    }
    // Dồn làn: mỗi nhà nằm dưới mọi nhà chồng nhau đứng trước nó trong thứ tự.
    var laneOf = [], maxLane = 0;
    order.forEach(function (v, r) {
        var l = 0;
        for (var q = 0; q < r; q++) {
            var u = order[q];
            if (ov[u][v] && laneOf[u] + 1 > l) l = laneOf[u] + 1;
        }
        laneOf[v] = l;
        parentLane[pids[v]] = l;
        if (l > maxLane) maxLane = l;
    });
    return maxLane + 1;
}

// ── Core drawing ──────────────────────────────────────────────────────────────

function nodeMetrics(el, stratRect, scale) {
    var r = el.getBoundingClientRect();
    var s = scale || 1;
    return {
        cx:    (r.left - stratRect.left + r.width / 2) / s,
        cyTop: (r.top  - stratRect.top) / s,
        cyBot: (r.top  - stratRect.top + r.height) / s,
        width:  r.width / s,
        height: r.height / s
    };
}

/**
 * Draw all family-tree edges as orthogonal (right-angle) paths.
 *
 * Each parent→child edge is a 3-segment path:
 *   M parentCx parentCyBot   V busY   H childCx   V childCyTop
 *
 * busY = midway between parent bottom and topmost child top of the group.
 * When parentCx === childCx the H segment is zero-length and the path
 * renders as a straight vertical line — so the single-child case needs
 * no special branch.
 */
function drawTreeEdges() {
    var strat = document.querySelector('.tree.svg-edges-active');
    var svg   = strat && strat.querySelector('svg.tree-edges');
    if (!svg || !treeState.stratifiedGraphModel) return;

    // Size SVG
    var w = Math.max(strat.scrollWidth, strat.offsetWidth);
    var h = Math.max(strat.scrollHeight, strat.offsetHeight);
    svg.setAttribute('width',  String(w));
    svg.setAttribute('height', String(h));
    svg.style.width  = w + 'px';
    svg.style.height = h + 'px';
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var stratRect = strat.getBoundingClientRect();
    var scale = (strat.offsetWidth > 0 ? stratRect.width / strat.offsetWidth : 1) || 1;

    // ── Step 1: collect all edges with node metrics ────────────────────────
    var allEdges  = [];
    var nodeCache = Object.create(null);

    treeState.stratifiedGraphModel.edges.forEach(function (edge) {
        if (!nodeCache[edge.parentId]) {
            var pEl = strat.querySelector('[data-node-id="' + edge.parentId + '"]');
            if (pEl) nodeCache[edge.parentId] = nodeMetrics(pEl, stratRect, scale);
        }
        if (!nodeCache[edge.childId]) {
            var cEl = strat.querySelector('[data-node-id="' + edge.childId + '"]');
            if (cEl) nodeCache[edge.childId] = nodeMetrics(cEl, stratRect, scale);
        }

        var p = nodeCache[edge.parentId];
        var c = nodeCache[edge.childId];
        if (!p || !c) return;

        allEdges.push({ parentId: edge.parentId, childId: edge.childId, p: p, c: c });
    });

    // ── Step 2: group by parent, assign colors ────────────────────────────
    var byParent = Object.create(null);
    allEdges.forEach(function (e) {
        if (!byParent[e.parentId]) byParent[e.parentId] = [];
        byParent[e.parentId].push(e);
    });

    var parentOrder = Object.keys(byParent);
    var usedColors  = [];
    var parentColor = Object.create(null);
    // Màu theo thứ tự từ trái sang phải trong từng đời → hai nhà kề nhau luôn khác màu.
    var _gen = Object.create(null);
    parentOrder.forEach(function (pid) {
        var key = Math.round(byParent[pid][0].p.cyBot);
        (_gen[key] = _gen[key] || []).push(pid);
    });
    Object.keys(_gen).forEach(function (key) {
        _gen[key].sort(function (a, b) { return byParent[a][0].p.cx - byParent[b][0].p.cx; });
        _gen[key].forEach(function (pid, idx) {
            var col = EDGE_COLOR_PALETTE[idx % EDGE_COLOR_PALETTE.length];
            parentColor[pid] = col;
            if (usedColors.indexOf(col) < 0) usedColors.push(col);
        });
    });

    ensureArrowMarkersForColors(svg, usedColors);

    // ── Step 2b: assign each parent a lane index (per generation) ─────────
    // Split parents into two groups by bus direction:
    //   - L-extending (children mostly to LEFT of parent): sort L→R,
    //     leftmost gets lane 0 (highest busY, closest to parent row).
    //     Bus extends LEFT into empty space, no crossings.
    //   - R-extending (children mostly to RIGHT of parent): sort R→L,
    //     RIGHTMOST gets lane 0. Bus extends RIGHT into empty space.
    //     Reversed order prevents leftmost R-extending bus from running
    //     over rightward parents' vertical stems.
    var parentsByGen = Object.create(null);
    parentOrder.forEach(function (pid) {
        var key = Math.round(byParent[pid][0].p.cyBot);
        if (!parentsByGen[key]) parentsByGen[key] = [];
        parentsByGen[key].push(pid);
    });

    // Mỗi cha một "làn" ngang riêng: các nhà có khoảng ngang chồng nhau thì khác làn,
    // làn được dàn đều trong khoảng trống giữa hai đời (không còn dồn sát 8px).
    var parentLane = Object.create(null);
    var genLaneStep = Object.create(null);
    Object.keys(parentsByGen).forEach(function (key) {
        var pids = parentsByGen[key];
        var ext = Object.create(null);
        var gap = Infinity;
        pids.forEach(function (pid) {
            var sib = byParent[pid], lo = sib[0].p.cx, hi = lo, top = Infinity;
            sib.forEach(function (e) {
                if (e.c.cx < lo) lo = e.c.cx;
                if (e.c.cx > hi) hi = e.c.cx;
                if (e.c.cyTop < top) top = e.c.cyTop;
            });
            ext[pid] = { lo: lo, hi: hi };
            gap = Math.min(gap, top - sib[0].p.cyBot);
        });
        // Xếp làn để giảm cắt chéo (thay cho xếp tham lam theo mép trái).
        var n = assignLanesMinCross(pids, byParent, ext, parentLane);
        var usable = Math.max(4, gap - LANE_BASE_OFFSET - LANE_TAIL_CLEARANCE);
        genLaneStep[key] = Math.max(2.5, Math.min(MAX_LANE_STEP, n > 1 ? usable / (n - 1) : MAX_LANE_STEP));
    });

    // ── Step 3: draw orthogonal (parent → bus → child) paths ──────────────

    function fmt(n) {
        return (Number.isFinite(n) ? n : 0).toFixed(1);
    }

    parentOrder.forEach(function (parentId) {
        var siblings = byParent[parentId];
        var p        = siblings[0].p;
        var color    = parentColor[parentId];
        var markerId = markerIdForEdge(color);
        var lane     = parentLane[parentId] || 0;
        var step     = genLaneStep[Math.round(p.cyBot)] || LANE_STEP;

        var minChildTop = siblings[0].c.cyTop;
        for (var i = 1; i < siblings.length; i++) {
            if (siblings[i].c.cyTop < minChildTop) minChildTop = siblings[i].c.cyTop;
        }

        var busY = p.cyBot + LANE_BASE_OFFSET + lane * step;
        var maxBusY = minChildTop - LANE_TAIL_CLEARANCE;
        if (busY > maxBusY) busY = maxBusY;
        if (busY < p.cyBot + 4) busY = p.cyBot + 4;

        // Đường vuông góc, góc bo tròn nhẹ: cha ↓ làn riêng → ngang → ↓ con.
        siblings.forEach(function (edge) {
            var c  = edge.c;
            var dx = c.cx - p.cx;
            var r  = Math.min(CORNER_RADIUS, Math.abs(dx) / 2, busY - p.cyBot, c.cyTop - busY);
            var d;
            if (Math.abs(dx) < 0.5 || r < 1) {
                d = 'M ' + fmt(p.cx) + ' ' + fmt(p.cyBot) + ' V ' + fmt(busY) +
                    ' H ' + fmt(c.cx) + ' V ' + fmt(c.cyTop);
            } else {
                var sg = dx > 0 ? 1 : -1;
                d = 'M ' + fmt(p.cx) + ' ' + fmt(p.cyBot) + ' V ' + fmt(busY - r) +
                    ' Q ' + fmt(p.cx) + ' ' + fmt(busY) + ' ' + fmt(p.cx + sg * r) + ' ' + fmt(busY) +
                    ' H ' + fmt(c.cx - sg * r) +
                    ' Q ' + fmt(c.cx) + ' ' + fmt(busY) + ' ' + fmt(c.cx) + ' ' + fmt(busY + r) +
                    ' V ' + fmt(c.cyTop);
            }
            var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d);
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', color);
            path.setAttribute('stroke-width', EDGE_STROKE_WIDTH);
            path.setAttribute('stroke-linecap', 'butt');
            path.setAttribute('stroke-linejoin', 'round');
            path.setAttribute('data-pid', parentId);
            path.setAttribute('data-cid', edge.childId || '');
            svg.appendChild(path);
        });
    });

    placeRongPhuongDecor(strat);
}

/**
 * Debounced edge redraw using requestAnimationFrame.
 */
function scheduleDrawTreeEdges() {
    if (treeState.edgesRedrawScheduled) return;
    treeState.edgesRedrawScheduled = true;

    requestAnimationFrame(function () {
        treeState.edgesRedrawScheduled = false;
        drawTreeEdges();
    });
}

export {
    EDGE_COLOR_PALETTE,
    markerIdForEdge,
    ensureArrowMarkersForColors,
    drawTreeEdges,
    scheduleDrawTreeEdges
};