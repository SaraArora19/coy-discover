const queues = new WeakMap<object, Promise<unknown>>();

/**
 * Run `fn` only after every earlier call with the same key has settled.
 *
 * libSQL refuses (rather than waits) when a write transaction is requested
 * while others hold its connections, so a double-submitted swipe could fail
 * with a 500 instead of a clean 409. Queuing swipe writes per database makes
 * them run one at a time; the (swiper, target) primary key remains the
 * guarantee that a pair is only ever swiped once.
 */
export function serialized<T>(key: object, fn: () => Promise<T>): Promise<T> {
  const previous = queues.get(key) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  queues.set(key, run.catch(() => undefined));
  return run;
}
