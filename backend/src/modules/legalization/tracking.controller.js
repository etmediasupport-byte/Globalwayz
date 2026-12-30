import * as service from './tracking.service.js';

export async function listOwn(req, res) {
  const { emails } = req.customer;
  res.json({ success: true, emails, items: await service.listOwn(emails) });
}

const sendItem = (action) =>
  async function handle(req, res) {
    res.json({ success: true, item: await action(req.validated, req.customer.emails, req.file) });
  };

export const openOwn = sendItem(({ params: { kind, id } }, emails) =>
  service.openOwn(kind, id, emails),
);
export const writeMessage = sendItem(({ params: { kind, id }, body }, emails) =>
  service.writeMessage(kind, id, body, emails),
);
export const uploadDocument = sendItem(({ params: { id, requestId } }, emails, file) =>
  service.uploadDocument(id, requestId, file, emails),
);

export async function continueQuote(req, res) {
  const { params } = req.validated;
  const token = await service.continueQuote(params.id, req.customer.emails);
  res.json({ success: true, token });
}
