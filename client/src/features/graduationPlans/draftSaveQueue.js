export function draftContentKey({ items, exitExamRequest }) {
  return JSON.stringify([items.map(({ course, term }) => [course, term]), exitExamRequest || null]);
}

export function createDraftSaveQueue(initial, save, delay = 1000) {
  let stored = draftContentKey(initial);
  let latest = initial;
  let latestKey = stored;
  let version = initial.version;
  let savedAt = initial.updatedAt;
  let valid = false;
  let automatic = false;
  let pending;
  let timer;
  let failure;
  let listener;

  function publish() {
    listener?.({
      dirty: latestKey !== stored,
      saving: Boolean(pending),
      failure,
      version,
      savedAt,
    });
  }

  function schedule() {
    clearTimeout(timer);
    if (!listener || !automatic || !valid || pending || failure || latestKey === stored) return;
    timer = setTimeout(() => {
      void send().catch(() => {});
    }, delay);
  }

  function send() {
    clearTimeout(timer);
    if (pending) return pending;
    if (latestKey === stored) return Promise.resolve();
    if (!valid) return Promise.reject(new Error('The draft cannot be saved right now.'));
    const { items, terms, exitExamRequest } = latest;
    const sentKey = latestKey;
    failure = null;
    pending = Promise.resolve()
      .then(() => save({ items, terms, exitExamRequest: exitExamRequest || null, version }))
      .then(({ data }) => {
        version = data.version;
        savedAt = data.updatedAt ?? new Date().toISOString();
        stored = sentKey;
      })
      .catch((error) => {
        failure = error;
        throw error;
      })
      .finally(() => {
        pending = undefined;
        publish();
        schedule();
      });
    publish();
    return pending;
  }

  return {
    subscribe(callback) {
      listener = callback;
      publish();
      schedule();
      return () => {
        listener = undefined;
        clearTimeout(timer);
      };
    },
    update(value, canSave, autosave) {
      const key = draftContentKey(value);
      latest = value;
      if (key === latestKey && canSave === valid && autosave === automatic) return;
      latestKey = key;
      valid = canSave;
      automatic = autosave;
      if (latestKey === stored && !pending) failure = null;
      publish();
      schedule();
    },
    async flush() {
      clearTimeout(timer);
      if (pending) await pending;
      while (latestKey !== stored) {
        await send();
      }
      clearTimeout(timer);
      return version;
    },
  };
}
