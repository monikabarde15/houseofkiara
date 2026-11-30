// Style-preserving Rich HTML sanitizer + 1-click Live Page UI Importer for Admin Pages Editor.
// Preserves Web UI & MS Word layouts, CSS Grid, Flexbox, gradients, shadows, colors, fonts,
// borders, padding, converted <button> blocks, and static geometric SVGs while strictly blocking XSS.

const ALLOWED_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'sub',
  'sup',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'colgroup',
  'col',
  'a',
  'img',
  'figure',
  'figcaption',
  'span',
  'div',
  'section',
  'article',
  'header',
  'aside',
  'dl',
  'dt',
  'dd',
  'small',
  'mark',
  'time',
  'abbr',
  'cite',
  'address',
  'details',
  'summary',
]);

const CONVERT_TO_DIV_TAGS = new Set(['main', 'nav', 'footer']);

const SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'polyline',
  'polygon',
  'line',
  'circle',
  'rect',
  'ellipse',
  'text',
  'tspan',
]);

const SVG_ATTRS = new Set([
  'class',
  'viewbox',
  'width',
  'height',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'text-anchor',
  'dominant-baseline',
  'opacity',
  'd',
  'points',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
]);

const SAFE_HOK_CLASS_TOKEN_RE = /^hok-fx-[a-z0-9-]+$/i;

const sanitizeHokClassAttr = (rawClass: string | null | undefined): string => {
  if (!rawClass) return '';
  const kept = String(rawClass)
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => SAFE_HOK_CLASS_TOKEN_RE.test(t));
  return Array.from(new Set(kept)).join(' ');
};

const VOID_TAGS = new Set(['br', 'hr', 'img', 'col']);
const STRIP_COMPLETELY = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'textarea',
  'select',
  'meta',
  'link',
  'base',
  'xml',
  'noscript',
  'foreignobject',
  'use',
]);

const SAFE_CSS_PROPS = new Set([
  'color',
  'background-color',
  'background',
  'background-image',
  'font',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'font-stretch',
  'text-decoration',
  'text-decoration-line',
  'text-decoration-color',
  'text-decoration-thickness',
  'text-underline-offset',
  'text-align',
  'text-transform',
  'letter-spacing',
  'word-spacing',
  'word-break',
  'overflow-wrap',
  'line-height',
  'vertical-align',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-style',
  'border-width',
  'border-collapse',
  'border-spacing',
  'border-radius',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
  'outline',
  'outline-offset',
  'box-shadow',
  'text-shadow',
  'opacity',
  'width',
  'max-width',
  'min-width',
  'height',
  'min-height',
  'max-height',
  'aspect-ratio',
  'object-fit',
  'object-position',
  'text-indent',
  'white-space',
  'list-style',
  'list-style-type',
  'list-style-position',
  'display',
  'flex',
  'flex-direction',
  'flex-wrap',
  'flex-flow',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'order',
  'grid-template-columns',
  'grid-template-rows',
  'grid-template-areas',
  'grid-auto-columns',
  'grid-auto-rows',
  'grid-auto-flow',
  'grid-column',
  'grid-row',
  'grid-area',
  'gap',
  'row-gap',
  'column-gap',
  'justify-content',
  'justify-items',
  'justify-self',
  'align-items',
  'align-content',
  'align-self',
  'place-items',
  'place-content',
  'box-sizing',
  'float',
  'clear',
  'overflow',
  'overflow-x',
  'overflow-y',
  'position',
  'top',
  'transform-origin',
  'cursor',
  'transition',
  'will-change',
]);

const SAFE_DISPLAY_VALUES = new Set([
  'block',
  'inline',
  'inline-block',
  'flex',
  'inline-flex',
  'grid',
  'inline-grid',
  'table',
  'table-row',
  'table-cell',
  'list-item',
  'contents',
]);

const FONT_SIZE_MAP: Record<string, string> = {
  '1': '10px',
  '2': '13px',
  '3': '16px',
  '4': '18px',
  '5': '24px',
  '6': '32px',
  '7': '48px',
};

const UNSAFE_CSS_VALUE_RE =
  /url\s*\(|expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|@import|data\s*:|<|>/i;

const escapeText = (val: string): string =>
  String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escapeAttr = (val: string): string =>
  escapeText(val).replace(/"/g, '&quot;');

export const isSafeLinkHref = (raw: string | null): boolean => {
  const val = String(raw || '').trim();
  if (!val) return false;
  if (val.startsWith('/') || val.startsWith('#')) return true;
  return /^(https?:|mailto:|tel:)/i.test(val);
};

export const isSafeImageSrc = (raw: string | null): boolean => {
  const val = String(raw || '').trim();
  if (!val) return false;
  if (val.startsWith('/') && !val.startsWith('//')) return true;
  return /^https?:\/\//i.test(val);
};

const isSafeGradient = (val: string): boolean => {
  const v = String(val || '').trim();
  if (!v || UNSAFE_CSS_VALUE_RE.test(v)) return false;
  return /^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(v);
};

const extractSafeSolidColor = (rawVal: string): string => {
  const v = String(rawVal || '')
    .replace(/\bwindowtext\b/gi, '#1A1612')
    .replace(/!important/gi, '')
    .trim();
  if (!v || UNSAFE_CSS_VALUE_RE.test(v)) return '';
  const hexMatch = v.match(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/i);
  if (hexMatch) return hexMatch[0];
  const fnMatch = v.match(/(?:rgba?|hsla?)\([^)]+\)/i);
  if (fnMatch) return fnMatch[0];
  const firstToken = v.split(/\s+/)[0]?.toLowerCase() || '';
  if (/^[a-z]{3,20}$/.test(firstToken) && firstToken !== 'none' && firstToken !== 'auto') {
    return firstToken;
  }
  return '';
};

const decodeStyleEntities = (s: string): string =>
  String(s || '')
    .replace(/&quot;/gi, "'")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');

const sanitizeStyleMap = (rawStyle: string): Map<string, string> => {
  const map = new Map<string, string>();
  const parts = decodeStyleEntities(rawStyle).split(';');

  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx <= 0) continue;
    const rawProp = part.slice(0, colonIdx).trim().toLowerCase();
    let rawVal = part.slice(colonIdx + 1).trim();
    if (!rawProp || !rawVal) continue;
    if (rawProp === 'mso-highlight') {
      const hi = extractSafeSolidColor(rawVal);
      if (hi && !map.has('background-color')) map.set('background-color', hi);
      continue;
    }
    if (rawProp.startsWith('mso-') || rawProp.startsWith('-webkit-') || rawProp.startsWith('-moz-')) {
      continue;
    }
    if (!SAFE_CSS_PROPS.has(rawProp)) continue;

    rawVal = rawVal.replace(/!important/gi, '').trim();
    if (!rawVal || UNSAFE_CSS_VALUE_RE.test(rawVal)) continue;

    rawVal = rawVal.replace(/\bwindowtext\b/gi, '#1A1612').replace(/"/g, "'");

    if (rawProp === 'background-image') {
      if (isSafeGradient(rawVal)) {
        map.set('background-image', rawVal);
      }
      continue;
    }

    if (rawProp === 'background') {
      if (isSafeGradient(rawVal)) {
        map.set('background', rawVal);
      } else {
        const solid = extractSafeSolidColor(rawVal);
        if (solid) {
          map.set('background-color', solid);
        }
      }
      continue;
    }

    if (rawProp === 'display') {
      const normDisp = rawVal.toLowerCase();
      if (SAFE_DISPLAY_VALUES.has(normDisp)) {
        map.set('display', normDisp);
      }
      continue;
    }

    if (rawProp === 'position') {
      const normPos = rawVal.toLowerCase();
      if (normPos === 'static' || normPos === 'relative') {
        map.set('position', normPos);
      }
      continue;
    }

    map.set(rawProp, rawVal);
  }

  return map;
};

const serializeStyleMap = (map: Map<string, string>): string => {
  const pairs: string[] = [];
  map.forEach((v, k) => {
    pairs.push(`${k}: ${v}`);
  });
  return pairs.join('; ');
};

const normalizeLegacyWidth = (rawWidth: string | null): string => {
  const w = String(rawWidth || '').trim();
  if (!w) return '';
  if (/^\d+(?:\.\d+)?%$/.test(w)) return w;
  if (/^\d+(?:\.\d+)?(?:px|pt|em|rem)$/i.test(w)) return w;
  if (/^\d+(?:\.\d+)?$/.test(w)) return `${w}px`;
  return '';
};

interface ParsedCssRule {
  selector: string;
  specificity: number;
  declarations: string;
}

const inlineStyleTagsIntoBody = (doc: Document) => {
  const styleEls = Array.from(doc.querySelectorAll('style'));
  if (styleEls.length === 0 || !doc.body) return;

  const rules: ParsedCssRule[] = [];
  for (const st of styleEls) {
    const cssText = String(st.textContent || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@[^{]+\{[^}]*\}/g, '');

    const blockRe = /([^{}]+)\{([^{}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(cssText)) !== null) {
      const rawSelectors = m[1].split(',');
      const rawDecls = m[2].trim();
      if (!rawDecls) continue;
      const cleanedMap = sanitizeStyleMap(rawDecls);
      if (cleanedMap.size === 0) continue;
      const cleanDecls = serializeStyleMap(cleanedMap);

      for (const rawSel of rawSelectors) {
        const sel = rawSel.trim();
        if (!sel || !/^[a-z0-9_-]*(?:\.[a-z0-9_-]+)?$/i.test(sel)) continue;
        let specificity = 1;
        if (sel.startsWith('.')) specificity = 2;
        else if (sel.includes('.')) specificity = 3;
        rules.push({ selector: sel, specificity, declarations: cleanDecls });
      }
    }
  }

  rules.sort((a, b) => a.specificity - b.specificity);

  for (const rule of rules) {
    try {
      const matched = doc.body.querySelectorAll(rule.selector);
      matched.forEach((el) => {
        const existing = el.getAttribute('style') || '';
        el.setAttribute('style', existing ? `${rule.declarations}; ${existing}` : rule.declarations);
      });
    } catch {
      // Ignore invalid selector
    }
  }
};

const isSafeSvgAttrValue = (val: string): boolean => {
  const v = String(val || '').trim();
  if (!v) return false;
  return !/javascript:|vbscript:|expression\(|url\(|data:|<|>/i.test(v);
};

const serializeSvgNode = (el: HTMLElement, tag: string): string => {
  const childrenHtml = Array.from(el.childNodes || []).map(serializeSafeNode).join('');
  const attrs: string[] = [];

  Array.from(el.attributes || []).forEach((attr) => {
    const nameLower = String(attr.name || '').toLowerCase();
    if (!SVG_ATTRS.has(nameLower)) return;
    if (nameLower === 'class') {
      const safeCls = sanitizeHokClassAttr(attr.value);
      if (safeCls) attrs.push(`class="${escapeAttr(safeCls)}"`);
      return;
    }
    const val = String(attr.value || '').trim();
    if (!isSafeSvgAttrValue(val)) return;
    const emittedName = nameLower === 'viewbox' ? 'viewBox' : nameLower;
    attrs.push(`${emittedName}="${escapeAttr(val)}"`);
  });

  const inlineMap = sanitizeStyleMap(el.getAttribute('style') || '');
  const finalStyle = serializeStyleMap(inlineMap);
  if (finalStyle) attrs.push(`style="${escapeAttr(finalStyle)}"`);

  const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  return `<${tag}${attrStr}>${childrenHtml}</${tag}>`;
};

const serializeSafeNode = (node: Node): string => {
  if (!node) return '';
  if (node.nodeType === 3) {
    return escapeText(node.nodeValue || '');
  }
  if (node.nodeType !== 1) return '';

  const el = node as HTMLElement;
  let tag = String(el.tagName || '').toLowerCase();
  if (STRIP_COMPLETELY.has(tag)) return '';

  if (SVG_TAGS.has(tag)) {
    return serializeSvgNode(el, tag);
  }

  const childrenHtml = Array.from(el.childNodes || []).map(serializeSafeNode).join('');

  const extraLegacyStyles = new Map<string, string>();
  if (tag === 'font') {
    const face = el.getAttribute('face');
    const color = el.getAttribute('color');
    const size = el.getAttribute('size');
    if (face && !UNSAFE_CSS_VALUE_RE.test(face)) {
      extraLegacyStyles.set('font-family', face.replace(/"/g, "'"));
    }
    if (color) {
      const safeColor = extractSafeSolidColor(color);
      if (safeColor) extraLegacyStyles.set('color', safeColor);
    }
    if (size && FONT_SIZE_MAP[size.trim()]) {
      extraLegacyStyles.set('font-size', FONT_SIZE_MAP[size.trim()]);
    }
    tag = 'span';
  }

  if (CONVERT_TO_DIV_TAGS.has(tag)) {
    tag = 'div';
  }

  const bgcolor = el.getAttribute('bgcolor');
  if (bgcolor) {
    const safeBg = extractSafeSolidColor(bgcolor);
    if (safeBg) extraLegacyStyles.set('background-color', safeBg);
  }
  const align = String(el.getAttribute('align') || '').trim().toLowerCase();
  if (/^(left|center|right|justify)$/.test(align)) {
    extraLegacyStyles.set('text-align', align);
  }
  const valign = String(el.getAttribute('valign') || '').trim().toLowerCase();
  if (/^(top|middle|bottom|baseline)$/.test(valign)) {
    extraLegacyStyles.set('vertical-align', valign);
  }

  const inlineMap = sanitizeStyleMap(el.getAttribute('style') || '');
  const mergedStyleMap = new Map<string, string>([...extraLegacyStyles, ...inlineMap]);

  if (tag === 'button') {
    const disp = String(mergedStyleMap.get('display') || '').toLowerCase();
    tag = /^(block|flex|grid|table)$/.test(disp) ? 'div' : 'span';
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return childrenHtml;
  }

  if (tag === 'td' || tag === 'th' || tag === 'col') {
    const legW = normalizeLegacyWidth(el.getAttribute('width'));
    if (legW && !mergedStyleMap.has('width')) {
      mergedStyleMap.set('width', legW);
    }
  }

  if (tag === 'table') {
    const existingW = String(mergedStyleMap.get('width') || '');
    if (!existingW || !existingW.endsWith('%')) {
      mergedStyleMap.set('width', '100%');
    }
    mergedStyleMap.set('max-width', '100%');
    mergedStyleMap.set('border-collapse', 'collapse');
  }

  const attrs: string[] = [];
  const safeClass = sanitizeHokClassAttr(el.getAttribute('class'));
  if (safeClass) {
    attrs.push(`class="${escapeAttr(safeClass)}"`);
  }

  if (tag === 'a') {
    const href = el.getAttribute('href');
    if (isSafeLinkHref(href)) {
      attrs.push(`href="${escapeAttr(href!)}"`);
      if (/^https?:\/\//i.test(String(href))) {
        attrs.push('target="_blank"', 'rel="noopener noreferrer"');
      }
    }
  } else if (tag === 'img') {
    const src = el.getAttribute('src');
    if (!isSafeImageSrc(src)) return '';
    attrs.push(`src="${escapeAttr(src!)}"`);
    const alt = el.getAttribute('alt');
    if (alt !== null) attrs.push(`alt="${escapeAttr(alt)}"`);
    const title = el.getAttribute('title');
    if (title) attrs.push(`title="${escapeAttr(title)}"`);
    const w = el.getAttribute('width');
    const h = el.getAttribute('height');
    if (w && /^\d+$/.test(w)) attrs.push(`width="${w}"`);
    if (h && /^\d+$/.test(h)) attrs.push(`height="${h}"`);
    mergedStyleMap.set('max-width', '100%');
    if (!mergedStyleMap.has('height')) mergedStyleMap.set('height', 'auto');
  } else if (tag === 'td' || tag === 'th') {
    const colspan = el.getAttribute('colspan');
    const rowspan = el.getAttribute('rowspan');
    if (colspan && /^\d+$/.test(colspan)) attrs.push(`colspan="${colspan}"`);
    if (rowspan && /^\d+$/.test(rowspan)) attrs.push(`rowspan="${rowspan}"`);
  } else if (tag === 'details') {
    if (el.hasAttribute('open')) attrs.push('open');
  }

  const finalStyle = serializeStyleMap(mergedStyleMap);
  if (finalStyle) {
    attrs.push(`style="${escapeAttr(finalStyle)}"`);
  }

  const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  if (VOID_TAGS.has(tag)) {
    return `<${tag}${attrStr} />`;
  }
  return `<${tag}${attrStr}>${childrenHtml}</${tag}>`;
};

export function sanitizeRichHtmlAdmin(
  dirtyHtml: string,
  options?: { inlineStyleTags?: boolean },
): string {
  const input = String(dirtyHtml || '');
  if (!input.trim()) return '';

  const preCleaned = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*xml\b[^>]*>[\s\S]*?<\s*\/\s*xml\s*>/gi, '');

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(preCleaned, 'text/html');
    if (!doc?.body) return '';
    if (options?.inlineStyleTags) {
      inlineStyleTagsIntoBody(doc);
    }
    return Array.from(doc.body.childNodes).map(serializeSafeNode).join('');
  } catch {
    return '';
  }
}

const ORBIT_SVG_NODE_SPECS_ADMIN = [
  { key: 'rent', href: '/main-page?section=rent', cx: 200, cy: 52, matchText: /\bRENT\b/i },
  { key: 'preloved', href: '/main-page?section=preloved', cx: 72, cy: 274, matchText: /\bPRE\b|\bLOVED\b/i },
  { key: 'list', href: '/list-your-piece', cx: 328, cy: 274, matchText: /\bLIST\b|\bSELL\b/i },
];

const addClassAttrAdminDom = (el: Element | null | undefined, ...tokens: string[]) => {
  if (!el || !el.setAttribute) return;
  const merged = sanitizeHokClassAttr(`${el.getAttribute('class') || ''} ${tokens.join(' ')}`);
  if (merged) el.setAttribute('class', merged);
};

const upgradeOrbitSvgAdmin = (doc: Document, svgEl: Element) => {
  const existingCls = sanitizeHokClassAttr(svgEl.getAttribute('class'));
  if (existingCls.includes('hok-fx-orbit-svg') && svgEl.querySelector('.hok-fx-orbit-ring')) {
    return;
  }

  const textAll = String(svgEl.textContent || '');
  const viewBox = String(svgEl.getAttribute('viewBox') || svgEl.getAttribute('viewbox') || '');
  if (!viewBox.includes('400') || !/of\s+kaira/i.test(textAll) || !/\brent\b/i.test(textAll)) {
    return;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const allCircles = Array.from(svgEl.querySelectorAll('circle'));
  const allTexts = Array.from(svgEl.querySelectorAll('text'));
  const usedCircles = new Set<Element>();
  const usedTexts = new Set<Element>();

  const findNearestCircle = (tx: number, ty: number, maxDist = 14) =>
    allCircles.find((c) => {
      if (usedCircles.has(c)) return false;
      const cx = parseFloat(c.getAttribute('cx') || 'NaN');
      const cy = parseFloat(c.getAttribute('cy') || 'NaN');
      const r = parseFloat(c.getAttribute('r') || '0');
      return r >= 28 && r <= 60 && Math.hypot(cx - tx, cy - ty) <= maxDist;
    });

  const nodeBuckets = ORBIT_SVG_NODE_SPECS_ADMIN.map((spec) => {
    const circle = findNearestCircle(spec.cx, spec.cy);
    if (circle) usedCircles.add(circle);
    const texts = allTexts.filter((t) => {
      if (usedTexts.has(t)) return false;
      const x = parseFloat(t.getAttribute('x') || 'NaN');
      const y = parseFloat(t.getAttribute('y') || 'NaN');
      if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - spec.cx, y - spec.cy) <= 36) {
        return true;
      }
      return spec.matchText.test(String(t.textContent || ''));
    });
    texts.forEach((t) => usedTexts.add(t));
    return { spec, circle, texts };
  });

  if (nodeBuckets.some((b) => !b.circle)) return;

  const centerCircles: Element[] = [];
  const centerTexts: Element[] = [];
  let outerRingCircle: Element | null = null;
  let trackRingCircle: Element | null = null;

  allCircles.forEach((c) => {
    if (usedCircles.has(c)) return;
    const r = parseFloat(c.getAttribute('r') || '0');
    if (r >= 170) outerRingCircle = c;
    else if (r >= 130 && r < 170) trackRingCircle = c;
    else centerCircles.push(c);
  });

  allTexts.forEach((t) => {
    if (!usedTexts.has(t)) centerTexts.push(t);
  });

  while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
  svgEl.setAttribute('class', sanitizeHokClassAttr(`${existingCls} hok-fx-orbit-svg`));

  if (outerRingCircle) {
    (outerRingCircle as Element).setAttribute('class', 'hok-fx-orbit-outer');
    svgEl.appendChild(outerRingCircle);
  }
  if (trackRingCircle) {
    (trackRingCircle as Element).setAttribute('class', 'hok-fx-orbit-track');
    svgEl.appendChild(trackRingCircle);
  }

  const centerGroup = doc.createElementNS(SVG_NS, 'g');
  centerGroup.setAttribute('class', 'hok-fx-orbit-center');
  centerCircles.forEach((c) => centerGroup.appendChild(c));
  centerTexts.forEach((t) => centerGroup.appendChild(t));
  svgEl.appendChild(centerGroup);

  const ringGroup = doc.createElementNS(SVG_NS, 'g');
  ringGroup.setAttribute('class', 'hok-fx-orbit-ring');
  ringGroup.setAttribute('style', 'transform-origin: 200px 200px;');

  nodeBuckets.forEach(({ spec, circle, texts }) => {
    const linkEl = doc.createElementNS(SVG_NS, 'a');
    linkEl.setAttribute('href', spec.href);
    linkEl.setAttribute('class', 'hok-fx-orbit-link');

    const innerGroup = doc.createElementNS(SVG_NS, 'g');
    innerGroup.setAttribute('class', 'hok-fx-orbit-inner');
    innerGroup.setAttribute('style', `transform-origin: ${spec.cx}px ${spec.cy}px;`);

    const nodeGroup = doc.createElementNS(SVG_NS, 'g');
    nodeGroup.setAttribute('class', `hok-fx-orbit-node hok-fx-orbit-node-${spec.key}`);
    if (circle) nodeGroup.appendChild(circle);
    texts.forEach((t) => nodeGroup.appendChild(t));

    innerGroup.appendChild(nodeGroup);
    linkEl.appendChild(innerGroup);
    ringGroup.appendChild(linkEl);
  });

  svgEl.appendChild(ringGroup);
};

export function enhanceDynamicRichHtml(rawHtml: string): string {
  const input = String(rawHtml || '');
  if (!input.trim() || typeof DOMParser === 'undefined') return input;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, 'text/html');
    if (!doc?.body) return input;

    Array.from(doc.body.querySelectorAll('svg')).forEach((svgEl) => {
      const vb = String(svgEl.getAttribute('viewBox') || svgEl.getAttribute('viewbox') || '');
      const txt = String(svgEl.textContent || '');
      if (vb.includes('400') && /of\s+kaira/i.test(txt) && /\brent\b/i.test(txt)) {
        upgradeOrbitSvgAdmin(doc, svgEl);
      } else {
        const w = parseFloat(svgEl.getAttribute('width') || '0');
        if (w > 0 && w <= 56) addClassAttrAdminDom(svgEl, 'hok-fx-philosophy-icon');
      }
    });

    Array.from(doc.body.querySelectorAll('div')).forEach((divEl) => {
      const styleStr = String(divEl.getAttribute('style') || '').toLowerCase();
      if (!styleStr) return;

      if (styleStr.includes('border-radius: 50%') || styleStr.includes('border-radius:50%')) {
        const wMatch = styleStr.match(/\bwidth\s*:\s*(\d+)px/);
        const widthPx = wMatch ? Number(wMatch[1]) : 0;
        if (widthPx >= 185 && widthPx <= 230) {
          addClassAttrAdminDom(divEl, 'hok-fx-monogram-ring');
          const colParent = divEl.parentElement;
          if (colParent) {
            addClassAttrAdminDom(colParent, 'hok-fx-sticky-col');
            if (colParent.parentElement) addClassAttrAdminDom(colParent.parentElement, 'hok-fx-founder-grid');
          }
        } else if (widthPx >= 150 && widthPx < 185) {
          addClassAttrAdminDom(divEl, 'hok-fx-monogram-inner');
          const letter = divEl.querySelector('span');
          if (letter && String(letter.textContent || '').trim().length <= 2) {
            addClassAttrAdminDom(letter, 'hok-fx-monogram-letter');
          }
        }
      }

      if (
        styleStr.includes('min-height:') &&
        (styleStr.includes('#241d17') || styleStr.includes('#211b15') || styleStr.includes('linear-gradient'))
      ) {
        addClassAttrAdminDom(divEl, 'hok-fx-hero');
      }

      if (
        styleStr.includes('letter-spacing: 0.28em') &&
        styleStr.includes('border:') &&
        String(divEl.textContent || '').trim().length <= 40
      ) {
        addClassAttrAdminDom(divEl, 'hok-fx-hero-badge');
      }

      const parentStyle = String(divEl.parentElement?.getAttribute('style') || '').toLowerCase();
      if (parentStyle.includes('grid')) {
        if (
          styleStr.includes('border-top:') ||
          styleStr.includes('box-shadow:') ||
          (styleStr.includes('border:') && styleStr.includes('padding:'))
        ) {
          addClassAttrAdminDom(divEl, 'hok-fx-card');
        } else if (styleStr.includes('background-color: #1a1612') && styleStr.includes('padding:')) {
          addClassAttrAdminDom(divEl, 'hok-fx-dark-card');
        }
      }
    });

    Array.from(doc.body.querySelectorAll('span')).forEach((spanEl) => {
      const styleStr = String(spanEl.getAttribute('style') || '').toLowerCase();
      if (
        styleStr.includes('border-radius: 50%') &&
        (styleStr.includes('width: 9px') || styleStr.includes('width: 8px') || styleStr.includes('width: 10px'))
      ) {
        addClassAttrAdminDom(spanEl, 'hok-fx-dot-pulse');
      }
    });

    Array.from(doc.body.querySelectorAll('a[href]')).forEach((aEl) => {
      const styleStr = String(aEl.getAttribute('style') || '').toLowerCase();
      const href = String(aEl.getAttribute('href') || '');
      const txt = String(aEl.textContent || '').trim();

      if (href.startsWith('#') && (/scroll/i.test(txt) || txt.includes('↓'))) {
        addClassAttrAdminDom(aEl, 'hok-fx-scroll-cue');
        return;
      }
      if (
        styleStr.includes('border-radius: 20px') ||
        styleStr.includes('border-radius:20px') ||
        styleStr.includes('border-radius: 999')
      ) {
        addClassAttrAdminDom(aEl, 'hok-fx-pill');
        return;
      }
      if (styleStr.includes('inline-block') && /padding\s*:\s*(?:1\d|2\d)px/.test(styleStr)) {
        const isOutline = styleStr.includes('background-color: transparent');
        addClassAttrAdminDom(aEl, 'hok-fx-btn', isOutline ? 'hok-fx-btn-outline' : 'hok-fx-btn-solid');
        return;
      }
      if (/→$/.test(txt)) {
        addClassAttrAdminDom(aEl, 'hok-fx-arrow-link');
      }
    });

    return doc.body.innerHTML;
  } catch {
    return input;
  }
}

// ---------- Computed Web Page Importer Helpers ----------

const rgbToHex = (raw: string): string => {
  const s = String(raw || '').trim();
  const m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (!m) return s;
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  const a = m[4] !== undefined ? Number(m[4]) : 1;
  if (a === 0) return 'transparent';
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  if (a < 1) return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const compactFourSides = (t: string, r: string, b: string, l: string): string => {
  if (t === '0px' && r === '0px' && b === '0px' && l === '0px') return '';
  if (t === r && r === b && b === l) return t;
  if (t === b && r === l) return `${t} ${r}`;
  if (r === l) return `${t} ${r} ${b}`;
  return `${t} ${r} ${b} ${l}`;
};

const normalizeGridTracks = (tracksStr: string): string => {
  const raw = String(tracksStr || '').trim();
  if (!raw || raw === 'none') return '';
  const tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return '';
  const pxNums = tokens.map((t) => (/^[\d.]+px$/i.test(t) ? parseFloat(t) : null));
  if (pxNums.every((n): n is number => n !== null)) {
    const minVal = Math.min(...pxNums);
    const maxVal = Math.max(...pxNums);
    if (maxVal - minVal <= 40) {
      const avg = pxNums.reduce((sum, n) => sum + n, 0) / pxNums.length;
      const minTrack = Math.min(Math.max(Math.round(avg * 0.65), 210), 260);
      return `repeat(auto-fit, minmax(min(${minTrack}px, 100%), 1fr))`;
    }
  }
  const largeCols = pxNums.filter((n): n is number => n !== null && n > 220);
  if (largeCols.length === 0) return raw;
  const minLarge = Math.min(...largeCols);
  return tokens
    .map((t, i) => {
      const n = pxNums[i];
      if (n === null) return t;
      if (n <= 80) return `${Math.round(n)}px`;
      if (n <= 220) return `minmax(${Math.min(140, Math.round(n))}px, ${Math.round(n)}px)`;
      const ratio = Number((n / minLarge).toFixed(2));
      return ratio === 1 ? 'minmax(0, 1fr)' : `minmax(0, ${ratio}fr)`;
    })
    .join(' ');
};

const SKIP_IMPORT_TAGS = new Set([
  'script',
  'style',
  'noscript',
  'link',
  'meta',
  'template',
  'iframe',
  'input',
  'textarea',
  'select',
  'form',
  'dialog',
]);

const shouldSkipImportEl = (el: Element, cs: CSSStyleDeclaration): boolean => {
  const tag = el.tagName.toLowerCase();
  if (SKIP_IMPORT_TAGS.has(tag)) return true;
  if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return true;
  if (cs.position === 'fixed') return true;
  const cls = typeof el.className === 'string' ? el.className : '';
  if (
    /\b(?:pf-print|dp-print|pf-toast|sh-toast|rf-toast|skip|wa-float|whatsapp-float|pf-wa|hok-print|crumbs|pf-search|dp-search|pf-pop|secbar|sg-bar|sg-skip|terms-section-bar|privacy-section-bar|cookie-section-bar|hok-dyn-empty|mode-bar-wrapper|mode-bar|rf-review|print-doc)\b/i.test(
      cls,
    ) ||
    /print-doc|secbar|chapnav|search-box|sg-search|hok-hiw-cn|floating-wa|whatsapp-float|wa-fab/i.test(cls)
  ) {
    return true;
  }
  if (/breadcrumb|section navigation/i.test(el.getAttribute('aria-label') || '')) return true;
  if (el.getAttribute('role') === 'status') return true;
  if (/whatsapp/i.test(el.getAttribute('aria-label') || '') && tag === 'a' && cs.borderRadius === '50%') {
    return true;
  }
  return false;
};

interface ParentInheritable {
  color: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  lineHeight: string;
  letterSpacing: string;
  textAlign: string;
  textTransform: string;
}

const cloneComputedElement = (
  srcNode: Node,
  win: Window,
  parentInh: ParentInheritable | null,
  parentDisplay: string,
  originUrl: string,
): string => {
  if (srcNode.nodeType === 3) {
    return escapeText(srcNode.nodeValue || '');
  }
  if (srcNode.nodeType !== 1) return '';

  const el = srcNode as HTMLElement;
  let tag = el.tagName.toLowerCase();
  const cs = win.getComputedStyle(el);

  if (shouldSkipImportEl(el, cs)) return '';

  if (SVG_TAGS.has(tag)) {
    // Capture static SVG with computed fill/stroke/dimensions/typography inlined
    const svgClone = el.cloneNode(true) as HTMLElement;
    if (tag === 'svg') {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && !svgClone.getAttribute('width')) {
        svgClone.setAttribute('width', String(Math.round(rect.width)));
      }
      if (rect.height > 0 && !svgClone.getAttribute('height')) {
        svgClone.setAttribute('height', String(Math.round(rect.height)));
      }
      const rootSvgStyles: string[] = [];
      const existingSvgStyle = svgClone.getAttribute('style');
      if (existingSvgStyle) rootSvgStyles.push(existingSvgStyle);
      if (cs.color && !existingSvgStyle) {
        rootSvgStyles.push(`color: ${rgbToHex(cs.color)}`);
      }
      if (rect.width > 120) {
        rootSvgStyles.push('max-width: 100%', 'height: auto');
      }
      if (rootSvgStyles.length > 0) {
        svgClone.setAttribute('style', rootSvgStyles.join('; '));
      }
    }

    const origNodes = [el, ...Array.from(el.querySelectorAll('*'))] as HTMLElement[];
    const cloneNodes = [svgClone, ...Array.from(svgClone.querySelectorAll('*'))] as HTMLElement[];
    origNodes.forEach((origNode, idx) => {
      const cloneNode = cloneNodes[idx];
      if (!cloneNode) return;
      const nodeTag = String(origNode.tagName || '').toLowerCase();
      if (!SVG_TAGS.has(nodeTag)) return;

      const ncs = idx === 0 ? cs : win.getComputedStyle(origNode);
      if (ncs.fill && !/url\(/i.test(ncs.fill)) {
        const hexFill = rgbToHex(ncs.fill);
        cloneNode.setAttribute('fill', hexFill === 'transparent' ? 'none' : hexFill);
      }
      if (ncs.stroke && ncs.stroke !== 'none' && !/url\(/i.test(ncs.stroke)) {
        const hexStroke = rgbToHex(ncs.stroke);
        if (hexStroke && hexStroke !== 'transparent') {
          cloneNode.setAttribute('stroke', hexStroke);
        }
      }
      if (ncs.strokeWidth && ncs.strokeWidth !== '0px' && ncs.stroke !== 'none') {
        cloneNode.setAttribute('stroke-width', ncs.strokeWidth);
      }
      if (ncs.strokeDasharray && ncs.strokeDasharray !== 'none') {
        cloneNode.setAttribute('stroke-dasharray', ncs.strokeDasharray);
      }
      if (ncs.opacity && ncs.opacity !== '1') {
        cloneNode.setAttribute('opacity', ncs.opacity);
      }
      if (nodeTag === 'text' || nodeTag === 'tspan') {
        const textStyles: string[] = [];
        const existingTextStyle = cloneNode.getAttribute('style');
        if (existingTextStyle) textStyles.push(existingTextStyle);
        if (ncs.fontFamily) textStyles.push(`font-family: ${decodeStyleEntities(ncs.fontFamily)}`);
        if (ncs.fontSize) textStyles.push(`font-size: ${ncs.fontSize}`);
        if (ncs.fontWeight) textStyles.push(`font-weight: ${ncs.fontWeight}`);
        if (ncs.letterSpacing && ncs.letterSpacing !== 'normal') {
          textStyles.push(`letter-spacing: ${ncs.letterSpacing}`);
        }
        if (textStyles.length > 0) {
          cloneNode.setAttribute('style', textStyles.join('; '));
        }
      }
    });

    return serializeSvgNode(svgClone, tag);
  }

  const curColor = rgbToHex(cs.color);
  const curFontFamily = decodeStyleEntities(cs.fontFamily);
  const curFontSize = cs.fontSize;
  const curFontWeight = cs.fontWeight;
  const curFontStyle = cs.fontStyle;
  const curLineHeight = cs.lineHeight;
  const curLetterSpacing = cs.letterSpacing;
  const curTextAlign = cs.textAlign;
  const curTextTransform = cs.textTransform;

  const myInh: ParentInheritable = {
    color: curColor,
    fontFamily: curFontFamily,
    fontSize: curFontSize,
    fontWeight: curFontWeight,
    fontStyle: curFontStyle,
    lineHeight: curLineHeight,
    letterSpacing: curLetterSpacing,
    textAlign: curTextAlign,
    textTransform: curTextTransform,
  };

  const styles: string[] = [];

  if (!parentInh || curColor !== parentInh.color) styles.push(`color: ${curColor}`);
  if (!parentInh || curFontFamily !== parentInh.fontFamily) styles.push(`font-family: ${curFontFamily}`);
  if (!parentInh || curFontSize !== parentInh.fontSize) styles.push(`font-size: ${curFontSize}`);
  if (!parentInh || curFontWeight !== parentInh.fontWeight) styles.push(`font-weight: ${curFontWeight}`);
  if ((!parentInh && curFontStyle !== 'normal') || (parentInh && curFontStyle !== parentInh.fontStyle)) {
    styles.push(`font-style: ${curFontStyle}`);
  }
  if (!parentInh || curLineHeight !== parentInh.lineHeight) styles.push(`line-height: ${curLineHeight}`);
  if (
    (!parentInh && curLetterSpacing !== 'normal' && curLetterSpacing !== '0px') ||
    (parentInh && curLetterSpacing !== parentInh.letterSpacing)
  ) {
    styles.push(`letter-spacing: ${curLetterSpacing}`);
  }
  if (!parentInh || curTextAlign !== parentInh.textAlign) styles.push(`text-align: ${curTextAlign}`);
  if (
    (!parentInh && curTextTransform !== 'none') ||
    (parentInh && curTextTransform !== parentInh.textTransform)
  ) {
    styles.push(`text-transform: ${curTextTransform}`);
  }

  const bgHex = rgbToHex(cs.backgroundColor);
  if (bgHex && bgHex !== 'transparent') {
    styles.push(`background-color: ${bgHex}`);
  }
  if (cs.backgroundImage && cs.backgroundImage !== 'none' && isSafeGradient(cs.backgroundImage)) {
    styles.push(`background-image: ${cs.backgroundImage}`);
  }

  // Display & Flexbox / Grid Layout
  const disp = cs.display;
  const isFlex = disp === 'flex' || disp === 'inline-flex';
  const isGrid = disp === 'grid' || disp === 'inline-grid';
  const parentIsLayout =
    parentDisplay === 'flex' ||
    parentDisplay === 'inline-flex' ||
    parentDisplay === 'grid' ||
    parentDisplay === 'inline-grid';

  if (disp && (disp !== 'block' || parentIsLayout || tag === 'span' || tag === 'a' || tag === 'i')) {
    if (SAFE_DISPLAY_VALUES.has(disp)) styles.push(`display: ${disp}`);
  }

  if (isFlex) {
    if (cs.flexDirection && cs.flexDirection !== 'row') styles.push(`flex-direction: ${cs.flexDirection}`);
    if (cs.flexWrap && cs.flexWrap !== 'nowrap') styles.push(`flex-wrap: ${cs.flexWrap}`);
    if (cs.justifyContent && cs.justifyContent !== 'normal') styles.push(`justify-content: ${cs.justifyContent}`);
    if (cs.alignItems && cs.alignItems !== 'normal') styles.push(`align-items: ${cs.alignItems}`);
    if (cs.gap && cs.gap !== 'normal' && cs.gap !== '0px') styles.push(`gap: ${cs.gap}`);
  } else if (isGrid) {
    const normCols = normalizeGridTracks(cs.gridTemplateColumns);
    if (normCols) styles.push(`grid-template-columns: ${normCols}`);
    if (cs.alignItems && cs.alignItems !== 'normal') styles.push(`align-items: ${cs.alignItems}`);
    if (cs.gap && cs.gap !== 'normal' && cs.gap !== '0px') styles.push(`gap: ${cs.gap}`);
  }

  if (parentIsLayout) {
    if (cs.flexGrow && cs.flexGrow !== '0') styles.push(`flex-grow: ${cs.flexGrow}`);
    if (cs.gridColumn && cs.gridColumn !== 'auto') styles.push(`grid-column: ${cs.gridColumn}`);
    if (cs.gridRow && cs.gridRow !== 'auto') styles.push(`grid-row: ${cs.gridRow}`);
    if (cs.alignSelf && cs.alignSelf !== 'auto') styles.push(`align-self: ${cs.alignSelf}`);
  }

  // Spacing & Box styling
  const pad = compactFourSides(cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft);
  if (pad) styles.push(`padding: ${pad}`);

  if (tag !== 'tr' && tag !== 'td' && tag !== 'th') {
    const mt = !parentInh && cs.marginTop.startsWith('-') ? '0px' : cs.marginTop;
    const mar = compactFourSides(mt, cs.marginRight, cs.marginBottom, cs.marginLeft);
    if (mar) {
      // Replace huge centered pixel left/right margins with auto when block has max-width
      if (cs.maxWidth !== 'none' && mar.includes('px')) {
        styles.push(`margin: ${mt} auto ${cs.marginBottom}`);
      } else {
        styles.push(`margin: ${mar}`);
      }
    }
  }

  (['top', 'right', 'bottom', 'left'] as const).forEach((side) => {
    const bw = cs[`border${side[0].toUpperCase()}${side.slice(1)}Width` as keyof CSSStyleDeclaration] as string;
    const bs = cs[`border${side[0].toUpperCase()}${side.slice(1)}Style` as keyof CSSStyleDeclaration] as string;
    const bc = cs[`border${side[0].toUpperCase()}${side.slice(1)}Color` as keyof CSSStyleDeclaration] as string;
    if (bw && bw !== '0px' && bs && bs !== 'none') {
      styles.push(`border-${side}: ${bw} ${bs} ${rgbToHex(bc)}`);
    }
  });

  if (cs.borderRadius && cs.borderRadius !== '0px') {
    styles.push(`border-radius: ${cs.borderRadius}`);
  }
  if (cs.boxShadow && cs.boxShadow !== 'none') {
    styles.push(`box-shadow: ${cs.boxShadow}`);
  }
  if (cs.maxWidth && cs.maxWidth !== 'none') {
    styles.push(`max-width: ${cs.maxWidth}`);
  }

  // Keep dimensions on small decorative line/dot elements (e.g., eyebrow rule <i>)
  const rect = el.getBoundingClientRect();
  if (rect.width > 0 && rect.width <= 120 && rect.height > 0 && rect.height <= 40 && !el.textContent?.trim()) {
    styles.push(`width: ${Math.round(rect.width)}px`, `height: ${Math.round(rect.height)}px`);
  }

  if (tag === 'ul' || tag === 'ol') {
    styles.push(`list-style: ${cs.listStyleType || 'none'}`);
  }
  if (cs.position === 'relative') {
    styles.push('position: relative');
  }
  if (cs.boxSizing === 'border-box') {
    styles.push('box-sizing: border-box');
  }
  if (cs.textDecorationLine && cs.textDecorationLine !== 'none') {
    styles.push(`text-decoration: ${cs.textDecorationLine}`);
  }

  const childrenHtml = Array.from(el.childNodes)
    .map((child) => cloneComputedElement(child, win, myInh, disp, originUrl))
    .join('');

  if (CONVERT_TO_DIV_TAGS.has(tag)) tag = 'div';
  const origTag = String(el.tagName || '').toLowerCase();
  let extraHrefAttr = '';
  if (tag === 'button') {
    const btnTxt = String(el.textContent || '').trim();
    const ariaTxt = String(el.getAttribute('aria-label') || '');
    if (/print|save as pdf/i.test(btnTxt)) {
      tag = 'a';
      extraHrefAttr = '#action:print';
    } else if (el.classList.contains('more') && /protect/i.test(`${btnTxt} ${ariaTxt}`)) {
      tag = 'a';
      extraHrefAttr = '#ch-protect';
    } else if (el.classList.contains('promise-go')) {
      tag = 'a';
      extraHrefAttr = '#hygiene';
    } else if (el.classList.contains('pledge-go')) {
      tag = 'a';
      extraHrefAttr = '#care';
    } else if (el.classList.contains('ch-else-btn')) {
      tag = 'a';
      extraHrefAttr = '#switch-side:account';
    } else if (el.classList.contains('pol-link')) {
      tag = 'a';
      const lowPol = btnTxt.toLowerCase();
      if (lowPol.includes('deposit')) extraHrefAttr = '/deposit';
      else if (lowPol.includes('refund') || lowPol.includes('cancel')) extraHrefAttr = '/refunds';
      else if (lowPol.includes('care') || lowPol.includes('clean') || lowPol.includes('damage')) extraHrefAttr = '/care-policy';
      else if (lowPol.includes('term')) extraHrefAttr = '/terms';
      else if (lowPol.includes('privacy')) extraHrefAttr = '/privacy';
      else if (lowPol.includes('cookie')) extraHrefAttr = '/cookies';
      else extraHrefAttr = '/terms';
    } else if (
      el.classList.contains('btn-wa') ||
      (el.classList.contains('chan-go') && /chat|whatsapp/i.test(btnTxt))
    ) {
      tag = 'a';
      extraHrefAttr =
        'https://wa.me/919301980041?text=Hello%20House%20of%20Kaira%2C%20I%20have%20a%20question.';
    } else if (
      (el.classList.contains('btn-line') && /write to us/i.test(btnTxt)) ||
      (el.classList.contains('chan-go') && /email/i.test(btnTxt))
    ) {
      tag = 'a';
      const stillText = String(el.closest('.still')?.textContent || '');
      const emailMatch = stillText.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
      const emailAddr = emailMatch ? emailMatch[0] : 'hello@houseofkaira.com';
      extraHrefAttr = `mailto:${emailAddr}?subject=A%20question%20for%20House%20of%20Kaira`;
    } else if (el.classList.contains('chan-go') && /account/i.test(btnTxt)) {
      tag = 'a';
      extraHrefAttr = '/profile';
    } else {
      tag = /^(block|flex|grid|table)$/.test(disp) ? 'div' : 'span';
    }
  }

  const attrs: string[] = [];
  const rawClassList = String(el.getAttribute('class') || '');
  const fxClasses: string[] = [];
  const existingFx = sanitizeHokClassAttr(rawClassList);
  if (existingFx) fxClasses.push(existingFx);
  if (/\b(?:orbit-pill|pill|chip)\b/i.test(rawClassList)) fxClasses.push('hok-fx-pill');
  const isSolidFaqBtn = /\b(?:promise-go|pledge-go|btn-wa)\b/i.test(rawClassList);
  const isOutlineFaqBtn = /\b(?:btn-line)\b/i.test(rawClassList);
  if (
    /\b(?:btn|cta|action-btn)\b/i.test(rawClassList) ||
    isSolidFaqBtn ||
    isOutlineFaqBtn ||
    (origTag === 'button' && !extraHrefAttr && cs.cursor === 'pointer')
  ) {
    fxClasses.push(
      /\boutline\b/i.test(rawClassList) || isOutlineFaqBtn
        ? 'hok-fx-btn hok-fx-btn-outline'
        : isSolidFaqBtn
        ? 'hok-fx-btn hok-fx-btn-solid'
        : 'hok-fx-btn',
    );
  }
  if (extraHrefAttr && !isSolidFaqBtn && !isOutlineFaqBtn) {
    fxClasses.push('hok-fx-arrow-link');
  }
  if (/\b(?:philosophy-card|pillar-card|step-card|editorial-card|feature-card|glance-card|way-card)\b/i.test(rawClassList)) {
    fxClasses.push(/#1a1612|#1e1412|rgb\(26,\s*22,\s*18\)/i.test(cs.backgroundColor) ? 'hok-fx-dark-card' : 'hok-fx-card');
  }
  if (/\bfounder-monogram\b/i.test(rawClassList)) fxClasses.push('hok-fx-monogram-ring');
  if (/\bscroll-cue\b/i.test(rawClassList)) fxClasses.push('hok-fx-scroll-cue');
  const finalFx = sanitizeHokClassAttr(fxClasses.join(' '));
  if (finalFx) attrs.push(`class="${escapeAttr(finalFx)}"`);

  if (tag === 'a') {
    const rawHref = extraHrefAttr || el.getAttribute('href') || '';
    const normHref = rawHref.startsWith(originUrl) ? rawHref.slice(originUrl.length) || '/' : rawHref;
    if (isSafeLinkHref(normHref)) {
      attrs.push(`href="${escapeAttr(normHref)}"`);
    }
  } else if (tag === 'img') {
    const rawSrc = el.getAttribute('src') || '';
    const normSrc = rawSrc.startsWith(originUrl) ? rawSrc.slice(originUrl.length) || '/' : rawSrc;
    if (!isSafeImageSrc(normSrc)) return '';
    attrs.push(`src="${escapeAttr(normSrc)}"`);
    const alt = el.getAttribute('alt');
    if (alt !== null) attrs.push(`alt="${escapeAttr(alt)}"`);
  } else if (tag === 'td' || tag === 'th') {
    const csSpan = el.getAttribute('colspan');
    const rsSpan = el.getAttribute('rowspan');
    if (csSpan) attrs.push(`colspan="${escapeAttr(csSpan)}"`);
    if (rsSpan) attrs.push(`rowspan="${escapeAttr(rsSpan)}"`);
  } else if (tag === 'details') {
    if (el.hasAttribute('open')) attrs.push('open');
  }

  if (styles.length > 0) {
    attrs.push(`style="${escapeAttr(styles.join('; '))}"`);
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return childrenHtml;
  }

  const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  if (VOID_TAGS.has(tag)) return `<${tag}${attrStr} />`;
  return `<${tag}${attrStr}>${childrenHtml}</${tag}>`;
};

export interface ImportedFaqItem {
  id: string;
  question: string;
  badgeText?: string;
  badgeTone?: 'neutral' | 'good' | 'caution';
  answerHtml: string;
}

export interface ImportedTabItem {
  id: string;
  label: string;
  sublabel?: string;
  accentColor?: string;
  contentHtml: string;
}

export interface ImportedDynamicBlock {
  id: string;
  type: 'rich' | 'faq' | 'tabs';
  cardLabel: string;
  heading: string;
  subtitle?: string;
  side?: string;
  sectionNumber?: string;
  barLabel?: string;
  animation?: 'fade-up' | 'fade-in' | 'slide-left' | 'scale-in' | 'none';
  htmlContent?: string;
  items?: ImportedFaqItem[];
  tabStyle?: 'pill' | 'letters' | 'underline';
  introHtml?: string;
  footerHtml?: string;
  tabs?: ImportedTabItem[];
  showRentalPlanner?: boolean;
  careNoteHtml?: string;
}

export interface ImportedPopularLink {
  id: string;
  label: string;
  targetId: string;
  side?: string;
}

export interface ImportedPageSide {
  id: string;
  eyebrow: string;
  title: string;
  shortLabel: string;
  bgGradient?: string;
  countLabel?: string;
  dotColor?: string;
  showArch?: boolean;
  isHiddenCard?: boolean;
  sectionKicker?: string;
  sectionTitle?: string;
  sectionItalicWord?: string;
  sectionSubtitle?: string;
}

export interface ImportedPageResult {
  eyebrow: string;
  title: string;
  heroItalicWord?: string;
  subtitle: string;
  bgColor?: string;
  textColor?: string;
  enableSearch?: boolean;
  searchPlaceholder?: string;
  popularLinks?: ImportedPopularLink[];
  enableSectionBar?: boolean;
  sides?: ImportedPageSide[];
  sidesStyle?: 'bar' | 'arch-cards';
  sidesLabel?: string;
  faqLayout?: 'accordion' | 'split-reading';
  showFloatingWhatsApp?: boolean;
  blocks: ImportedDynamicBlock[];
}

const isPlainSixHex = (val: string): boolean => /^#[0-9a-f]{6}$/i.test(String(val || '').trim());

const extractHeroText = (heroEl: Element | null, root: Element) => {
  if (!heroEl) {
    const fallbackH1 = root.querySelector('h1');
    return {
      eyebrow: '',
      title: fallbackH1?.textContent?.replace(/\s+/g, ' ').trim() || '',
      subtitle: '',
    };
  }

  const eyebrowEl = heroEl.querySelector(
    '.au-hero__coming-soon-tag, .ch-hello, .fq-eyebrow span, .fq-eyebrow, [class*="eyebrow"], [class*="__eyebrow"]',
  );
  const h1El = heroEl.querySelector('h1') || root.querySelector('h1');
  const candidateSubs = Array.from(
    heroEl.querySelectorAll(
      '.au-hero__coming-soon-desc, .dp-sub, [class*="-sub"], [class*="__lead"], [class*="lead"], p',
    ),
  );
  const subEl = candidateSubs.find((p) => {
    if (!p.textContent?.trim()) return false;
    if (p.closest('.crumbs, [aria-label*="breadcrumb" i], .fq-eyebrow, .pf-pop, .ch-cards-section, .ch-lede, .promise, .ch-else')) return false;
    if (p.classList.contains('ch-lede')) return false;
    if (eyebrowEl && (p === eyebrowEl || eyebrowEl.contains(p))) return false;
    return true;
  });

  return {
    eyebrow: eyebrowEl?.textContent?.trim() || '',
    title: h1El?.textContent?.replace(/\s+/g, ' ').trim() || '',
    subtitle: subEl?.textContent?.replace(/\s+/g, ' ').trim() || '',
  };
};

const extractCleanFaqAnswerHtml = (ansEl: Element | null, originUrl: string): string => {
  if (!ansEl) return '';
  const clone = ansEl.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.cq-foot, .q-foot, .cq-acts, .ans-foot, script, style').forEach((n) => n.remove());
  // Convert .note callout divs to clean styled blockquotes
  clone.querySelectorAll('.note').forEach((noteEl) => {
    const bq = document.createElement('blockquote');
    bq.innerHTML = noteEl.innerHTML;
    noteEl.replaceWith(bq);
  });
  clone.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (href.startsWith(originUrl)) {
      a.setAttribute('href', href.slice(originUrl.length) || '/');
    }
  });
  return sanitizeRichHtmlAdmin(clone.innerHTML);
};

const escapeHtmlText = (raw: string): string =>
  String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const isTransparentLayoutWrapper = (el: HTMLElement, cs: CSSStyleDeclaration): boolean => {
  const cls = typeof el.className === 'string' ? el.className : '';
  const id = String(el.id || '');
  if (
    /\b(?:sh-wrap|dp-body|dp-sections-list|terms-main-container|privacy-main-container|care-wrap|au-desktop|au-sections|hok-dyn-body)\b/i.test(
      cls,
    ) ||
    /^(?:pf-main|sh-main|cu-main|terms-content|privacy-content)$/i.test(id) ||
    el.tagName.toLowerCase() === 'main'
  ) {
    return true;
  }
  const directSections = Array.from(el.children).filter(
    (c) => c.tagName.toLowerCase() === 'section',
  ).length;
  if (directSections >= 2) {
    const bgHex = rgbToHex(cs.backgroundColor);
    const hasBorder =
      cs.borderTopWidth !== '0px' ||
      cs.borderBottomWidth !== '0px' ||
      cs.borderLeftWidth !== '0px' ||
      cs.borderRightWidth !== '0px';
    if ((!bgHex || bgHex === 'transparent') && !hasBorder && cs.boxShadow === 'none') {
      return true;
    }
  }
  return false;
};

export function importStructuredPageFromIframe(liveUrl: string): Promise<ImportedPageResult> {
  return new Promise((resolve, reject) => {
    const sep = liveUrl.includes('?') ? '&' : '?';
    const targetSrc = `${liveUrl}${sep}import_static=1`;
    const ROOT_SELECTOR =
      'main, .pf-page, .au-desktop, .hok-hiw-page, .hok-faq-page, .cu-page, .sh-page, .hok-refunds-page, .deposit-page, .care-page, .sg-page, .terms-page, .privacy-page, .cookie-page';

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '1280px';
    iframe.style.height = '900px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.setAttribute('aria-hidden', 'true');

    let settled = false;
    let pollTimer: number | null = null;
    let settleTimer: number | null = null;
    const cleanup = () => {
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
        pollTimer = null;
      }
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Timed out while loading live page UI.'));
    }, 25000);

    const sleep = (ms: number) => new Promise<void>((res) => window.setTimeout(res, ms));

    const runExtraction = async (win: Window, doc: Document) => {
      if (settled) return;
      try {
        if (doc.getElementById('page-not-found')) {
          throw new Error(
            `No live page UI exists yet at ${liveUrl}. Add sections below or paste content from Word/Web, then publish.`,
          );
        }

        // Force scroll-reveal sections & entrance elements visible inside the unscrolled hidden iframe
        if (doc.head) {
          const revealFixStyle = doc.createElement('style');
          revealFixStyle.textContent =
            '.reveal, .reveal-stagger, .reveal-stagger *, .hok-hiw-r, .enter, .dp-enter, [class*="reveal"] { opacity: 1 !important; transform: none !important; transition: none !important; animation: none !important; visibility: visible !important; }';
          doc.head.appendChild(revealFixStyle);
          void doc.body?.offsetHeight;
        }

        const root = doc.querySelector(ROOT_SELECTOR) || doc.body;
        const originUrl = window.location.origin;
        const rootCs = win.getComputedStyle(root);
        const bodyCs = win.getComputedStyle(doc.body);
        const bgCand = rgbToHex(rootCs.backgroundColor);
        const bodyBgCand = rgbToHex(bodyCs.backgroundColor);
        const bgColor = isPlainSixHex(bgCand)
          ? bgCand
          : isPlainSixHex(bodyBgCand)
          ? bodyBgCand
          : undefined;
        const textCand = rgbToHex(rootCs.color);
        const textColor = isPlainSixHex(textCand) ? textCand : undefined;

        const heroEl = root.querySelector(
          '.dp-hero, .au-hero, .hok-hiw-hero, .fq-hero, .ch-hero, .cu-hero, .sh-hero, .sg-hero, .terms-hero, .privacy-hero, .cookie-hero, .care-hero, [class*="-hero"], [class*="__hero"], header',
        );
        const heroText = extractHeroText(heroEl, root);
        const heroItalicWord =
          heroEl?.querySelector('h1 em')?.textContent?.replace(/\s+/g, ' ').trim() || undefined;
        const searchInputEl = (heroEl || root).querySelector(
          'input[type="search"], .ch-search input, input[placeholder*="search" i]',
        ) as HTMLInputElement | null;
        const enableSearch = Boolean(searchInputEl);
        const searchPlaceholder = searchInputEl?.getAttribute('placeholder')?.trim() || undefined;
        const enableSectionBar = Boolean(
          doc.querySelector(
            '.secbar, .secbar-in, .sg-bar, .sg-bar-inner, .terms-section-bar, .privacy-section-bar, .cookie-section-bar, .hok-hiw-cn, nav[aria-label*="section navigation" i], nav[aria-label*="chapters navigation" i]',
          ),
        );
        const sgBarLabels = Array.from(doc.querySelectorAll('.sg-bar .sg-bar-tab')).map((el) =>
          el.textContent?.replace(/\s+/g, ' ').trim() || '',
        );
        const showFloatingWhatsApp = Boolean(
          doc.querySelector(
            '.wa-float, .whatsapp-float, [class*="wa-float"], [class*="whatsapp-float"], [class*="floating-wa"], [class*="wa-fab"]',
          ),
        );

        const blocks: ImportedDynamicBlock[] = [];
        const baseStamp = Date.now();
        let seq = 0;

        // Preserve hero highlights strip when present (e.g. About Us facts bar inside dark hero)
        const factsEl = heroEl?.querySelector('.au-hero__facts-grid');
        if (factsEl) {
          const factsInner = cloneComputedElement(factsEl, win, null, 'block', originUrl);
          const factsClean = sanitizeRichHtmlAdmin(
            factsInner
              ? `<div style="background-color: #1A1612; color: #FAF7F2; padding: 28px 24px; border-radius: 2px;">${factsInner}</div>`
              : '',
          );
          if (factsClean.trim()) {
            blocks.push({
              id: `imp_blk_rich_${baseStamp}_${seq++}`,
              type: 'rich',
              cardLabel: 'House Highlights',
              heading: '',
              subtitle: '',
              side: 'all',
              animation: 'fade-up',
              htmlContent: factsClean,
            });
          }
        }

        // Preserve Seller Guidelines protection shield card from Hero right column
        const shieldEl = heroEl?.querySelector('.sg-shield');
        if (shieldEl) {
          const shieldInner = cloneComputedElement(shieldEl, win, null, 'block', originUrl);
          const shieldClean = enhanceDynamicRichHtml(
            sanitizeRichHtmlAdmin(
              shieldInner
                ? `<div style="max-width: 720px; margin: 0 auto;">${shieldInner}</div>`
                : '',
            ),
          );
          if (shieldClean.trim()) {
            blocks.push({
              id: `imp_blk_rich_${baseStamp}_${seq++}`,
              type: 'rich',
              cardLabel: shieldEl.querySelector('h2')?.textContent?.trim() || 'Your piece, protected',
              heading: '',
              subtitle: '',
              side: 'all',
              animation: 'fade-up',
              htmlContent: shieldClean,
            });
          }
        }

        const extractInteractiveTabsSection = async (
          sectionEl: HTMLElement,
          sideTag?: string,
        ): Promise<ImportedDynamicBlock | null> => {
          const tablist = sectionEl.querySelector('[role="tablist"]');
          if (!tablist) return null;
          const tabButtons = Array.from(tablist.querySelectorAll('[role="tab"]')) as HTMLElement[];
          if (tabButtons.length < 2 || tabButtons.length > 10) return null;

          const sectionHeading =
            sectionEl.querySelector('h2, h3, .ex-hd h2, .mod-hd h2')?.textContent?.replace(/\s+/g, ' ').trim() ||
            `Interactive Section ${seq + 1}`;
          const sectionSub =
            sectionEl.querySelector('.ex-hd p, .mod-hd p, header p')?.textContent?.replace(/\s+/g, ' ').trim() ||
            '';

          const capturedTabs: ImportedTabItem[] = [];
          for (let idx = 0; idx < tabButtons.length; idx++) {
            const btn = tabButtons[idx];
            btn.click();
            await sleep(75);

            const labelText =
              btn.querySelector('.mo-l, .st-t, span')?.textContent?.replace(/\s+/g, ' ').trim() ||
              btn.textContent?.replace(/\s+/g, ' ').trim() ||
              `Tab ${idx + 1}`;
            const numText = btn.querySelector('.mo-n')?.textContent?.trim() || '';
            const fullLabel = numText ? `${numText} · ${labelText}` : labelText;

            const panelEl =
              sectionEl.querySelector('[role="tabpanel"]') ||
              sectionEl.querySelector('.ex-card, .mo-panel, .cp-panel, [class*="-panel"]');
            let cleanPanel = '';
            if (panelEl) {
              const panelCqs = Array.from(panelEl.querySelectorAll('.cq')) as HTMLElement[];
              if (panelCqs.length > 0) {
                const notesEl = panelEl.querySelector('.mo-notes');
                const notesHtml = notesEl
                  ? cloneComputedElement(notesEl, win, null, 'block', originUrl)
                  : '';
                const detailsChunks: string[] = [];
                for (const cq of panelCqs) {
                  const qTitle =
                    cq.querySelector('.cq-t')?.textContent?.replace(/\s+/g, ' ').trim() || 'Question';
                  const cqTagText =
                    cq.querySelector('.vd, [class*="verdict"], .cq-tag')?.textContent?.replace(/\s+/g, ' ').trim() || '';
                  let ansNode = cq.querySelector('.ans, .cq-pad, .cq-body');
                  if (!ansNode) {
                    const cqBtn = cq.querySelector('.cq-b') as HTMLElement | null;
                    cqBtn?.click();
                    await sleep(20);
                    ansNode = cq.querySelector('.ans, .cq-pad, .cq-body');
                  }
                  const ansHtml = extractCleanFaqAnswerHtml(ansNode, originUrl);
                  const badgeHtml = cqTagText
                    ? `<span style="font-family: 'DM Sans', sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.14em; color: #9c7c45; margin-left: auto; margin-right: 8px;">${escapeHtmlText(cqTagText)}</span>`
                    : '';
                  detailsChunks.push(
                    `<details class="hok-fx-details"><summary><span>${escapeHtmlText(qTitle)}</span>${badgeHtml}</summary><div class="hok-fx-details-body">${ansHtml}</div></details>`,
                  );
                }
                const combinedHtml = `${notesHtml ? `<div style="margin-bottom: 16px;">${notesHtml}</div>` : ''}<div>${detailsChunks.join('')}</div>`;
                cleanPanel = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(combinedHtml));
              } else {
                const rawPanel = cloneComputedElement(panelEl, win, null, 'block', originUrl);
                cleanPanel = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawPanel));
              }
            }
            if (cleanPanel.trim()) {
              capturedTabs.push({
                id: btn.id || `imp_tab_${baseStamp}_${seq}_${idx}`,
                label: fullLabel,
                accentColor: '#1a1612',
                contentHtml: cleanPanel,
              });
            }
          }

          if (capturedTabs.length === 0) return null;
          return {
            id: sectionEl.id || `imp_blk_tabs_${baseStamp}_${seq++}`,
            type: 'tabs',
            cardLabel: `${sectionHeading} (Interactive Tabs)`,
            heading: sectionHeading,
            subtitle: sectionSub,
            side: sideTag,
            barLabel: sectionHeading.slice(0, 28),
            animation: 'fade-up',
            tabStyle: 'underline',
            tabs: capturedTabs,
          };
        };

        const collectSections = async (
          container: Element,
          sideTag: string | undefined,
          outList: Array<{ block: ImportedDynamicBlock; fingerprint: string }>,
        ) => {
          for (const child of Array.from(container.children)) {
            const childEl = child as HTMLElement;
            if (heroEl && (childEl === heroEl || heroEl.contains(childEl))) continue;
            const cs = win.getComputedStyle(childEl);
            if (shouldSkipImportEl(childEl, cs)) continue;
            if (!childEl.textContent?.trim() && !childEl.querySelector('img, svg')) continue;

            // If wrapper itself contains hero alongside other content, descend
            if (heroEl && childEl.contains(heroEl)) {
              await collectSections(childEl, sideTag, outList);
              continue;
            }

            // Skip wrapper if it contains a page-level .mode-bar (already iterated outside)
            if (childEl.querySelector('.mode-bar')) {
              await collectSections(childEl, sideTag, outList);
              continue;
            }

            // Section containing a self-contained tablist + tabpanel (Deposit worked examples, Care moments, Care piece-by-piece, etc.)
            const hasSectionTablist = Boolean(
              childEl.querySelector('[role="tablist"] [role="tab"]') &&
                childEl.querySelector('[role="tabpanel"]'),
            );
            if (hasSectionTablist) {
              const tabBlk = await extractInteractiveTabsSection(childEl, sideTag);
              if (tabBlk) {
                const fp = `${childEl.id}|tabs|${tabBlk.heading}`;
                outList.push({ block: tabBlk, fingerprint: fp });
                continue;
              }
            }

            const cqEls = Array.from(childEl.querySelectorAll('.cq, .q'));
            if (
              cqEls.length > 0 &&
              (childEl.classList.contains('sec') ||
                childEl.classList.contains('ch') ||
                childEl.tagName.toLowerCase() === 'section')
            ) {
              const headingText =
                childEl.querySelector('.sec-hd h2, .ch-head h2, h2, h3')?.textContent?.trim() ||
                `FAQ Section ${seq + 1}`;
              const summaryText =
                childEl.querySelector('.sec-hd p, .ch-head p, .ch-intro')?.textContent?.trim() || '';
              const numText = childEl.querySelector('.sec-n')?.textContent?.trim() || '';
              const cardLabel = numText ? `${numText} · ${headingText}` : headingText;
              const chIdx = childEl.classList.contains('ch')
                ? Array.from(doc.querySelectorAll('section.ch')).indexOf(childEl)
                : -1;
              const resolvedBarLabel =
                (chIdx >= 0 && sgBarLabels[chIdx]) ? sgBarLabels[chIdx] : headingText;

              const featureEl = childEl.querySelector('.ch-feature') as HTMLElement | null;
              let emittedFeatureBlock = false;
              if (featureEl) {
                const rawFeature = cloneComputedElement(featureEl, win, null, 'block', originUrl);
                const cleanFeature = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawFeature));
                if (cleanFeature.trim()) {
                  const featureBlock: ImportedDynamicBlock = {
                    id: childEl.id || `imp_blk_rich_${baseStamp}_${seq++}`,
                    type: 'rich',
                    cardLabel: `${cardLabel} (Overview)`,
                    heading: headingText,
                    subtitle: summaryText,
                    side: sideTag,
                    sectionNumber: numText || undefined,
                    barLabel: resolvedBarLabel,
                    animation: 'fade-up',
                    htmlContent: cleanFeature,
                  };
                  outList.push({
                    block: featureBlock,
                    fingerprint: `feature|${featureBlock.id}|${headingText}`,
                  });
                  emittedFeatureBlock = true;
                }
              }

              const items: ImportedFaqItem[] = cqEls.map((cq, qIdx) => {
                const qText =
                  cq.querySelector('.cq-t, .q-text')?.textContent?.trim() || `Question ${qIdx + 1}`;
                const vd = cq.querySelector('.vd, .q-tag, [class*="verdict"], .cq-tag');
                const badgeText = vd?.textContent?.trim() || '';
                const badgeTone: 'neutral' | 'good' | 'caution' =
                  vd?.classList.contains('v-yes') || vd?.classList.contains('yes')
                    ? 'good'
                    : vd?.classList.contains('v-no') || vd?.classList.contains('no')
                    ? 'caution'
                    : 'neutral';
                const answerHtml = extractCleanFaqAnswerHtml(
                  cq.querySelector('.ans, .q-ans, .cq-pad, .cq-body'),
                  originUrl,
                );
                return {
                  id: cq.id || `imp_faq_${baseStamp}_${seq}_${qIdx}`,
                  question: qText,
                  badgeText,
                  badgeTone,
                  answerHtml,
                };
              });

              const faqBlock: ImportedDynamicBlock = {
                id: emittedFeatureBlock
                  ? `${childEl.id || `imp_blk_faq_${baseStamp}_${seq++}`}-qs`
                  : childEl.id || `imp_blk_faq_${baseStamp}_${seq++}`,
                type: 'faq',
                cardLabel: emittedFeatureBlock ? `${cardLabel} · Q&As` : cardLabel,
                heading: emittedFeatureBlock ? '' : headingText,
                subtitle: emittedFeatureBlock ? '' : summaryText,
                side: sideTag,
                sectionNumber: emittedFeatureBlock ? undefined : numText || undefined,
                barLabel: emittedFeatureBlock ? undefined : resolvedBarLabel,
                animation: 'fade-up',
                items,
              };
              const fp = `faq|${faqBlock.id}|${headingText}`;
              outList.push({ block: faqBlock, fingerprint: fp });
              continue;
            }

            if (isTransparentLayoutWrapper(childEl, cs)) {
              await collectSections(childEl, sideTag, outList);
              continue;
            }

            const rawHtml = cloneComputedElement(childEl, win, null, 'block', originUrl);
            const cleanHtml = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawHtml));
            if (!cleanHtml.trim()) continue;

            const headingCand =
              childEl
                .querySelector('h2, h3, .lg-hd h2, .side-tab[aria-selected="true"] .st-t')
                ?.textContent?.replace(/\s+/g, ' ').trim() ||
              childEl.querySelector('blockquote')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 60) ||
              childEl.getAttribute('aria-label')?.trim() ||
              `Section ${seq + 1}`;

            const richBlock: ImportedDynamicBlock = {
              id: childEl.id || `imp_blk_rich_${baseStamp}_${seq++}`,
              type: 'rich',
              cardLabel: headingCand,
              heading: '',
              subtitle: '',
              side: sideTag,
              barLabel: childEl.id && headingCand.length <= 28 ? headingCand : undefined,
              animation: 'fade-up',
              htmlContent: cleanHtml,
            };
            const fp = String(childEl.textContent || '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 140);
            outList.push({ block: richBlock, fingerprint: fp });
          }
        };

        // Detect page-level mode-bar perspective switcher (e.g. Refunds PolicyTabs)
        const modeBarButtons = Array.from(
          doc.querySelectorAll('.mode-bar .mode-tab'),
        ) as HTMLElement[];
        const faqMomentCards = Array.from(
          doc.querySelectorAll('.ch-card[data-m]'),
        ) as HTMLElement[];
        let extractedSides: ImportedPageSide[] | undefined;
        let sidesStyle: 'bar' | 'arch-cards' | undefined;
        let sidesLabel: string | undefined;
        let faqLayout: 'accordion' | 'split-reading' | undefined;

        if (modeBarButtons.length >= 2 && modeBarButtons.length <= 4) {
          extractedSides = [];
          const perSideCollected: Array<{
            sideId: string;
            entries: Array<{ block: ImportedDynamicBlock; fingerprint: string }>;
          }> = [];

          for (let mIdx = 0; mIdx < modeBarButtons.length; mIdx++) {
            const btn = modeBarButtons[mIdx];
            btn.click();
            await sleep(95);

            const kicker = btn.querySelector('.mt-k')?.textContent?.trim() || 'Policy perspective';
            const titleText =
              btn.querySelector('.mt-t')?.textContent?.trim() ||
              btn.textContent?.replace(/\s+/g, ' ').trim() ||
              `View ${mIdx + 1}`;
            const rawSideId = titleText
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '') || `side-${mIdx + 1}`;
            extractedSides.push({
              id: rawSideId,
              eyebrow: kicker,
              title: titleText,
              shortLabel: titleText,
            });

            const entries: Array<{ block: ImportedDynamicBlock; fingerprint: string }> = [];
            await collectSections(root, rawSideId, entries);
            perSideCollected.push({ sideId: rawSideId, entries });
          }

          // Deduplicate blocks appearing identically on multiple sides -> mark side: 'all'
          const fpCount = new Map<string, number>();
          perSideCollected.forEach((sc) => {
            const seenLocal = new Set<string>();
            sc.entries.forEach((e) => {
              if (!seenLocal.has(e.fingerprint)) {
                seenLocal.add(e.fingerprint);
                fpCount.set(e.fingerprint, (fpCount.get(e.fingerprint) || 0) + 1);
              }
            });
          });
          const emittedShared = new Set<string>();
          perSideCollected.forEach((sc) => {
            sc.entries.forEach(({ block, fingerprint }) => {
              if ((fpCount.get(fingerprint) || 0) > 1) {
                if (emittedShared.has(fingerprint)) return;
                emittedShared.add(fingerprint);
                blocks.push({ ...block, side: 'all' });
              } else {
                blocks.push(block);
              }
            });
          });
        } else if (faqMomentCards.length >= 2 && faqMomentCards.length <= 8) {
          // FAQs Concierge Hero Moment cards (.ch-card[data-m]) + section chips + reading-pane Q&As
          extractedSides = [];
          sidesStyle = 'arch-cards';
          faqLayout = 'split-reading';
          sidesLabel =
            doc.querySelector('.ch-lede')?.textContent?.replace(/\s+/g, ' ').trim() ||
            'Or choose where you are';

          // Preserve Hygiene Promise Banner & Account quick link right under the 6 Arch Moment Cards
          const faqTopBanners: Array<{ idPrefix: string; selector: string; cardLabel: string }> = [
            { idPrefix: 'imp_faq_promise', selector: '.promise', cardLabel: 'Our Hygiene Promise' },
            { idPrefix: 'imp_faq_account_link', selector: '.ch-else', cardLabel: 'Looking for something else?' },
          ];
          faqTopBanners.forEach(({ idPrefix, selector, cardLabel }) => {
            const el = doc.querySelector(selector) as HTMLElement | null;
            if (!el) return;
            const rawHtml = cloneComputedElement(el, win, null, 'block', originUrl);
            const cleanHtml = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawHtml));
            if (cleanHtml.trim()) {
              blocks.push({
                id: `${idPrefix}_${baseStamp}_${seq++}`,
                type: 'rich',
                cardLabel,
                heading: '',
                subtitle: '',
                side: 'all',
                animation: 'fade-up',
                htmlContent: cleanHtml,
              });
            }
          });

          const extractVisibleFaqRows = async (
            sectionHeading: string,
            barLabel: string,
            sideId: string,
            momentTitle: string,
          ) => {
            const rows = Array.from(
              doc.querySelectorAll('#moment-section .cl .cq'),
            ) as HTMLElement[];
            if (rows.length === 0) return;

            const items: ImportedFaqItem[] = [];
            for (let rIdx = 0; rIdx < rows.length; rIdx++) {
              const row = rows[rIdx];
              const rowBtn = row.querySelector('.cq-b') as HTMLElement | null;
              rowBtn?.click();
              await new Promise<void>((r) => win.requestAnimationFrame(() => r()));
              await sleep(14);

              const qText =
                row.querySelector('.cq-t')?.textContent?.replace(/\s+/g, ' ').trim() ||
                `Question ${rIdx + 1}`;
              const badgeText =
                row.querySelector('.cq-tag')?.textContent?.replace(/\s+/g, ' ').trim() || '';
              const badgeLow = badgeText.toLowerCase();
              const badgeTone: 'neutral' | 'good' | 'caution' = badgeLow.includes('preloved')
                ? 'good'
                : badgeLow.includes('rent')
                ? 'caution'
                : 'neutral';
              const ansSource =
                doc.querySelector('#moment-section .pane .ans') ||
                row.querySelector('.cq-inline .ans') ||
                row.querySelector('.ans, .cq-pad, .cq-body');
              const answerHtml = extractCleanFaqAnswerHtml(ansSource, originUrl);
              const rawQId = row.id.replace(/^q-/, '').trim();

              items.push({
                id: rawQId || `imp_faq_${baseStamp}_${seq}_${rIdx}`,
                question: qText,
                badgeText: badgeText || undefined,
                badgeTone,
                answerHtml,
              });
            }

            if (items.length > 0) {
              const hasRentalPlan = Boolean(doc.querySelector('#moment-section .plan'));
              const pledgeEl = doc.querySelector('#moment-section .pledge') as HTMLElement | null;
              let careNoteHtml: string | undefined;
              if (pledgeEl) {
                const rawPledge = cloneComputedElement(pledgeEl, win, null, 'block', originUrl);
                const cleanPledge = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawPledge));
                if (cleanPledge.trim()) careNoteHtml = cleanPledge;
              }
              blocks.push({
                id: `imp_blk_faq_${baseStamp}_${seq++}`,
                type: 'faq',
                cardLabel: `${momentTitle} · ${sectionHeading}`,
                heading: sectionHeading,
                subtitle: '',
                side: sideId,
                barLabel: barLabel.slice(0, 28),
                animation: 'fade-up',
                showRentalPlanner: hasRentalPlan || undefined,
                careNoteHtml,
                items,
              });
            }
          };

          const collectCurrentMomentSections = async (momentId: string, titleText: string) => {
            const chips = Array.from(
              doc.querySelectorAll('#moment-section .mo-chips .mo-chip'),
            ) as HTMLElement[];

            if (chips.length > 0) {
              for (let cIdx = 0; cIdx < chips.length; cIdx++) {
                const chip = chips[cIdx];
                chip.click();
                await sleep(60);
                const chipTitle =
                  chip.querySelector('span')?.textContent?.replace(/\s+/g, ' ').trim() ||
                  chip.textContent?.replace(/\s+/g, ' ').trim() ||
                  `Section ${cIdx + 1}`;
                await extractVisibleFaqRows(chipTitle, chipTitle, momentId, titleText);
              }
            } else {
              const momentHeading =
                doc.querySelector('#moment-section .mo-h2')?.textContent?.replace(/\s+/g, ' ').trim() ||
                titleText;
              await extractVisibleFaqRows(momentHeading, titleText, momentId, titleText);
            }
          };

          for (let mIdx = 0; mIdx < faqMomentCards.length; mIdx++) {
            const card = faqMomentCards[mIdx];
            const momentId =
              card.getAttribute('data-m')?.trim() || `moment-${mIdx + 1}`;
            const eyebrow =
              card.querySelector('.for')?.textContent?.replace(/\s+/g, ' ').trim() ||
              'FAQ moment';
            const titleText =
              card.querySelector('.t')?.textContent?.replace(/\s+/g, ' ').trim() ||
              `Moment ${mIdx + 1}`;
            const countLabel =
              card.querySelector('.n')?.textContent?.replace(/\s+/g, ' ').trim() || undefined;
            const inlineBg = String(card.style.background || '').trim();
            const compBgImg = win.getComputedStyle(card).backgroundImage;
            const bgGradient = inlineBg
              ? inlineBg
              : compBgImg && compBgImg !== 'none' && isSafeGradient(compBgImg)
              ? compBgImg
              : undefined;
            const dotColor = /renting/i.test(eyebrow)
              ? '#C45C3E'
              : /preloved/i.test(eyebrow)
              ? '#D4B16A'
              : '#C9A96E';

            card.click();
            await sleep(90);

            const secKicker =
              doc.querySelector('#moment-section .mo-k')?.textContent?.replace(/\s+/g, ' ').trim() ||
              eyebrow;
            const secTitle =
              doc.querySelector('#moment-section .mo-h2')?.textContent?.replace(/\s+/g, ' ').trim() ||
              titleText;
            const secItalicWord =
              doc.querySelector('#moment-section .mo-h2 em')?.textContent?.replace(/\s+/g, ' ').trim() ||
              undefined;
            const secSubtitle =
              doc.querySelector('#moment-section .mo-sub')?.textContent?.replace(/\s+/g, ' ').trim() ||
              undefined;

            extractedSides.push({
              id: momentId,
              eyebrow,
              title: titleText,
              shortLabel: titleText,
              bgGradient,
              countLabel,
              dotColor,
              showArch: true,
              sectionKicker: secKicker,
              sectionTitle: secTitle,
              sectionItalicWord: secItalicWord,
              sectionSubtitle: secSubtitle,
            });

            await collectCurrentMomentSections(momentId, titleText);
          }

          // Also capture hidden "account" moment when "Your account, data and how to reach us" button exists
          const accountBtn = doc.querySelector('.ch-else-btn') as HTMLElement | null;
          if (accountBtn) {
            accountBtn.click();
            await sleep(90);
            const accTitle =
              accountBtn.textContent?.replace(/\s+/g, ' ').trim() ||
              'Your account, data and how to reach us';
            const accKicker =
              doc.querySelector('#moment-section .mo-k')?.textContent?.replace(/\s+/g, ' ').trim() ||
              'ACCOUNT & SUPPORT';
            const accSecTitle =
              doc.querySelector('#moment-section .mo-h2')?.textContent?.replace(/\s+/g, ' ').trim() ||
              accTitle;
            const accItalicWord =
              doc.querySelector('#moment-section .mo-h2 em')?.textContent?.replace(/\s+/g, ' ').trim() ||
              undefined;
            const accSubtitle =
              doc.querySelector('#moment-section .mo-sub')?.textContent?.replace(/\s+/g, ' ').trim() ||
              undefined;
            extractedSides.push({
              id: 'account',
              eyebrow: 'ACCOUNT & SUPPORT',
              title: accTitle,
              shortLabel: 'My Account',
              isHiddenCard: true,
              sectionKicker: accKicker,
              sectionTitle: accSecTitle,
              sectionItalicWord: accItalicWord,
              sectionSubtitle: accSubtitle,
            });
            await collectCurrentMomentSections('account', 'Account & Data');
          }

          // Preserve Policies Line (.pol) & Still Wondering support band (.still) once at bottom across all moments
          const sharedFaqFooterSelectors = ['.pol', '.still'];
          sharedFaqFooterSelectors.forEach((sel, fIdx) => {
            const el = doc.querySelector(sel) as HTMLElement | null;
            if (!el) return;
            const rawHtml = cloneComputedElement(el, win, null, 'block', originUrl);
            const cleanHtml = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawHtml));
            if (cleanHtml.trim()) {
              const cardLabel =
                el.querySelector('h2, h3, strong')?.textContent?.replace(/\s+/g, ' ').trim() ||
                (sel === '.pol' ? 'The Full Policies' : 'Still Wondering Support Band');
              blocks.push({
                id: `imp_faq_footer_${fIdx}_${baseStamp}_${seq++}`,
                type: 'rich',
                cardLabel,
                heading: '',
                subtitle: '',
                side: 'all',
                animation: 'fade-up',
                htmlContent: cleanHtml,
              });
            }
          });
        } else {
          const singleEntries: Array<{ block: ImportedDynamicBlock; fingerprint: string }> = [];
          await collectSections(root, undefined, singleEntries);
          singleEntries.forEach(({ block }) => blocks.push(block));
        }

        // Extract Popular jump chips from Hero and match them to imported FAQ IDs
        const popButtons = Array.from(
          (heroEl || root).querySelectorAll('.ch-pop button'),
        ) as HTMLElement[];
        const allImportedFaqs = blocks.flatMap((blk) =>
          blk.type === 'faq' && Array.isArray(blk.items)
            ? blk.items.map((it) => ({
                id: it.id,
                qNorm: it.question.toLowerCase().trim(),
                side: blk.side && blk.side !== 'all' ? blk.side : undefined,
              }))
            : [],
        );
        const popularLinks: ImportedPopularLink[] = [];
        popButtons.forEach((btn, pIdx) => {
          const label = btn.textContent?.replace(/\s+/g, ' ').trim();
          if (!label) return;
          const lNorm = label.toLowerCase();
          const matchFaq =
            allImportedFaqs.find((f) => f.qNorm === lNorm) ||
            allImportedFaqs.find((f) => f.qNorm.includes(lNorm) || lNorm.includes(f.qNorm));
          if (matchFaq) {
            popularLinks.push({
              id: `imp_pop_${baseStamp}_${pIdx}`,
              label,
              targetId: matchFaq.id,
              side: matchFaq.side,
            });
          }
        });

        // Fallback to single block if root had custom structure
        if (blocks.length === 0) {
          const rawImported = cloneComputedElement(root, win, null, 'block', originUrl);
          const cleanHtml = enhanceDynamicRichHtml(sanitizeRichHtmlAdmin(rawImported));
          if (cleanHtml.trim()) {
            blocks.push({
              id: `imp_blk_rich_${baseStamp}_0`,
              type: 'rich',
              cardLabel: heroText.title || 'Imported Page Content',
              heading: '',
              subtitle: '',
              animation: 'fade-up',
              htmlContent: cleanHtml,
            });
          }
        }

        settled = true;
        window.clearTimeout(timeout);
        cleanup();

        if (!heroText.title && blocks.length === 0) {
          reject(new Error('Imported page returned empty content.'));
        } else {
          resolve({
            eyebrow: heroText.eyebrow,
            title: heroText.title,
            heroItalicWord,
            subtitle: heroText.subtitle,
            bgColor,
            textColor,
            enableSearch,
            searchPlaceholder,
            popularLinks: popularLinks.length > 0 ? popularLinks : undefined,
            enableSectionBar: faqLayout === 'split-reading' ? false : enableSectionBar,
            sides: extractedSides,
            sidesStyle,
            sidesLabel,
            faqLayout,
            showFloatingWhatsApp,
            blocks,
          });
        }
      } catch (err: any) {
        settled = true;
        window.clearTimeout(timeout);
        cleanup();
        reject(err);
      }
    };

    iframe.onload = () => {
      const pollStarted = Date.now();
      const pollReady = () => {
        if (settled) return;
        try {
          const win = iframe.contentWindow;
          const doc = iframe.contentDocument || win?.document;
          if (!win || !doc) {
            settled = true;
            window.clearTimeout(timeout);
            cleanup();
            reject(new Error('Could not access iframe document.'));
            return;
          }
          const notFound = doc.getElementById('page-not-found');
          const matchedRoot = doc.querySelector(ROOT_SELECTOR);
          const hasContent = Boolean(matchedRoot && (matchedRoot.textContent || '').trim().length > 20);
          if (notFound || hasContent || Date.now() - pollStarted >= 6000) {
            settleTimer = window.setTimeout(() => runExtraction(win, doc), 250);
            return;
          }
          pollTimer = window.setTimeout(pollReady, 150);
        } catch (err: any) {
          settled = true;
          window.clearTimeout(timeout);
          cleanup();
          reject(err);
        }
      };
      pollReady();
    };

    iframe.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      cleanup();
      reject(new Error('Failed to load page inside hidden importer frame.'));
    };

    document.body.appendChild(iframe);
    iframe.src = targetSrc;
  });
}

export async function importComputedHtmlFromIframe(liveUrl: string): Promise<string> {
  const res = await importStructuredPageFromIframe(liveUrl);
  return res.blocks.map((b) => b.htmlContent || '').filter(Boolean).join('\n');
}

export default sanitizeRichHtmlAdmin;
