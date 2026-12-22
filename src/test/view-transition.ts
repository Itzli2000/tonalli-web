/** One call to document.startViewTransition, which jsdom does not have. The test plays the browser: it runs the update and ends the fade. */
export interface FakeTransition {
  /** The browser has its picture of the page and changes it. */
  update: () => void;
  finish: () => Promise<void>;
  /** Another transition took its place: its `ready` is rejected, as in a browser. */
  skip: () => Promise<void>;
}

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

/** Puts a fake one in the document. Take it out with `removeViewTransitions`. */
export function mockViewTransitions(): FakeTransition[] {
  const started: FakeTransition[] = [];
  Object.assign(document, {
    startViewTransition(update: () => void) {
      const ready = deferred();
      const finished = deferred();
      const finish = async () => {
        ready.resolve();
        finished.resolve();
        await finished.promise;
      };
      const skip = async () => {
        ready.reject(new DOMException('Transition was skipped', 'AbortError'));
        finished.resolve();
        await finished.promise;
      };
      started.push({ update, finish, skip });
      return { ready: ready.promise, finished: finished.promise, updateCallbackDone: Promise.resolve(), skipTransition: skip };
    },
  });
  return started;
}

export const removeViewTransitions = () => Reflect.deleteProperty(document, 'startViewTransition');
