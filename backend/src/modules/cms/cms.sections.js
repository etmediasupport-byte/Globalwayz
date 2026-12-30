import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';
import { cleanDocument, safeHref } from './cms.document.js';
import { IMAGE_NAME } from './cms.sanitize.js';

/*
 * A page is { type: 'page', sections: [...] }, in the order customers see them. Each type is described
 * here for the server and in frontend/src/constants/sectionTypes.js for the page builder. The
 * website draws them in frontend/src/components/sections. A new type must be added to all three.
 *
 * Every value has a default, so pages saved before a setting existed stay valid.
 */

const text = (max) => z.string().trim().max(max, `Use at most ${max} characters`).default('');
const flag = (initial) => z.boolean().default(initial);
// Values that people cannot type. Anything unknown is left out instead of blocking the save.
const oneOf = (values) => z.enum(values).catch(values[0]);
const imageName = z.string().regex(IMAGE_NAME).catch('');
const icon = z.string().regex(/^[a-z-]{1,40}$/).catch('');
const color = z.string().regex(/^#[0-9a-f]{6}$/i).catch('');
const id = z.string().regex(/^[\w-]{1,60}$/);

const item = (fields) =>
  z
    .array(z.object({ id, title: text(300), text: text(5000), ...fields }))
    .default([]);

const COMMON = {
  id,
  isVisible: flag(true),
  title: text(200),
  subtitle: text(300),
  description: text(5000),
  icon,
  images: z.array(z.object({ src: imageName, alt: text(300) })).default([]),
  buttons: z
    .array(
      z.object({
        id,
        label: text(80),
        href: text(2000),
        style: oneOf(['primary', 'outline']),
        isNewTab: flag(false),
      }),
    )
    .default([]),
  background: z
    .object({
      style: oneOf(['none', 'light', 'dark', 'brand', 'color', 'image']),
      color,
      image: imageName,
    })
    .default({ style: 'none', color: '', image: '' }),
};

/** showsRecords: also shows what is managed elsewhere in the dashboard for the service and place. */
const showsRecords = flag(true);
const richText = z
  .object({ document: z.looseObject({}).nullable().default(null), html: z.string().default('') })
  .nullable()
  .default(null);

const TYPES = {
  hero: { showsCalculator: flag(true) },
  overview: { text: richText, showsRecords },
  documents: { showsRecords, items: item({ icon, isRequired: flag(true) }) },
  eligibility: { showsRecords, items: item({ icon }) },
  'how-it-works': { items: item({ icon }) },
  steps: { showsRecords, items: item({ icon, duration: text(100), image: imageName }) },
  timeline: { showsRecords, items: item({ duration: text(100) }) },
  pricing: { showsRecords, items: item({ price: text(100) }) },
  benefits: { items: item({ icon }) },
  'rich-text': { text: richText },
  'image-text': { text: richText, imageSide: oneOf(['left', 'right']) },
  faqs: { showsRecords, items: item({}) },
  // Only approved reviews from Reviews Management, so that nobody can type one in here.
  reviews: { showsRecords },
  related: { showsRecords, serviceIds: z.array(z.guid()).default([]) },
  cta: { showsApply: flag(true), showsContact: flag(true) },
  contact: { showsForm: flag(true) },
};
export const SECTION_TYPES = Object.keys(TYPES);

const pageSchema = z.object({
  type: z.literal('page'),
  sections: z
    .array(
      z.discriminatedUnion(
        'type',
        Object.entries(TYPES).map(([type, fields]) =>
          z.object({ type: z.literal(type), ...COMMON, ...fields }),
        ),
      ),
    )
    .refine(
      (sections) => new Set(sections.map((section) => section.id)).size === sections.length,
      'Two sections have the same id',
    ),
});

/** The order of a page until an admin publishes the standard page. It holds no texts. */
export const STANDARD_PAGE = pageSchema.parse({
  type: 'page',
  sections: [
    'hero',
    'overview',
    'documents',
    'eligibility',
    'how-it-works',
    'steps',
    'timeline',
    'pricing',
    'benefits',
    'faqs',
    'reviews',
    'related',
    'cta',
    'contact',
  ].map((type) => ({ id: type, type })),
});

/** Say the same on most pages. Left empty, they show the entries of the published standard page. */
const SHARED = ['how-it-works', 'benefits'];
const isShared = ({ type }) => SHARED.includes(type);

/** Fills the empty shared sections of a page from the standard page, if one is published. */
export function withSharedItems(page, template) {
  const sources = template?.sections.filter(isShared) ?? [];
  return {
    ...page,
    sections: page.sections.map((section) => {
      if (!isShared(section) || section.items.length > 0) return section;
      const source = sources.find(({ type, items }) => type === section.type && items.length > 0);
      return source ? { ...section, items: source.items } : section;
    }),
  };
}

/** Where a new page starts: like the standard page, still following its shared entries. */
export const startingPage = (template) => ({
  ...template,
  sections: template.sections.map((section) =>
    isShared(section) ? { ...section, items: [] } : section,
  ),
});

const nameOf = (section, index) =>
  `Section ${index + 1}${section?.title ? ` (${String(section.title).slice(0, 60)})` : ''}`;

/** Fills in settings that were added after a page was saved. */
export const completePage = (page) => pageSchema.parse(page);

function cleanText(section, index) {
  if (!section.text?.document) return null;
  try {
    const { document, html, isEmpty } = cleanDocument(section.text.document);
    return isEmpty ? null : { document, html };
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    throw new AppError(error.statusCode, error.code, `${nameOf(section, index)}: ${error.message}`);
  }
}

/** Checks a page made by the page builder. The HTML of its texts is always made here. */
export function cleanPage(input) {
  const result = pageSchema.safeParse(input);
  if (!result.success) {
    const [{ path, message }] = result.error.issues;
    const index = path[0] === 'sections' && Number.isInteger(path[1]) ? path[1] : null;
    const where = index === null ? '' : `${nameOf(input.sections[index], index)}: `;
    throw new AppError(422, 'INVALID_PAGE', where + message);
  }
  return {
    type: 'page',
    sections: result.data.sections.map((section, index) =>
      'text' in section ? { ...section, text: cleanText(section, index) } : section,
    ),
  };
}

/** The address of a button, or null. It may also point to a section of the same page. */
const buttonHref = (href) => (/^#[a-z0-9-]{1,60}$/.test(href) ? href : safeHref(href));

/** Drafts may be unfinished. Pages that customers see may not. */
export function assertPublishable({ sections }) {
  if (!sections.some(({ isVisible }) => isVisible)) {
    throw new AppError(422, 'EMPTY_PAGE', 'Show at least one section before publishing');
  }
  sections.forEach((section, index) => {
    if (!section.isVisible) return;
    for (const { label, href } of section.buttons) {
      if (!label && !href) continue;
      const problem = !label
        ? 'a button has no text'
        : !buttonHref(href) && `the button "${label}" needs a complete link`;
      if (problem) {
        throw new AppError(422, 'INVALID_BUTTON', `${nameOf(section, index)}: ${problem}`);
      }
    }
  });
}

const publicItems = (items) =>
  items.filter((entry) => entry.title || entry.text || entry.image || entry.price);

/** The sections customers may see, without anything only the editor needs. */
export function toPublicSections(page) {
  return completePage(page)
    .sections.filter(({ isVisible }) => isVisible)
    .map((section) => ({
      ...section,
      images: section.images.filter(({ src }) => src),
      buttons: section.buttons
        .map((button) => ({ ...button, href: buttonHref(button.href) }))
        .filter(({ label, href }) => label && href),
      ...('text' in section && { text: section.text?.html || null }),
      ...('items' in section && { items: publicItems(section.items) }),
    }));
}
