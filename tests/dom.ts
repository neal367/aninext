import { Window } from "happy-dom";

let installed = false;

/** Install a happy-dom browser environment for React component/hook tests. */
export function installDom(): void {
  if (installed) return;
  installed = true;

  const window = new Window({ url: "http://localhost/" });
  // happy-dom has no layout engine, so Next's <Image fill> checks always warn
  // about missing absolute positioning/height. Keep real warnings visible and
  // drop only those known layout-only noise lines from component tests.
  const originalWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    const first = args[0];
    if (typeof first === "string" && first.startsWith("Image with src ")) return;
    originalWarn(...args);
  };
  const globals = globalThis as unknown as Record<string, unknown>;
  const keys = [
    "window",
    "self",
    "document",
    "navigator",
    "location",
    "history",
    "HTMLElement",
    "HTMLButtonElement",
    "HTMLAnchorElement",
    "HTMLInputElement",
    "HTMLFormElement",
    "HTMLSelectElement",
    "HTMLTextAreaElement",
    "HTMLLabelElement",
    "Element",
    "Node",
    "Text",
    "DocumentFragment",
    "Event",
    "CustomEvent",
    "MouseEvent",
    "KeyboardEvent",
    "FocusEvent",
    "MutationObserver",
    "IntersectionObserver",
    "Image",
    "getComputedStyle",
    "requestAnimationFrame",
    "cancelAnimationFrame",
  ] as const;

  for (const key of keys) {
    const source = window as unknown as Record<string, unknown>;
    if (!(key in source)) continue;
    const raw = source[key];
    const value =
      typeof raw === "function" && key !== "window" && key !== "self"
        ? (raw as (...args: unknown[]) => unknown).bind(window)
        : raw;
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  globals["IS_REACT_ACT_ENVIRONMENT"] = true;
}
