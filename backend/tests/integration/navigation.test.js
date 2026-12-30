import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/modules/navigation/navigation.repository.js');

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const { DEFAULT_MENU } = await import('../../src/modules/navigation/navigation.defaults.js');
const { buildMenu } = await import('../../src/modules/navigation/navigation.menu.js');
const repository = await import('../../src/modules/navigation/navigation.repository.js');

const URL = '/api/v1/navigation';
const MENU = `${URL}/admin/menu`;
const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: 'u', role });

const named = (id, name, extra) => ({ id, name, navLabel: null, slug: id, ...extra });
const service = (id, name, extra) =>
  named(id, name, {
    categoryId: 'edu',
    parentId: null,
    type: 'APOSTILLE',
    icon: null,
    summary: 'S',
    thumbnail: null,
    isFeatured: false,
    ...extra,
  });
const category = (id, name, extra) =>
  named(id, name, { parentId: null, icon: null, description: null, ...extra });
const INDIA = { id: 'india', name: 'India' };
const RECORDS = {
  services: [
    service('degree', 'Degree Certificate', { navLabel: 'Degree', isFeatured: true }),
    service('transcript', 'Transcript', { parentId: 'degree' }),
    service('marksheet', 'Marksheet', { categoryId: 'school', type: 'ATTESTATION' }),
    service('orphan', 'Parent not in the menu', { parentId: 'gone' }),
    service('lost', 'Inside a hidden category', { categoryId: 'inner' }),
  ],
  categories: [
    category('edu', 'Educational'),
    category('school', 'School', { parentId: 'edu' }),
    category('personal', 'Personal'),
    category('inner', 'Inner', { parentId: 'hidden' }),
  ],
  countries: [named('uae', 'UAE', { isoCode: 'AE', flag: null })],
  states: [named('kerala', 'Kerala', { country: INDIA })],
};
const item = (n, type, extra) => ({
  id: guid(n),
  type,
  label: `Item ${n}`,
  isVisible: true,
  children: [],
  ...extra,
});
const tree = (items) =>
  items.map(({ label, children }) => (children.length ? [label, tree(children)] : label));

beforeEach(() => {
  vi.resetAllMocks();
  repository.findMenuRecords.mockResolvedValue(RECORDS);
  repository.findMenu.mockResolvedValue(null);
});

describe('the menu of the website', () => {
  it('has the standard entries until an admin saves others', async () => {
    const { body } = await request(app).get(URL);
    const labels = (placement) =>
      body.items.filter((entry) => entry.placement === placement).map(({ label }) => label);
    expect(labels('TOP_BAR')).toEqual([
      'How it works',
      'Visa documents',
      'Travel partners',
      'Questions',
    ]);
    expect(labels('MAIN')).toEqual([
      'Apostille Application',
      'Apostille Services',
      'States',
      'Documents',
      'Countries',
      'Contact Us',
    ]);
  });

  it('nests categories and services and leaves out what is hidden', async () => {
    const { body } = await request(app).get(URL);
    const find = (name) => body.items.find(({ label }) => label === name);
    expect(tree(find('Documents').children)).toEqual([
      [
        'Educational',
        [['Degree', ['Transcript']], 'Parent not in the menu', ['School', ['Marksheet']]],
      ],
    ]);
    expect(find('Documents').children[0].children[0].to).toBe('/legalization/degree');
    const services = find('Apostille Services');
    expect(services.children.map(({ label }) => label)).toEqual(['Apostille', 'Attestation']);
    expect(services.featured).toMatchObject([{ label: 'Degree', summary: 'S' }]);
    expect(find('Countries').children).toMatchObject([
      { label: 'UAE', to: '/destinations/uae', flag: { isoCode: 'AE' } },
    ]);
    expect(find('States').children).toMatchObject([{ label: 'Kerala', to: '/issued-in/kerala' }]);
  });

  it('groups states by country when there are several countries', () => {
    const states = [...RECORDS.states, named('dubai', 'Dubai', { country: { id: 'u', name: 'UAE' } })];
    const { items } = buildMenu([item(1, 'ALL_STATES')], { ...RECORDS, states });
    expect(tree(items)).toEqual([['Item 1', [['India', ['Kerala']], ['UAE', ['Dubai']]]]]);
  });

  it('leaves out lists that are empty and records that are not published', () => {
    const none = { services: [], categories: [], countries: [], states: [] };
    const { items } = buildMenu(DEFAULT_MENU, none);
    expect(items.map(({ label }) => label).slice(4)).toEqual(['Apostille Application', 'Contact Us']);

    const saved = [
      item(1, 'SERVICE', { recordId: 'draft' }),
      item(2, 'GROUP', {
        children: [
          item(3, 'SERVICE', { recordId: 'degree', label: '' }),
          item(4, 'COUNTRY', { recordId: 'gone' }),
          item(5, 'LINK', { url: '/x', isVisible: false }),
        ],
      }),
    ];
    const result = buildMenu(saved, RECORDS);
    expect(tree(result.items)).toEqual([['Item 2', [['Degree', ['Transcript']]]]]);
    expect(result.hiddenIds).toEqual([guid(1), guid(4)]);
  });
});

describe('managing the menu', () => {
  it('is only for admins', async () => {
    as(null);
    expect((await request(app).get(MENU)).status).toBe(401);
    as('STAFF');
    expect((await request(app).get(MENU)).status).toBe(403);
    expect((await request(app).put(MENU).send({ items: [], version: 0 })).status).toBe(403);
  });

  it('saves a menu, and refuses when someone else was faster', async () => {
    as('SUPER_ADMIN');
    const items = [item(1, 'GROUP', { children: [item(2, 'LINK', { url: 'https://example.com' })] })];
    repository.saveMenu.mockResolvedValueOnce(true);
    expect((await request(app).put(MENU).send({ items, version: 2 })).status).toBe(200);
    expect(repository.saveMenu).toHaveBeenCalledWith(
      [expect.objectContaining({ id: guid(1), placement: 'MAIN' })],
      2,
    );
    repository.saveMenu.mockResolvedValueOnce(false);
    const refused = await request(app).put(MENU).send({ items, version: 2 });
    expect([refused.status, refused.body.code]).toEqual([409, 'CONFLICT']);
  });

  it.each([
    ['a script', item(1, 'LINK', { url: 'javascript:alert(1)' }), 'url'],
    ['another website in disguise', item(1, 'LINK', { url: '//evil.example' }), 'url'],
    ['a backslash address', item(1, 'LINK', { url: '/\\evil.example' }), 'url'],
    ['no address', item(1, 'LINK'), 'url'],
    ['no label', item(1, 'GROUP', { label: ' ' }), 'label'],
    ['no record', item(1, 'SERVICE'), 'recordId'],
    ['a list in the top bar', item(1, 'ALL_STATES', { placement: 'TOP_BAR' }), 'placement'],
  ])('refuses %s', async (name, wrong, field) => {
    as('SUPER_ADMIN');
    const { status, body } = await request(app).put(MENU).send({ items: [wrong], version: 0 });
    expect(status).toBe(422);
    expect(body.details[0].field).toBe(`body.items.0.${field}`);
    expect(repository.saveMenu).not.toHaveBeenCalled();
  });

  it('refuses more than four levels and the same id twice', async () => {
    as('SUPER_ADMIN');
    const nest = (n) => item(n, 'GROUP', { children: n < 5 ? [nest(n + 1)] : [] });
    const send = (items) => request(app).put(MENU).send({ items, version: 0 });
    expect((await send([nest(1)])).status).toBe(422);
    const link = item(1, 'LINK', { url: '/contact' });
    expect((await send([link, link])).status).toBe(422);
  });

  it('previews without saving', async () => {
    as('SUPER_ADMIN');
    const { body } = await request(app)
      .post(`${MENU}/preview`)
      .send({ items: [item(1, 'ALL_COUNTRIES'), item(2, 'GROUP')] });
    expect(tree(body.items)).toEqual([['Item 1', ['UAE']]]);
    expect(body.hiddenIds).toEqual([guid(2)]);
    expect(repository.saveMenu).not.toHaveBeenCalled();
  });

  it('changes how records appear and their order', async () => {
    as('SUPER_ADMIN');
    const records = `${URL}/admin/records`;
    await request(app)
      .put(`${records}/states/${guid(1)}`)
      .send({ showInNav: false, navLabel: ' ' })
      .expect(200);
    expect(repository.updateRecord).toHaveBeenCalledWith('states', guid(1), {
      showInNav: false,
      navLabel: '',
    });
    await request(app).put(`${records}/states/order`).send({ ids: [guid(2), guid(1)] }).expect(200);
    expect(repository.reorderRecords).toHaveBeenCalledWith('states', [guid(2), guid(1)]);
    await request(app).put(`${records}/users/${guid(1)}`).send({ showInNav: false }).expect(422);
  });
});
