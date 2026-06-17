// Minimal observable store shared by the mock and getstream room engines so the
// React layer can consume either through one `useSyncExternalStore` contract.
export function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set: (patch) => {
      state = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
      subs.forEach((f) => f());
    },
    subscribe: (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}
