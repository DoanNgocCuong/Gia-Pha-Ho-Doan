/**
 * @module lam-ro-than-cay
 * @description Làm rõ thân cây gia phả khi in bạt: ô nam/nữ đậm hơn có viền rõ, chữ đậm, đường nối dày hơn.
 * Chỉ thêm CSS (không sửa file khác). Chỉnh trong LAM_RO_OPTIONS. Gỡ: xoá dòng script trong index.html.
 */
export const LAM_RO_OPTIONS = {
    enabled: true,
    maleBg: '#cfe3f4', maleBorder: '#2f6aa3',
    femaleBg: '#f8d5df', femaleBorder: '#b8456b',
    textColor: '#111111',
    textWeight: 600,
    edgeStrokePx: 3.4,
};
function build() {
    const o = LAM_RO_OPTIONS;
    if (!o.enabled) return '';
    return [
        '.node.male { background: ' + o.maleBg + ' !important; border-color: ' + o.maleBorder + ' !important; }',
        '.node.female { background: ' + o.femaleBg + ' !important; border-color: ' + o.femaleBorder + ' !important; }',
        '.node, .node .nm { color: ' + o.textColor + ' !important; }',
        '.node.d3 .nm, .node.d4 .nm, .node.d5 .nm, .node.d6 .nm, .node.d7 .nm, .node.d8 .nm, .node.d9 .nm, .node.d10 .nm { font-weight: ' + o.textWeight + ' !important; }',
        'svg.tree-edges path { stroke-width: ' + o.edgeStrokePx + 'px !important; }',
    ].join('\n');
}
const st = document.createElement('style');
st.id = 'lam-ro-than-cay-style';
st.textContent = build();
document.head.appendChild(st);
