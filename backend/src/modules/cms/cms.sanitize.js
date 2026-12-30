import sanitizeHtml from 'sanitize-html';

/** Where uploaded images are served. The website puts the address of the API in front of it. */
export const MEDIA_PATH = '/api/v1/media/';
export const IMAGE_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

const HEX = /^#[0-9a-f]{6}$/;
const PIXELS = /^\d{1,4}px$/;
// Large text shrinks on small screens; see fontSizeStyle.
const FONT_SIZE = /^(\d{1,2}px|min\(\d{1,2}px, 10cqi\))$/;
const ALIGN = /^(left|center|right|justify)$/;

/** Everything a page may contain. Whatever is not listed is removed. */
const ALLOWED = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'blockquote', 'ul', 'ol', 'li',
    'strong', 'em', 'u', 's', 'span', 'a', 'figure', 'img', 'div',
    'table', 'colgroup', 'col', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'loading'],
    ol: ['start'],
    th: ['colspan', 'rowspan', 'scope'],
    td: ['colspan', 'rowspan'],
    '*': ['style'],
  },
  allowedClasses: { div: ['table-scroll'] },
  allowedStyles: {
    '*': { 'text-align': [ALIGN] },
    span: { color: [HEX], 'background-color': [HEX], 'font-size': [FONT_SIZE] },
    col: { width: [PIXELS] },
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowProtocolRelative: false,
  exclusiveFilter: ({ tag, attribs }) =>
    tag === 'img' &&
    !(attribs.src?.startsWith(MEDIA_PATH) && IMAGE_NAME.test(attribs.src.slice(MEDIA_PATH.length))),
};

/** The last step before any page is stored. */
export const sanitizePage = (html) => sanitizeHtml(html, ALLOWED);

/** The same for a converted Word document. styleOf turns a class into styles that are allowed. */
export function sanitizeImport(html, styleOf) {
  const classToStyle = (tagName, { class: name, ...attribs }) => {
    const style = name && styleOf(name);
    return { tagName, attribs: { ...attribs, ...(style && { style }) } };
  };
  const names = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span'];
  return sanitizeHtml(html, {
    ...ALLOWED,
    transformTags: {
      ...Object.fromEntries(names.map((name) => [name, classToStyle])),
      // Links to footnotes and bookmarks lead nowhere on the website.
      a: (tagName, attribs) =>
        attribs.href?.startsWith('#') ? { tagName: 'span', attribs: {} } : { tagName, attribs },
    },
  });
}

/** Large sizes shrink with the width of the text, so they fit on a phone and in the preview. */
export const fontSizeStyle = (pixels) => (pixels > 28 ? `min(${pixels}px, 10cqi)` : `${pixels}px`);
