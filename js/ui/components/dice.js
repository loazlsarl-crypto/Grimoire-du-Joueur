// Dés dessinés au trait, un tracé original par forme (cadre 48 × 48).
const pts = (n, r, turn = 0, cy = 24) => Array.from({ length: n }, (_, i) => { const a = (turn + (360 * i) / n - 90) * Math.PI / 180; return [+(24 + r * Math.cos(a)).toFixed(1), +(cy + r * Math.sin(a)).toFixed(1)]; });
const poly = (p) => `<path d="M${p.map((x) => x.join(' ')).join('L')}Z"/>`;
const lines = (a, b) => `<path d="${a.map((p, i) => `M${p.join(' ')}L${b[i].join(' ')}`).join('')}"/>`;
const hex = pts(6, 20), tri = pts(3, 11), pent = pts(5, 10);
const ten = '<path d="M24 4L43 21V27L24 44 5 27V21ZM24 4L33 26 24 32 15 26ZM5 27L15 26M43 27L33 26M24 32V44"/>';
const SHAPES = {
  4: '<path d="M24 5L44 41H4ZM24 5L31 41"/>',
  6: '<path d="M24 4L42 13V34L24 44 6 34V13ZM6 13L24 22 42 13M24 22V44"/><g fill="currentColor" stroke="none"><circle cx="24" cy="13" r="1.8"/><circle cx="12" cy="24" r="1.8"/><circle cx="18" cy="34" r="1.8"/><circle cx="33" cy="30" r="1.8"/></g>',
  8: '<path d="M24 3L44 25 24 45 4 25ZM24 3L34 30 24 45 14 30ZM4 25L14 30H34L44 25"/>',
  10: ten,
  12: poly(pts(10, 20)) + poly(pent) + lines(pent, pts(5, 20)),
  20: poly(hex) + poly(tri) + lines([tri[0], tri[0], tri[0], tri[1], tri[1], tri[1], tri[2], tri[2], tri[2]], [hex[0], hex[1], hex[5], hex[1], hex[2], hex[3], hex[3], hex[4], hex[5]]),
  100: `<g transform="translate(-2 1) scale(.62)">${ten}</g><g transform="translate(20 16) scale(.62)">${ten}</g>`,
};
export const dieIcon = (sides) => `<svg class="die-ic" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${SHAPES[sides] || SHAPES[20]}</svg>`;
