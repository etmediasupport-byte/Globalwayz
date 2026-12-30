import { mkdtempSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { paragraph, picture, PNG, text, wordFile } from '../helpers/wordFile.js';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/modules/legalization/legalization.repository.js');
// No form templates, so the questions of the service are used.
vi.mock('../../src/modules/legalization/forms.repository.js', () => ({
  findAssignedForms: async () => [],
}));
vi.mock('../../src/modules/cms/cms.repository.js');

// Imported pictures are really saved, so they go to a temporary folder.
const storage = mkdtempSync(path.join(tmpdir(), 'globalwayz-cms-'));
process.env.STORAGE_ROOT = storage;
afterAll(() => rm(storage, { recursive: true, force: true }));

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const { cleanDocument, safeHref } = await import('../../src/modules/cms/cms.document.js');
const { cleanPage, SECTION_TYPES, STANDARD_PAGE, toPublicSections } = await import(
  '../../src/modules/cms/cms.sections.js'
);
const { getPublishedSections } = await import('../../src/modules/cms/cms.published.js');
const { copiesOfPage } = await import('../../src/modules/cms/cms.copies.js');
const catalogue = await import('../../src/modules/legalization/legalization.repository.js');
const repository = await import('../../src/modules/cms/cms.repository.js');

const CMS = '/api/v1/cms';
const ID = '0b0e7f0e-3c50-4c7e-9d5e-2f6f4f1f0a11';
const IMAGE = `${ID}.png`;
const TARGET = { kind: 'SERVICE', serviceId: ID };
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: 'u', role });

const p = (...content) => ({ type: 'paragraph', content });
const t = (value, ...marks) => ({ type: 'text', text: value, ...(marks.length > 0 && { marks }) });
const doc = (...content) => ({ type: 'doc', content });
/** Sections get an id, and the texts of their fields are given as documents. */
const page = (...sections) => ({
  type: 'page',
  sections: sections.map((section, index) => ({ id: `s${index}`, ...section })),
});
const textSection = (value) => ({ type: 'rich-text', text: { document: doc(p(t(value))) } });
const html = (...content) => cleanDocument(doc(...content)).html;

beforeEach(() => {
  vi.resetAllMocks();
  as('SUPER_ADMIN');
  repository.findTargetNames.mockResolvedValue({ service: { id: ID, name: 'Degree', slug: 'degree' } });
  repository.findPage.mockResolvedValue(null);
  repository.findPublished.mockResolvedValue([]);
  repository.findLatestRevision.mockResolvedValue(null);
  repository.savePage.mockImplementation(async ({ version, data }) => ({
    id: ID,
    publishedVersion: null,
    publishedAt: null,
    updatedAt: new Date(),
    ...data,
    version: version + 1,
  }));
  repository.listPages.mockResolvedValue({ items: [], total: 0 });
});

describe('access', () => {
  it.each([
    [null, 401, 401],
    ['CUSTOMER', 403, 403],
    ['TRAVEL_PARTNER', 403, 403],
    ['STAFF', 200, 403],
    ['SUPER_ADMIN', 200, 200],
  ])('%s: read %i, write %i', async (role, read, write) => {
    as(role);
    expect((await request(app).get(`${CMS}/pages`)).status).toBe(read);
    const body = { target: TARGET, version: 0, document: page(textSection('Hi')) };
    expect((await request(app).put(`${CMS}/page`).send(body)).status).toBe(write);
    if (write === 200) return;
    for (const url of ['/import', '/images', '/page/unpublish']) {
      expect((await request(app).post(CMS + url).send({})).status).toBe(write);
    }
  });
});

describe('documents', () => {
  it('keeps everything the editor supports', () => {
    const cell = (type, value) => ({
      type,
      attrs: { colspan: 1, rowspan: 1, colwidth: [120] },
      content: [p(t(value))],
    });
    const result = html(
      ...[1, 2, 3, 4, 5, 6].map((level) => ({ type: 'heading', attrs: { level }, content: [t('H')] })),
      { ...p(t('a', { type: 'bold' }, { type: 'italic' })), attrs: { textAlign: 'center' } },
      p(
        t('b', { type: 'underline' }),
        t('c', { type: 'strike' }),
        t('d', {
          type: 'textStyle',
          attrs: { color: 'rgb(255, 0, 0)', backgroundColor: '#FF0', fontSize: '12pt' },
        }),
        { type: 'hardBreak' },
        t('big', { type: 'textStyle', attrs: { fontSize: '48px' } }),
      ),
      { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('one'))] }] },
      { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [p(t('two'))] }] },
      { type: 'blockquote', content: [p(t('quote'))] },
      { type: 'horizontalRule' },
      { type: 'image', attrs: { src: IMAGE, alt: 'A "seal"', width: 300, textAlign: 'right' } },
      {
        type: 'table',
        content: [
          { type: 'tableRow', content: [cell('tableHeader', 'Fee')] },
          { type: 'tableRow', content: [cell('tableCell', '500')] },
        ],
      },
    );
    for (const part of [
      '<h1>H</h1><h2>H</h2><h3>H</h3><h4>H</h4><h5>H</h5><h6>H</h6>',
      '<p style="text-align:center"><strong><em>a</em></strong></p>',
      '<u>b</u><s>c</s>',
      '<span style="color:#ff0000;background-color:#ffff00;font-size:16px">d</span><br />',
      'font-size:min(48px, 10cqi)',
      '<ul><li><p>one</p></li></ul>',
      '<ol start="3"><li><p>two</p></li></ol>',
      '<blockquote><p>quote</p></blockquote><hr />',
      `<figure style="text-align:right"><img src="/api/v1/media/${IMAGE}" alt="A &quot;seal&quot;" width="300" loading="lazy" /></figure>`,
      '<div class="table-scroll"><table><colgroup><col style="width:120px" /></colgroup><thead><tr><th scope="col"><p>Fee</p></th></tr></thead><tbody><tr><td><p>500</p></td></tr></tbody></table></div>',
    ]) {
      expect(result).toContain(part);
    }
  });

  it('makes neighbouring pieces of a link one link', () => {
    const link = { type: 'link', attrs: { href: 'https://example.com/?a=1&b=2', target: '_blank' } };
    expect(html(p(t('go ', link), t('now', link, { type: 'bold' })))).toBe(
      '<p><a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">go <strong>now</strong></a></p>',
    );
  });

  it('understands sizes copied from a published page', () => {
    const size = (fontSize) => html(p(t('x', { type: 'textStyle', attrs: { fontSize } })));
    expect(size('min(48px, 10cqi)')).toBe(size('48px'));
  });

  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>',
    'vbscript:x',
    '//evil.example',
    '/\\evil.example',
    '#anchor',
    'https://',
  ])('drops the link %j but keeps its text', (href) => {
    const page = cleanDocument(doc(p(t('text', { type: 'link', attrs: { href } }))));
    expect(page.html).toBe('<p>text</p>');
    expect(JSON.stringify(page.document)).not.toContain('link');
  });

  it.each(['https://a.example/x', 'mailto:a@example.com', 'tel:+911234', '/legalization/degree'])(
    'allows the link %s',
    (href) => expect(safeHref(href)).toBe(href),
  );

  it('neutralises code in text and attributes, in the HTML and in the saved document', () => {
    const evil = '"><img src=x onerror=alert(1)>';
    const { document, html: result } = cleanDocument(
      doc(
        { type: 'heading', attrs: { level: evil, textAlign: evil, onclick: evil }, content: [t(evil)] },
        p(t('x', { type: 'textStyle', attrs: { color: `red;${evil}`, fontSize: 'url(x)' } })),
        { type: 'image', attrs: { src: 'https://evil.example/x.png' } },
        { type: 'image', attrs: { src: `../${IMAGE}` } },
        { type: 'image', attrs: { src: IMAGE, alt: evil, onerror: evil } },
      ),
    );
    // Inside quotes it is harmless text, so only what is left outside them counts.
    expect(result.replace(/"[^"]*"/g, '')).not.toMatch(/onerror=(?!alert\(1\)&gt;)|<img src=x/);
    expect(result).not.toMatch(/evil\.example|url\(/);
    expect(result.match(/<img/g)).toHaveLength(1);
    expect(document.content[0].attrs).toEqual({ level: 2, textAlign: null });
    expect(document.content[1].content[0].marks).toBeUndefined();
    expect(Object.keys(document.content[2].attrs)).toEqual(['src', 'alt', 'width', 'textAlign']);
  });

  it.each([
    [{ type: 'script', content: [t('alert(1)')] }],
    [{ type: 'constructor' }],
    [t('text outside a paragraph')],
    [p({ type: 'table' })],
    [{ type: 'table', content: [] }],
    [p(t('x', { type: 'iframe' }))],
    [{ type: 'paragraph', content: 'x' }],
    [Array.from({ length: 80 }).reduce((node) => ({ type: 'blockquote', content: [node] }), p())],
  ])('refuses what the editor cannot make: %j', (node) => {
    expect(() => cleanDocument(doc(node))).toThrow('does not support');
  });
});

describe('sections', () => {
  it('fills in the settings of every type, and keeps the order', () => {
    const { sections } = cleanPage(page(...SECTION_TYPES.map((type) => ({ type }))));
    expect(sections.map(({ type }) => type)).toEqual(SECTION_TYPES);
    expect(SECTION_TYPES).toHaveLength(16);
    for (const section of sections) {
      expect(section).toMatchObject({ isVisible: true, title: '', buttons: [], background: { style: 'none' } });
    }
    expect(cleanPage(STANDARD_PAGE)).toEqual(STANDARD_PAGE);
  });

  it('makes the HTML itself, and leaves out what people cannot choose', () => {
    const { sections } = cleanPage(
      page({
        type: 'image-text',
        text: { document: doc(p(t('<b>'))), html: '<script>alert(1)</script>' },
        icon: '"><script>',
        images: [{ src: 'https://evil.example/x.png', alt: 'A' }, { src: IMAGE, alt: 'Seal' }],
        background: { style: 'url(x)', color: 'red;}', image: '../x' },
        onclick: 'x',
      }),
    );
    expect(sections[0].text.html).toBe('<p>&lt;b&gt;</p>');
    expect(sections[0]).toMatchObject({ icon: '', background: { style: 'none', color: '', image: '' } });
    expect(sections[0].images).toEqual([{ src: '', alt: 'A' }, { src: IMAGE, alt: 'Seal' }]);
    expect(JSON.stringify(sections)).not.toMatch(/evil|onclick|<script/);
  });

  it('says which section is wrong', () => {
    const fail = (...sections) => {
      try {
        return cleanPage(page(...sections));
      } catch (error) {
        return error.message;
      }
    };
    expect(fail({ type: 'hero' }, { type: 'faqs', title: 'x'.repeat(201) })).toMatch(
      /^Section 2 \(x+\): Use at most 200/,
    );
    expect(fail({ type: 'rich-text', title: 'Fees', text: { document: doc({ type: 'script' }) } })).toMatch(
      /^Section 1 \(Fees\): .*does not support/,
    );
    expect(fail({ type: 'unknown' })).toMatch(/^Section 1: /);
    expect(fail({ type: 'hero', id: 'a' }, { type: 'hero', id: 'a' })).toMatch(/same id/);
  });

  it('gives customers only visible sections, finished items and safe links', () => {
    const button = (href, label = 'Go') => ({ id: 'b', href, label });
    const sections = toPublicSections(
      cleanPage(
        page(
          { type: 'hero', isVisible: false, title: 'Secret' },
          {
            type: 'faqs',
            items: [{ id: 'a', title: 'Q', text: 'A' }, { id: 'b' }],
            buttons: [button('javascript:alert(1)'), button('#contact'), button('/legalization'), button('/x', '')],
          },
          textSection('Hello'),
          { type: 'rich-text', text: { document: doc(p(t('  '))) } },
        ),
      ),
    );
    expect(sections.map(({ type }) => type)).toEqual(['faqs', 'rich-text', 'rich-text']);
    expect(sections[0].items).toHaveLength(1);
    expect(sections[0].buttons.map(({ href }) => href)).toEqual(['#contact', '/legalization']);
    expect(sections.slice(1).map(({ text: value }) => value)).toEqual(['<p>Hello</p>', null]);
    expect(JSON.stringify(sections)).not.toMatch(/Secret|"document"/);
  });
});

describe('preview', () => {
  const service = { id: ID, name: 'Degree', slug: 'degree', summary: 'S', children: [] };
  const DRAFT = { id: 'page', draftDocument: page({ type: 'hero', title: 'Draft title' }) };
  const preview = (query) => request(app).get(`${CMS}/page/preview`).query({ ...TARGET, ...query });

  beforeEach(() => {
    catalogue.findServiceById.mockResolvedValue(service);
    catalogue.findOffer.mockResolvedValue({ hasMappings: false, mappings: [] });
    for (const name of ['findServiceSeo', 'findActiveFields', 'findMatchingPrices', 'findActiveProcessingOptions', 'findMatchingProcessingTimes']) {
      catalogue[name].mockResolvedValue([]);
    }
    catalogue.findServiceContent.mockResolvedValue({
      heroes: [], sections: [],
    });
    catalogue.findVisibleOffers.mockResolvedValue([]);
    catalogue.findRecords.mockResolvedValue({ faqs: [], steps: [], documents: [] });
    catalogue.findReviews.mockResolvedValue([]);
    catalogue.findActiveChoices.mockResolvedValue({
      countries: [], states: [], cities: [], visaCategories: [], translationOptions: [],
    });
    repository.findPage.mockResolvedValue(DRAFT);
  });

  it('shows a standard page with an example', async () => {
    repository.findExamples.mockResolvedValue({ serviceId: ID });
    const query = { kind: 'SERVICE_TEMPLATE', serviceId: undefined };
    const { body } = await preview(query);
    expect(body.service).toMatchObject({ name: 'Degree', pageSections: [{ title: 'Draft title' }] });
    expect((await preview({ ...query, kind: 'PLACE_TEMPLATE' })).body.code).toBe('NO_EXAMPLE');
  });

  it('shows the draft of a service that is not published, or an earlier version', async () => {
    const { body } = await preview();
    expect(body.service).toMatchObject({ name: 'Degree', pageSections: [{ title: 'Draft title' }] });
    repository.findRevision.mockResolvedValue({ document: page({ type: 'hero', title: 'Old title' }) });
    const old = await preview({ revisionId: ID });
    expect(old.body.service.pageSections[0].title).toBe('Old title');
    repository.findRevision.mockResolvedValue(null);
    expect((await preview({ revisionId: ID })).status).toBe(404);
  });

  it('works for an issuing place without a destination', async () => {
    catalogue.findState.mockResolvedValue({ id: ID, countryId: 'in' });
    const names = { originCountry: { name: 'India', slug: 'india' }, state: { name: 'Kerala', slug: 'kerala' } };
    repository.findTargetNames.mockResolvedValue({ service, ...names });
    catalogue.findPlacesById.mockResolvedValue({ country: null, city: null, ...names });
    const { status, body } = await preview({ stateId: ID });
    expect(status).toBe(200);
    expect(body.service.place).toMatchObject({ destination: null, originName: 'Kerala, India' });
  });

  it('is for the dashboard only', async () => {
    as(null);
    expect((await preview()).status).toBe(401);
    as('CUSTOMER');
    expect((await preview()).status).toBe(403);
  });
});

describe('saving', () => {
  const save = (extra) =>
    request(app)
      .put(`${CMS}/page`)
      .send({ target: TARGET, version: 0, document: page(textSection('Hello')), ...extra });
  const SAVED = {
    id: ID,
    version: 4,
    draftDocument: cleanPage(page(textSection('Old'))),
    publishedVersion: null,
    publishedAt: null,
    updatedAt: new Date(),
  };
  const lastSave = () => repository.savePage.mock.lastCall[0];

  it('autosaves without publishing or adding to the history', async () => {
    const { body } = await save();
    expect(body.page).toMatchObject({ version: 1, isPublished: false });
    expect(lastSave().revisions).toEqual([]);
    expect(lastSave().data).not.toHaveProperty('publishedDocument');
    expect(lastSave().data.draftDocument.sections[0].text.html).toBe('<p>Hello</p>');
  });

  it('publishes the sanitized page and adds it to the history', async () => {
    const { body } = await save({ event: 'PUBLISHED' });
    expect(body.page).toMatchObject({ isPublished: true, hasUnpublishedChanges: false });
    expect(lastSave().data).toMatchObject({ publishedVersion: 1 });
    expect(lastSave().data.publishedDocument).toEqual(lastSave().data.draftDocument);
    expect(lastSave().revisions).toMatchObject([{ event: 'PUBLISHED', version: 1, userId: 'u' }]);
  });

  it('does not publish a page without visible sections, or with unfinished buttons', async () => {
    const publish = async (...sections) =>
      (await save({ event: 'PUBLISHED', document: page(...sections) })).body;
    const hero = (extra) => ({ type: 'hero', ...extra });
    const button = (extra) => ({ buttons: [{ id: 'b', label: 'Apply', href: '#contact', ...extra }] });
    expect((await publish()).code).toBe('EMPTY_PAGE');
    expect((await publish(hero({ isVisible: false }))).code).toBe('EMPTY_PAGE');
    expect(await publish(hero(), hero({ title: 'Main', ...button({ href: 'javascript:x' }) }))).toMatchObject({
      code: 'INVALID_BUTTON',
      message: 'Section 2 (Main): the button "Apply" needs a complete link',
    });
    expect((await publish(hero(button({ label: '' })))).code).toBe('INVALID_BUTTON');
    expect((await publish(hero(button()))).success).toBe(true);
    expect((await publish(hero(), hero({ isVisible: false, ...button({ href: 'x' }) }))).success).toBe(true);
    // Drafts may be unfinished.
    expect((await save({ document: page(hero(button({ href: 'htt' }))) })).status).toBe(200);
  });

  it('does not save the same draft twice', async () => {
    // MySQL returns the keys of JSON in its own order.
    const reversed = (value) =>
      Array.isArray(value)
        ? value.map(reversed)
        : value && typeof value === 'object'
          ? Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reversed(item)]))
          : value;
    repository.findPage.mockResolvedValue({
      ...SAVED,
      draftDocument: reversed(cleanPage(page(textSection('Hello')))),
    });
    expect((await save({ version: 4 })).body.page.version).toBe(4);
    expect(repository.savePage).not.toHaveBeenCalled();
  });

  it('refuses to overwrite a newer version', async () => {
    repository.findPage.mockResolvedValue(SAVED);
    expect((await save({ version: 3 })).body.code).toBe('CONFLICT');
    expect((await save({ version: 0 })).body.code).toBe('CONFLICT');
    expect(repository.savePage).not.toHaveBeenCalled();
    // Someone else saved between reading and writing.
    repository.savePage.mockResolvedValue(null);
    expect((await save({ version: 4 })).status).toBe(409);
    repository.findPage.mockResolvedValue(null);
    repository.savePage.mockRejectedValue(Object.assign(new Error('db'), { code: 'P2002' }));
    expect((await save()).body.code).toBe('CONFLICT');
  });

  it('keeps the draft that a restore, import or copy replaces', async () => {
    repository.findPage.mockResolvedValue(SAVED);
    repository.findLatestRevision.mockResolvedValue({ document: page(), createdAt: new Date() });
    await save({ version: 4 });
    expect(lastSave().revisions).toEqual([]);
    await save({ version: 4, event: 'IMPORTED', isDraftKept: true });
    expect(lastSave().revisions).toMatchObject([
      { event: 'AUTOSAVED', version: 4, document: SAVED.draftDocument },
      { event: 'IMPORTED', version: 5 },
    ]);
  });

  it('adds to the history every 10 minutes of writing', async () => {
    repository.findPage.mockResolvedValue(SAVED);
    const createdAt = new Date(Date.now() - 11 * 60 * 1000);
    repository.findLatestRevision.mockResolvedValue({ document: page(), createdAt });
    await save({ version: 4 });
    expect(lastSave().revisions).toMatchObject([
      { event: 'AUTOSAVED', document: SAVED.draftDocument },
    ]);
  });

  it('accepts long pages, but only from staff, and rejects wrong targets', async () => {
    const long = page(...Array.from({ length: 200 }, () => textSection('x'.repeat(8000))));
    expect((await save({ document: long })).status).toBe(200);
    expect((await save({ target: { kind: 'SERVICE' } })).status).toBe(422);
    expect((await save({ target: { kind: 'COUNTRY', serviceId: ID } })).status).toBe(422);
    as(null);
    expect((await save({ document: long })).status).toBe(401);
  });
});

describe('inheritance', () => {
  const row = (id, places) => ({ id, serviceId: 's', ...places });

  it('shows the page of the closest place', async () => {
    const pages = [
      row('service', {}),
      row('kerala', { originCountryId: 'in', stateId: 'kl' }),
      row('kochi', { originCountryId: 'in', stateId: 'kl', cityId: 'k' }),
      row('uae', { countryId: 'uae' }),
      row('uae-india', { countryId: 'uae', originCountryId: 'in' }),
    ];
    repository.findPublishedDocument.mockImplementation(async (id) => page({ type: 'hero', title: id }));
    const shown = async () => (await getPublishedSections(TARGET)).map(({ title }) => title);
    for (const closest of ['uae-india', 'uae', 'kochi', 'kerala', 'service']) {
      repository.findPublished.mockResolvedValue(pages);
      expect(await shown()).toEqual([closest]);
      pages.splice(
        pages.findIndex(({ id }) => id === closest),
        1,
      );
    }
    expect(await getPublishedSections(TARGET)).toEqual(toPublicSections(STANDARD_PAGE));
  });

  it('follows the published standard page, and its shared entries where a page has none', async () => {
    const entry = (title) => [{ id: 'i', title }];
    repository.findPublished.mockResolvedValue([]);
    repository.findPublishedTemplate.mockResolvedValue(
      page(
        { type: 'hero' },
        { type: 'benefits', items: entry('Standard') },
        { type: 'how-it-works', items: entry('Stage') },
        { type: 'faqs', items: entry('Only there') },
      ),
    );
    const shown = async (target = TARGET) =>
      (await getPublishedSections(target)).map(({ type, items }) => [type, items?.[0]?.title]);
    expect(await shown()).toEqual([
      ['hero', undefined],
      ['benefits', 'Standard'],
      ['how-it-works', 'Stage'],
      ['faqs', 'Only there'],
    ]);
    expect(repository.findPublishedTemplate).toHaveBeenLastCalledWith('SERVICE_TEMPLATE');
    await shown({ kind: 'STATE', stateId: 's' });
    expect(repository.findPublishedTemplate).toHaveBeenLastCalledWith('PLACE_TEMPLATE');

    repository.findPublished.mockResolvedValue([row('own', {})]);
    repository.findPublishedDocument.mockResolvedValue(
      page({ type: 'benefits' }, { type: 'how-it-works', items: entry('Own') }, { type: 'faqs' }),
    );
    expect(await shown()).toEqual([
      ['benefits', 'Standard'],
      ['how-it-works', 'Own'],
      ['faqs', undefined],
    ]);
  });

  it('copies the page of a combination only to one without a page', async () => {
    const source = { draftDocument: page(), version: 2, publishedDocument: page(), publishedVersion: 2 };
    repository.findPage.mockImplementation(async ({ targetKey }) =>
      targetKey.endsWith(':uae:kl') ? source : null,
    );
    const from = { serviceId: 's', countryId: 'uae', originCountryId: 'in', stateId: 'kl' };
    const [copy] = await copiesOfPage(from, { ...from, countryId: 'qa' });
    expect(copy).toMatchObject({ targetKey: 'SERVICE:s:qa:kl', countryId: 'qa', publishedDocument: page() });
    expect(await copiesOfPage({ ...from, countryId: 'qa' }, from)).toEqual([]);
    expect(await copiesOfPage(from, from)).toEqual([]);
  });

  it('completes the country of a state, and says what is shown until a page is written', async () => {
    catalogue.findState.mockResolvedValue({ id: ID, countryId: 'in' });
    repository.findTargetNames.mockResolvedValue({
      service: { name: 'Degree', slug: 'degree' },
      originCountry: { name: 'India', slug: 'india' },
      state: { name: 'Kerala', slug: 'kerala' },
    });
    repository.findPublished.mockResolvedValue([
      { ...row('parent', {}), kind: 'SERVICE', service: { name: 'Degree' }, publishedVersion: 1, version: 2 },
    ]);
    const { body } = await request(app).get(`${CMS}/page`).query({ ...TARGET, stateId: ID });
    expect(body).toMatchObject({
      title: 'Degree, issued in Kerala, India',
      path: null,
      page: null,
      inherited: { id: 'parent', title: 'Degree', hasUnpublishedChanges: true },
    });
  });
});

describe('Word import', () => {
  const send = (content, name = 'page.docx') =>
    request(app).post(`${CMS}/import`).attach('document', content, name);
  const numbered = (list, level = 0) =>
    `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${list}"/></w:numPr>`;
  const link = (id, content) => `<w:hyperlink r:id="${id}">${content}</w:hyperlink>`;

  it('keeps headings, text styles, lists, links, tables and pictures', async () => {
    const cell = (value) => `<w:tc>${paragraph(text(value))}</w:tc>`;
    const file = await wordFile(
      [
        paragraph(text('Main title'), '<w:pStyle w:val="Heading1"/><w:jc w:val="center"/>'),
        paragraph(text('Smaller'), '<w:pStyle w:val="Heading3"/>'),
        paragraph(
          text('This ordinary sentence decides the normal size. ', '<w:sz w:val="22"/>') +
            text('bold', '<w:b/>') +
            text('italic', '<w:i/>') +
            text('under', '<w:u w:val="single"/>') +
            text('strike', '<w:strike/>') +
            text('red', '<w:color w:val="FF0000"/>') +
            text('large', '<w:sz w:val="44"/>') +
            text('marked', '<w:highlight w:val="yellow"/>'),
        ),
        paragraph(text('right'), '<w:jc w:val="right"/>'),
        paragraph(text('bullet'), numbered(1)),
        paragraph(text('nested'), numbered(1, 1)),
        paragraph(text('number'), numbered(2)),
        paragraph(link('rId3', text('form')) + link('rId4', text('bad link'))),
        `<w:tbl><w:tr>${cell('A')}${cell('B')}</w:tr></w:tbl>`,
        paragraph(picture('rId5', 'Our seal') + picture('rId6', 'Not a picture'), '<w:jc w:val="center"/>'),
      ].join(''),
      { images: { rId5: PNG, rId6: Buffer.from('<svg onload="alert(1)"/>') } },
    );
    const { status, body } = await send(file);
    expect(status).toBe(200);
    for (const part of [
      '<h1 style="text-align:center">Main title</h1>',
      '<h3>Smaller</h3>',
      '<p>This ordinary sentence',
      '<strong>bold</strong><em>italic</em><u>under</u><s>strike</s>',
      '<span style="color:#ff0000">red</span>',
      '<span style="font-size:34px">large</span>',
      '<span style="background-color:#ffff00">marked</span>',
      '<p style="text-align:right">right</p>',
      '<ul><li>bullet<ul><li>nested</li></ul></li></ul><ol><li>number</li></ol>',
      '<a href="https://example.com/form">form</a>',
      '<td><p>A</p></td><td><p>B</p></td>',
    ]) {
      expect(body.html).toContain(part);
    }
    expect(body.html).toContain('bad link');
    expect(body.html).not.toMatch(/javascript|class=|<svg/);
    expect(body.html.match(/<img/g)).toHaveLength(1);
    expect(body.html).toMatch(/<\/table><img style="text-align:center" [^>]*alt="Our seal"/);
    expect(body.skippedImages).toBe(1);
    expect(await readdir(path.join(storage, 'public-images'))).toHaveLength(1);
  });

  it('accepts only real Word documents', async () => {
    const file = await wordFile(paragraph(text('x')));
    const macros = await wordFile(paragraph(text('x')), {
      type: 'application/vnd.ms-word.document.macroEnabled.main+xml',
    });
    expect((await send(file)).status).toBe(200);
    expect((await send(file, 'page.doc')).status).toBe(415);
    expect((await send(macros)).status).toBe(415);
    expect((await send(Buffer.from('not a document'))).status).toBe(415);
    expect((await send(Buffer.concat([file.subarray(0, 60), Buffer.from('broken')]))).status).toBe(415);
    expect((await request(app).post(`${CMS}/import`)).status).toBe(400);
  });

  // Packing 100 MB takes a while on a slow computer.
  it('refuses files that are too large, packed or unpacked', { timeout: 30_000 }, async () => {
    expect((await send(Buffer.alloc(10 * 1024 * 1024 + 1))).status).toBe(413);
    // About 100 KB that unpacks to more than 100 MB.
    const bomb = await wordFile(paragraph(text('x')), {
      extra: { 'word/big.xml': Buffer.alloc(101 * 1024 * 1024) },
    });
    expect(bomb.length).toBeLessThan(1024 * 1024);
    expect((await send(bomb)).body.code).toBe('FILE_TOO_LARGE');
  });
});
