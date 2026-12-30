import JSZip from 'jszip';
import mammoth from 'mammoth';
import multer from 'multer';
import { AppError } from '../../utils/AppError.js';
import { saveImage } from '../media/media.upload.js';
import { MEDIA_PATH, sanitizeImport } from './cms.sanitize.js';

const MEGABYTE = 1024 * 1024;
const MAX_FILE_MB = 10;
const MAX_UNPACKED_MB = 100;
const MAX_PARTS = 2000;
const MAX_IMAGES = 60;
const MAX_IMAGE_MB = 5;

/** Reads one file named "document" into memory, so its contents can be checked. */
export const receiveWordFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_MB * MEGABYTE, files: 1 },
}).single('document');

const notWord = () =>
  new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Choose a Word document (.docx). Save older .doc files as .docx first.');
const tooLarge = () =>
  new AppError(413, 'FILE_TOO_LARGE', 'This document is too large to import. Split it into parts.');

// --- Opening the file ---

/** Unpacks a part without keeping it, because the sizes written in a zip file can be false. */
const measure = (entry, limit) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const stream = entry.internalStream('uint8array');
    stream
      .on('data', (chunk) => {
        size += chunk.length;
        if (size > limit) {
          stream.pause();
          reject(tooLarge());
        }
      })
      .on('error', reject)
      .on('end', () => resolve(size))
      .resume();
  });

const WORD_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';

async function openWordFile(file) {
  const isZip = file.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  if (!isZip || !file.originalname.toLowerCase().endsWith('.docx')) throw notWord();

  const zip = await JSZip.loadAsync(file.buffer).catch(() => {
    throw notWord();
  });
  const entries = Object.values(zip.files);
  if (entries.length > MAX_PARTS) throw tooLarge();
  let left = MAX_UNPACKED_MB * MEGABYTE;
  for (const entry of entries) left -= await measure(entry, left);

  // Documents with macros and templates have another type.
  const types = await zip.file('[Content_Types].xml')?.async('string');
  if (!types?.includes(WORD_TYPE) || !zip.file('word/document.xml')) throw notWord();
  return zip;
}

// --- Colours and sizes, which Mammoth leaves out ---

const BODY_SIZE = 17; // Pixels, the same as .rich-content on the website.
const DEFAULT_WORD_SIZE = 20; // Half points.
const PLAIN_COLORS = ['000000', 'FFFFFF'];

const valueOf = (xml, tag) => new RegExp(`<w:${tag}\\s[^>]*?w:val="([0-9A-Za-z]+)"`).exec(xml)?.[1];

function commonSize(runs, defaultSize) {
  const letters = new Map();
  for (const run of runs) {
    const size = Number(valueOf(run, 'sz')) || defaultSize;
    const text = run.match(/<w:t[ >][^<]*/g)?.join('').length ?? 0;
    letters.set(size, (letters.get(size) ?? 0) + text);
  }
  return [...letters].sort(([, a], [, b]) => b - a)[0]?.[0] ?? defaultSize;
}

/**
 * Gives every coloured or resized piece of text a style name such as "gw-FF0000-24", which Mammoth
 * turns into a class. Sizes are kept in proportion: the most used one becomes our normal text.
 */
async function nameTextStyles(zip) {
  const [xml, styles] = await Promise.all([
    zip.file('word/document.xml').async('string'),
    zip.file('word/styles.xml')?.async('string') ?? '',
  ]);
  const defaults = /<w:rPrDefault>[\s\S]*?<\/w:rPrDefault>/.exec(styles)?.[0] ?? '';
  const defaultSize = Number(valueOf(defaults, 'sz')) || DEFAULT_WORD_SIZE;

  const [start, ...runs] = xml.split(/(?=<w:r[ >])/);
  const bodySize = commonSize(runs, defaultSize);
  const names = new Set();
  const named = runs.map((run) => {
    const properties = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)?.[1];
    if (!properties || properties.includes('<w:rStyle ')) return run;
    const wordColor = valueOf(properties, 'color')?.toUpperCase();
    const isColored = /^[0-9A-F]{6}$/.test(wordColor) && !PLAIN_COLORS.includes(wordColor);
    const size = Number(valueOf(properties, 'sz')) || bodySize;
    const pixels = Math.min(72, Math.max(10, Math.round((size / bodySize) * BODY_SIZE)));
    if (!isColored && pixels === BODY_SIZE) return run;
    const name = `gw-${isColored ? wordColor : 'x'}-${pixels === BODY_SIZE ? 'x' : pixels}`;
    names.add(name);
    return run.replace('<w:rPr>', `<w:rPr><w:rStyle w:val="${name}"/>`);
  });
  zip.file('word/document.xml', [start, ...named].join(''));
  return [...names];
}

// --- Conversion ---

const HIGHLIGHTS = {
  yellow: 'FFFF00', green: '00FF00', cyan: '00FFFF', magenta: 'FF00FF', blue: '0000FF',
  red: 'FF0000', darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080',
  darkRed: '800000', darkYellow: '808000', darkGray: '808080', lightGray: 'C0C0C0', black: '000000',
};
const ALIGNMENTS = { center: 'center', right: 'right', end: 'right', both: 'justify' };
const BLOCK_TAGS = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh",
  "p[style-name='Intense Quote'] => blockquote > p:fresh",
  'u => u',
  ...Object.entries(HIGHLIGHTS).map(
    ([name, hex]) => `highlight[color='${name}'] => span.gw-highlight-${hex}`,
  ),
  ...['center', 'right', 'justify'].flatMap((align) =>
    BLOCK_TAGS.map((tag) => `p[style-name='gw-${align}-${tag}'] => ${tag}.gw-align-${align}:fresh`),
  ),
];

/** The CSS for the class names made above. */
function styleOf(name) {
  const [, kind, value] = name.split('-');
  if (kind === 'align') return `text-align:${value}`;
  if (kind === 'highlight') return `background-color:#${value.toLowerCase()}`;
  return [
    kind !== 'x' && `color:#${kind.toLowerCase()}`,
    value !== 'x' && `font-size:${value}px`,
  ]
    .filter(Boolean)
    .join(';');
}

/** Mammoth ignores alignment, so aligned paragraphs get a style name of their own. */
const nameAlignment = mammoth.transforms.paragraph((paragraph) => {
  const align = ALIGNMENTS[paragraph.alignment];
  const style = paragraph.styleName ?? '';
  if (!align || paragraph.numbering || /quote/i.test(style)) return paragraph;
  const level = /^heading ([1-6])$/i.exec(style)?.[1] ?? (style === 'Title' ? 1 : null);
  return { ...paragraph, styleId: null, styleName: `gw-${align}-${level ? `h${level}` : 'p'}` };
});

/** Pictures are blocks of their own in the editor, so they take over the alignment of their line. */
const freePictures = (html) =>
  html.replace(/<p( style="[^"]*")?>((?:<img [^>]*>)+)<\/p>/g, (line, style = '', pictures) =>
    pictures.replaceAll('<img ', `<img${style} `),
  );

/**
 * Turns a Word document into HTML for the editor. Its pictures are saved with the website images.
 * Resolves to { html, skippedImages }. Nothing is stored in the database yet.
 */
export async function convertWordFile(file) {
  const zip = await openWordFile(file);
  let images = 0;
  let skippedImages = 0;
  const convertImage = mammoth.images.imgElement(async (image) => {
    try {
      const picture = await image.readAsBuffer();
      if (images === MAX_IMAGES || picture.length > MAX_IMAGE_MB * MEGABYTE) throw tooLarge();
      images += 1;
      return { src: `${MEDIA_PATH}${await saveImage(picture)}` };
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      skippedImages += 1;
      return { src: '' }; // Removed by the sanitizer.
    }
  });

  const styles = await nameTextStyles(zip);
  const { value } = await mammoth.convertToHtml(
    { buffer: await zip.generateAsync({ type: 'nodebuffer' }) },
    {
      styleMap: [...styles.map((name) => `r.${name} => span.${name}`), ...STYLE_MAP],
      transformDocument: nameAlignment,
      convertImage,
    },
  );
  return { html: freePictures(sanitizeImport(value, styleOf)), skippedImages };
}
