const WAIT_MS = 2500;

/**
 * Saves a form while it is filled in, one request after another.
 *
 * send(draft) saves it. onStatus gets "unsaved", "saving", "saved" or "failed".
 * onError(error) gets what went wrong when nobody waits for the request.
 */
export function createFormSaver({ send, onStatus, onError }) {
  let timer = null;
  let waiting = null; // What is not sent yet.
  let last = Promise.resolve();

  const save = (draft) => {
    clearTimeout(timer);
    waiting = null;
    onStatus('saving');
    const request = last.then(() => send(draft));
    last = request.then(
      () => waiting ?? onStatus('saved'),
      // An answer the server does not accept is saved nevertheless.
      ({ status }) => waiting ?? onStatus(status === 422 ? 'saved' : 'failed'),
    );
    return request;
  };
  const saveWaiting = () => waiting && save(waiting).catch(onError);

  return {
    /** Saves a little later, so that not every letter is sent. */
    touch(draft) {
      waiting = draft;
      clearTimeout(timer);
      timer = setTimeout(saveWaiting, WAIT_MS);
      onStatus('unsaved');
    },
    save,
    /** For leaving the page. */
    flush: saveWaiting,
    /** For what no longer has to be saved. */
    forget() {
      clearTimeout(timer);
      waiting = null;
    },
  };
}
