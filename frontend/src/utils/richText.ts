const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'S',
  'STRIKE',
  'DEL',
  'UL',
  'OL',
  'LI',
  'P',
  'DIV',
  'BR',
  'SPAN',
  'FONT',
  'A',
]);

export function hasRichHtmlTags(value?: string | null): boolean {
  if (!value) return false;
  return /<\/?(b|strong|i|em|u|s|strike|del|ul|ol|li|p|div|br|span|font|a)\b/i.test(value);
}

export function stripHtmlToPlainText(value?: string | null): string {
  if (!value) return '';
  if (!hasRichHtmlTags(value)) return value;
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(value, 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function sanitizeRichMessageHtml(dirtyHtml: string): string {
  if (!dirtyHtml || typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(dirtyHtml, 'text/html');

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT') {
      return null;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      Array.from(el.childNodes).forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const out = document.createElement(tag === 'FONT' ? 'span' : tag.toLowerCase());

    if (tag === 'A') {
      const href = (el.getAttribute('href') || '').trim();
      if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) {
        out.setAttribute('href', href);
        out.setAttribute('target', '_blank');
        out.setAttribute('rel', 'noopener noreferrer');
      }
    }

    const styleParts: string[] = [];
    if (el.style?.fontFamily) {
      styleParts.push(`font-family: ${el.style.fontFamily}`);
    } else if (tag === 'FONT' && el.getAttribute('face')) {
      styleParts.push(`font-family: ${el.getAttribute('face')}`);
    }
    if (el.style?.fontSize) {
      styleParts.push(`font-size: ${el.style.fontSize}`);
    }
    if (el.style?.textDecoration) {
      styleParts.push(`text-decoration: ${el.style.textDecoration}`);
    }
    if (styleParts.length > 0) {
      out.setAttribute('style', styleParts.join('; '));
    }

    Array.from(el.childNodes).forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) out.appendChild(cleaned);
    });

    return out;
  };

  const container = document.createElement('div');
  Array.from(doc.body.childNodes).forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  });

  return container.innerHTML;
}
