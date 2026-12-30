import * as service from './cases.service.js';
import * as lists from './cases.list.js';

const sendItem = (action, status = 200) =>
  async function handle(req, res) {
    const { params, body } = req.validated;
    const item = await action(params, body, req.user);
    res.status(status).json({ success: true, item });
  };

/** The endpoints that enquiries and applications have in common. kind: "enquiry" or "application" */
export const forKind = (kind) => ({
  list: async (req, res) => {
    res.json({ success: true, ...(await lists.listCases(kind, req.validated.query, req.user)) });
  },
  exportList: async (req, res) => {
    const text = await lists.exportCases(kind, req.validated.query, req.user);
    res.attachment(`${kind === 'enquiry' ? 'enquiries' : 'applications'}.csv`).send(text);
  },
  get: sendItem(({ id }) => service.getCase(kind, id)),
  changeStatus: sendItem(({ id }, body, user) => service.changeStatus(kind, id, body, user)),
  addNote: sendItem(({ id }, body, user) => service.addNote(kind, id, body, user), 201),
  sendMessage: sendItem(({ id }, body, user) => service.sendMessage(kind, id, body, user), 201),
  assign: sendItem(({ id }, body, user) => service.assign(kind, id, body, user)),
  reviseQuote: sendItem(({ id }, body, user) => service.reviseQuote(kind, id, body, user)),
  setArchived: sendItem(({ id }, { isArchived }, user) =>
    service.setArchived(kind, id, isArchived, user),
  ),
});

export const requestDocuments = sendItem(
  ({ id }, body, user) => service.requestDocuments(id, body, user),
  201,
);
export const checkRequest = sendItem(({ id, requestId }, body, user) =>
  service.checkRequest(id, requestId, body, user),
);

export async function downloadFile(req, res) {
  const { id, fileId } = req.validated.params;
  const { path, name } = await service.openFile(id, fileId, req.user);
  // Always saved, never opened by the browser as a page of this website.
  res.download(path, name, { dotfiles: 'allow', cacheControl: false });
}

export async function listAudit(req, res) {
  res.json({ success: true, ...(await lists.listAudit(req.validated.query)) });
}
