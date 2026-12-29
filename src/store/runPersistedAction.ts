/** Zustand persist updates memory before its synchronous MMKV write. */
type PersistedStore<State> = {
  getState: () => State;
  setState: (state: State, replace: true) => void;
};

export class PersistedActionError extends Error {
  constructor(public readonly rollbackUnconfirmed: boolean) {
    super('The local change could not be saved.');
    this.name = 'PersistedActionError';
  }
}

/** Restore the previous state if a synchronous persisted action throws. */
export function runPersistedAction<State, Result>(
  store: PersistedStore<State>,
  action: () => Result,
): Result {
  const previous = store.getState();
  try {
    return action();
  } catch {
    if (store.getState() === previous) throw new PersistedActionError(false);
    try {
      // This also attempts to restore the previous MMKV value.
      store.setState(previous, true);
    } catch {
      throw new PersistedActionError(true);
    }
    throw new PersistedActionError(false);
  }
}

export function persistenceErrorMessage(error: unknown): string {
  return error instanceof PersistedActionError && error.rollbackUnconfirmed
    ? 'Local storage could not be confirmed. Check device storage and try again.'
    : 'The change could not be saved. Please try again.';
}
