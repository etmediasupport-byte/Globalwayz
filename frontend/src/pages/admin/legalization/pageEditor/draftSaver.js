const TYPING_PAUSE_MS = 3000;
// Keeps autosaving well within the request limit of the API.
const MIN_GAP_MS = 10_000;

/**
 * Saves a page while it is written. Saves run one after another, so versions never cross.
 *
 * send({ version, document, event?, isDraftKept? }) resolves to the saved page.
 * onChange({ status, page?, error? }) reports: unsaved, saving, saved, failed or conflict. After a
 * conflict nothing is saved until overwrite() is called.
 */
export function createDraftSaver({ send, version: firstVersion, onChange }) {
  let version = firstVersion;
  let read = null;
  let isDirty = false;
  let isBlocked = false;
  let lastSentAt = 0;
  let timer = null;
  let queue = Promise.resolve();

  const saveIn = (delay) => {
    clearTimeout(timer);
    timer = setTimeout(() => save().catch(() => {}), delay); // onChange reports the error.
  };

  async function run(options) {
    if (isBlocked) throw new Error('Choose first which version to keep');
    if (!isDirty && !options.event) return undefined;
    isDirty = false;
    lastSentAt = Date.now();
    onChange({ status: 'saving' });
    try {
      const page = await send({ version, document: read(), ...options });
      version = page.version;
      onChange({ status: isDirty ? 'unsaved' : 'saved', page });
      return page;
    } catch (error) {
      isDirty = true;
      isBlocked = error.code === 'CONFLICT';
      onChange({ status: isBlocked ? 'conflict' : 'failed', error });
      // Trying again only helps when the connection or the server was the problem.
      if (!error.status || error.status === 429 || error.status >= 500) saveIn(2 * MIN_GAP_MS);
      throw error;
    }
  }

  /** Saves now if anything changed, or always when an event is given. Resolves to what was saved. */
  function save(options = {}) {
    clearTimeout(timer);
    const result = queue.then(() => run(options));
    queue = result.catch(() => {});
    return result;
  }

  return {
    /** getDocument returns the current page. */
    connect(getDocument) {
      read = getDocument;
    },
    /** Call after every change. */
    touch() {
      isDirty = true;
      if (isBlocked) return;
      onChange({ status: 'unsaved' });
      saveIn(Math.max(TYPING_PAUSE_MS, lastSentAt + MIN_GAP_MS - Date.now()));
    },
    save,
    /** After a conflict: replaces the other version, which stays in the history. */
    overwrite(latestVersion) {
      isBlocked = false;
      version = latestVersion;
      return save({ event: 'SAVED', isDraftKept: true });
    },
    /** Saves what is left when the editor closes. */
    async close() {
      clearTimeout(timer);
      if (isDirty && !isBlocked) await save();
    },
  };
}
