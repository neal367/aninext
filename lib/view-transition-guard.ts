/**
 * Guards `document.startViewTransition` against the benign InvalidStateError
 * Chromium rejects with when the document is hidden ("Transition was aborted
 * because of invalid state. Document hidden").
 *
 * React 19.3 / Next 16.5 start view transitions from two places:
 *   - Next's inline streamed-HTML reveal script calls
 *     `startViewTransition(...)` and attaches `.finally(...)` without a
 *     rejection handler. `.finally` returns a derived promise that re-rejects,
 *     so the abort surfaces as an unhandled rejection and the Next dev overlay
 *     reports a runtime InvalidStateError.
 *   - React's own `startViewTransition` handles the `ready` rejection and
 *     ignores the hidden-document message, but attaches `.finally(...)` to
 *     `finished` and leaks the same derived rejection.
 *
 * Wrapping the returned `ready`/`finished` promises so their `.finally`
 * branch swallows only the known visibility-related InvalidStateError messages
 * removes the unhandled rejection while leaving `.then(ok, fail)` unchanged:
 * React still receives `ready` rejections and applies its pending mutation and
 * layout work in the rejection handler. Unknown errors still reject.
 *
 * Injected inline in app/layout.tsx <head>; it must run before the streamed
 * HTML's inline scripts execute, which a client bundle cannot guarantee.
 */
export const VIEW_TRANSITION_GUARD_SCRIPT = `(function () {
  if (typeof Document === "undefined" || typeof document === "undefined") return;
  var proto = Document.prototype;
  var native = proto.startViewTransition;
  if (typeof native !== "function" || native.__aninextGuarded === true) return;

  function isBenign(error) {
    if (!error || error.name !== "InvalidStateError") return false;
    var message = String(error.message || "");
    return (
      message === "Transition was aborted because of invalid state" ||
      message === "Transition was aborted because of invalid state." ||
      message.indexOf("Transition was aborted because of invalid state. Document hidden") === 0 ||
      message.indexOf("Transition was aborted because of invalid state. Viewport size changed") === 0 ||
      message.indexOf("Skipped ViewTransition due to document being hidden") === 0 ||
      message.indexOf("Skipped view transition due to viewport resize") === 0 ||
      message.indexOf("View transition was skipped because document visibility state is hidden.") === 0 ||
      message.indexOf("Skipping view transition because document visibility state has become hidden.") === 0 ||
      message.indexOf("Skipping view transition because viewport size changed.") === 0
    );
  }

  function guardPromise(promise) {
    if (!promise || typeof promise.then !== "function") return promise;
    return new Proxy(promise, {
      get: function (target, property) {
        if (property === "finally") {
          return function (onFinally) {
            return target.finally(onFinally).catch(function (error) {
              if (isBenign(error)) return undefined;
              throw error;
            });
          };
        }
        var value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }

  function guardedStartViewTransition(options) {
    var transition = native.call(this, options);
    var cache = {};
    return new Proxy(transition, {
      get: function (target, property) {
        if (property === "ready" || property === "finished") {
          if (!Object.prototype.hasOwnProperty.call(cache, property)) {
            cache[property] = guardPromise(Reflect.get(target, property, target));
          }
          return cache[property];
        }
        var value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }
  guardedStartViewTransition.__aninextGuarded = true;
  proto.startViewTransition = guardedStartViewTransition;
})();`;
