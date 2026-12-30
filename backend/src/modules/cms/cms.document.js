import { AppError } from '../../utils/AppError.js';
import { fontSizeStyle, IMAGE_NAME, MEDIA_PATH, sanitizePage } from './cms.sanitize.js';

/*
 * Checks a document made by the page editor (TipTap JSON) and turns it into HTML. Only what is listed
 * here gets through, so the stored document is as safe to open as the HTML is to show. A feature
 * added to the editor (frontend/src/components/editor/extensions.js) must be added here too.
 */

const MAX_DEPTH = 60;

const invalid = () =>
  new AppError(422, 'INVALID_DOCUMENT', 'This text contains something the editor does not support');

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

const wholeNumber = (value, min, max) => {
  const number = Math.round(Number(value));
  return number >= min && number <= max ? number : null;
};

// --- Attribute values: each returns a clean value, or null ---

const ALIGNMENTS = ['left', 'center', 'right', 'justify'];
const alignment = (value) => (ALIGNMENTS.includes(value) ? value : null);

/** Always #rrggbb. Pasted text often uses rgb(). */
function color(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  if (/^#[0-9a-f]{3}$/.test(text)) return text.replace(/[0-9a-f]/g, '$&$&');
  const parts = /^rgb\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\)$/.exec(text)?.slice(1).map(Number);
  if (!parts || parts.some((part) => part > 255)) return null;
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

/** Text copied from a published page has sizes such as min(48px, 10cqi). */
function fontSize(value) {
  const text = String(value ?? '').replace(/^min\((.+), 10cqi\)$/, '$1').trim();
  const [, number, unit] = /^(\d{1,3}(?:\.\d+)?)(px|pt)$/.exec(text) ?? [];
  const pixels = wholeNumber(unit === 'pt' ? (number * 4) / 3 : number, 8, 96);
  return pixels && `${pixels}px`;
}

/** A web, email or phone address, or a page of this website. */
export function safeHref(value) {
  const href = String(value ?? '').trim();
  // eslint-disable-next-line no-control-regex
  if (href.length > 2000 || /[\\\s\u0000-\u001f]/.test(href)) return null;
  if (/^\/(?!\/)/.test(href)) return href;
  if (/^(mailto|tel):[^/]/i.test(href)) return href;
  return /^https?:\/\//i.test(href) && URL.canParse(href) ? href : null;
}

const styleOf = (styles) => {
  const text = Object.entries(styles)
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
  return text && ` style="${text}"`;
};
const alignStyle = ({ textAlign }) => styleOf({ 'text-align': textAlign });

// --- Text ---

const simpleMark = (tag) => ({ attrs: () => ({}), html: (attrs, text) => `<${tag}>${text}</${tag}>` });

/** In the order they are nested, innermost first. A mark without usable attributes is dropped. */
const MARKS = {
  strike: simpleMark('s'),
  underline: simpleMark('u'),
  italic: simpleMark('em'),
  bold: simpleMark('strong'),
  textStyle: {
    attrs: (raw) => {
      const attrs = {
        color: color(raw.color),
        backgroundColor: color(raw.backgroundColor),
        fontSize: fontSize(raw.fontSize),
      };
      return Object.values(attrs).some(Boolean) ? attrs : null;
    },
    html: (attrs, text) =>
      `<span${styleOf({
        color: attrs.color,
        'background-color': attrs.backgroundColor,
        'font-size': attrs.fontSize && fontSizeStyle(parseInt(attrs.fontSize, 10)),
      })}>${text}</span>`,
  },
  link: {
    attrs: (raw) => {
      const href = safeHref(raw.href);
      return href && { href, target: raw.target === '_blank' ? '_blank' : null };
    },
    html: ({ href, target }, text) =>
      `<a href="${escapeHtml(href)}"${target ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`,
  },
};
const MARK_ORDER = Object.keys(MARKS);

function cleanMarks(marks = []) {
  if (!Array.isArray(marks)) throw invalid();
  return marks
    .map((mark) => {
      if (!Object.hasOwn(MARKS, mark?.type)) throw invalid();
      const attrs = MARKS[mark.type].attrs(mark.attrs ?? {});
      return attrs && { type: mark.type, ...(Object.keys(attrs).length > 0 && { attrs }) };
    })
    .filter(Boolean)
    .sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
}

const withMarks = (marks, text) =>
  marks.reduce((html, { type, attrs }) => MARKS[type].html(attrs, html), text);

/** Neighbouring pieces of one link become one link, even when only a part of it is bold. */
function inlineHtml(nodes) {
  const linkOf = ({ marks = [] }) => marks.find(({ type }) => type === 'link');
  const groups = [];
  for (const node of nodes) {
    const link = linkOf(node);
    const key = JSON.stringify(link ?? null);
    if (groups.at(-1)?.key !== key) groups.push({ key, link, html: '' });
    const own = (node.marks ?? []).filter((mark) => mark !== link);
    groups.at(-1).html += withMarks(own, node.type === 'text' ? escapeHtml(node.text) : '<br>');
  }
  return groups.map(({ link, html }) => (link ? withMarks([link], html) : html)).join('');
}

// --- Blocks ---

const BLOCKS = [
  'paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote', 'horizontalRule', 'image', 'table',
];
const wrap = (tag) => (node, content) => `<${tag}>${content}</${tag}>`;

const cellAttrs = (raw) => {
  const widths = Array.isArray(raw.colwidth) ? raw.colwidth.slice(0, 100) : [];
  const colwidth = widths.map((width) => wholeNumber(width, 20, 2000));
  return {
    colspan: wholeNumber(raw.colspan, 1, 100) ?? 1,
    rowspan: wholeNumber(raw.rowspan, 1, 1000) ?? 1,
    colwidth: colwidth.some(Boolean) ? colwidth : null,
  };
};
const spans = ({ colspan, rowspan }) =>
  (colspan > 1 ? ` colspan="${colspan}"` : '') + (rowspan > 1 ? ` rowspan="${rowspan}"` : '');

const isHeaderRow = ({ content = [] }) =>
  content.length > 0 && content.every(({ type }) => type === 'tableHeader');

function tableHtml({ content }) {
  const [first] = content;
  const columns = first.content.flatMap(({ attrs }) =>
    Array.from({ length: attrs.colspan }, (_, index) => attrs.colwidth?.[index] ?? null),
  );
  const colgroup = columns.some(Boolean)
    ? `<colgroup>${columns.map((width) => (width ? `<col style="width:${width}px">` : '<col>')).join('')}</colgroup>`
    : '';
  // Cells that reach into the next row cannot be in the head of the table.
  const hasHead =
    isHeaderRow(first) && content.length > 1 && first.content.every(({ attrs }) => attrs.rowspan === 1);
  const rows = content.map((row) => NODES.tableRow.html(row, isHeaderRow(row) ? 'col' : 'row'));
  const head = hasHead ? `<thead>${rows.shift()}</thead>` : '';
  return `<div class="table-scroll"><table>${colgroup}${head}<tbody>${rows.join('')}</tbody></table></div>`;
}

/**
 * attrs:   cleans the attributes. null refuses the node, and it is left out.
 * content: the types it may contain
 * html:    (node, content as HTML) => HTML
 */
const NODES = {
  doc: { content: BLOCKS, html: (node, content) => content },
  paragraph: {
    attrs: ({ textAlign }) => ({ textAlign: alignment(textAlign) }),
    content: ['text', 'hardBreak'],
    html: ({ attrs }, content) => `<p${alignStyle(attrs)}>${content}</p>`,
  },
  heading: {
    attrs: ({ level, textAlign }) => ({
      level: wholeNumber(level, 1, 6) ?? 2,
      textAlign: alignment(textAlign),
    }),
    content: ['text', 'hardBreak'],
    html: ({ attrs }, content) =>
      `<h${attrs.level}${alignStyle(attrs)}>${content}</h${attrs.level}>`,
  },
  text: {},
  hardBreak: {},
  bulletList: { content: ['listItem'], html: wrap('ul') },
  orderedList: {
    attrs: ({ start }) => ({ start: wholeNumber(start, 0, 100_000) ?? 1 }),
    content: ['listItem'],
    html: ({ attrs }, content) =>
      `<ol${attrs.start === 1 ? '' : ` start="${attrs.start}"`}>${content}</ol>`,
  },
  listItem: { content: BLOCKS, html: wrap('li') },
  blockquote: { content: BLOCKS, html: wrap('blockquote') },
  horizontalRule: { html: () => '<hr>' },
  image: {
    attrs: ({ src, alt, width, textAlign }) =>
      IMAGE_NAME.test(src)
        ? {
            src,
            alt: String(alt ?? '').trim().slice(0, 300),
            width: width ? wholeNumber(width, 20, 2000) : null,
            textAlign: alignment(textAlign),
          }
        : null,
    html: ({ attrs }) =>
      `<figure${alignStyle(attrs)}><img src="${MEDIA_PATH}${attrs.src}" alt="${escapeHtml(attrs.alt)}"${
        attrs.width ? ` width="${attrs.width}"` : ''
      } loading="lazy"></figure>`,
  },
  table: { content: ['tableRow'], html: tableHtml },
  tableRow: {
    content: ['tableHeader', 'tableCell'],
    html: ({ content }, scope) =>
      `<tr>${content
        .map((cell) => {
          const inside = blocksHtml(cell.content);
          return cell.type === 'tableHeader'
            ? `<th scope="${scope}"${spans(cell.attrs)}>${inside}</th>`
            : `<td${spans(cell.attrs)}>${inside}</td>`;
        })
        .join('')}</tr>`,
  },
  tableHeader: { attrs: cellAttrs, content: BLOCKS },
  tableCell: { attrs: cellAttrs, content: BLOCKS },
};

function cleanNode(node, allowed, depth) {
  if (depth > MAX_DEPTH || !allowed.includes(node?.type)) throw invalid();
  const { type } = node;
  if (type === 'text') {
    if (typeof node.text !== 'string' || node.text === '') throw invalid();
    const marks = cleanMarks(node.marks);
    return { type, text: node.text, ...(marks.length > 0 && { marks }) };
  }
  const rules = NODES[type];
  const attrs = rules.attrs?.(node.attrs ?? {});
  if (attrs === null) return null;
  const children = node.content ?? [];
  if (!Array.isArray(children) || (children.length > 0 && !rules.content)) throw invalid();
  const content = children
    .map((child) => cleanNode(child, rules.content, depth + 1))
    .filter(Boolean);
  // A table needs rows, and a list needs items. Text blocks may be empty.
  const isText = rules.content?.includes('text');
  if (rules.content && !isText && content.length === 0) {
    if (!rules.content.includes('paragraph')) throw invalid();
    content.push({ type: 'paragraph', attrs: { textAlign: null } });
  }
  return { type, ...(attrs && { attrs }), ...(content.length > 0 && { content }) };
}

function nodeHtml(node) {
  const { content = [], type } = node;
  const isText = NODES[type].content?.includes('text');
  // Tables build their own rows.
  if (type === 'table') return tableHtml(node);
  return NODES[type].html(node, isText ? inlineHtml(content) : blocksHtml(content));
}
const blocksHtml = (nodes) => nodes.map(nodeHtml).join('');

const hasContent = ({ type, text, content = [] }) =>
  ['image', 'table', 'horizontalRule'].includes(type) ||
  Boolean(text?.trim()) ||
  content.some(hasContent);

const LINES = ['paragraph', 'heading', 'hardBreak', 'listItem', 'tableRow'];
/** The words of a clean document, with its lines, for searching and for search engines. */
export const plainText = (node) =>
  linesOf(node)
    .replace(/ *\n\s*/g, '\n')
    .trim();
const linesOf = ({ type, text = '', content = [] }) =>
  text + content.map(linesOf).join(type === 'tableRow' ? ' ' : '') + (LINES.includes(type) ? '\n' : '');

/** Returns { document, html, isEmpty }. Both are clean, and say the same. */
export function cleanDocument(input) {
  const document = cleanNode(input, ['doc'], 0);
  return { document, html: sanitizePage(nodeHtml(document)), isEmpty: !hasContent(document) };
}
