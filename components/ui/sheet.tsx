"use client";

import { XIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

import { Button } from "./button";

/**
 * Slide-over built on the native `<dialog>` element.
 *
 * Base UI's Dialog cost ~114 KB on every browse route's first load, and the
 * sheet is its only first-load consumer. `showModal()` gives us focus trapping,
 * Escape handling and an inert background without that runtime.
 */
const SheetContext = React.createContext<{
  isOpen: boolean;
  open: () => void;
  close: () => void;
  setOpen: (open: boolean) => void;
}>({ isOpen: false, open: () => {}, close: () => {}, setOpen: () => {} });

type Renderable = { render?: React.ReactElement<Record<string, unknown>> };

function Sheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const value = React.useMemo(
    () => ({
      isOpen: open,
      open: () => onOpenChange(true),
      close: () => onOpenChange(false),
      setOpen: onOpenChange,
    }),
    [onOpenChange, open],
  );
  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
}

function withTriggerProps(
  element: React.ReactElement<Record<string, unknown>>,
  forwardedProps: Record<string, unknown>,
  onClick: React.MouseEventHandler,
  children?: React.ReactNode,
): React.ReactElement {
  const original = element.props;
  const originalOnClick = original["onClick"] as React.MouseEventHandler | undefined;
  return React.cloneElement(element, {
    ...forwardedProps,
    ...original,
    onClick: (event: React.MouseEvent) => {
      originalOnClick?.(event);
      onClick(event);
    },
    children: original["children"] ?? children,
  });
}

function SheetTrigger({
  children,
  render,
  onClick,
  ...props
}: React.ComponentProps<"button"> & Renderable) {
  const { open } = React.useContext(SheetContext);
  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    onClick?.(event);
    open();
  };
  if (render) return withTriggerProps(render, props, handleClick, children);
  return (
    <button type="button" data-slot="sheet-trigger" onClick={handleClick} {...props}>
      {children}
    </button>
  );
}

function SheetClose({
  children,
  render,
  onClick,
  ...props
}: React.ComponentProps<"button"> & Renderable) {
  const { close } = React.useContext(SheetContext);
  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    onClick?.(event);
    close();
  };
  if (render) return withTriggerProps(render, props, handleClick, children);
  return (
    <button type="button" data-slot="sheet-close" onClick={handleClick} {...props}>
      {children}
    </button>
  );
}

function SheetPortal({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function SheetOverlay() {
  return null; // <dialog>::backdrop is styled in globals.css
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: React.ComponentProps<"dialog"> & {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const { isOpen, setOpen, close } = React.useContext(SheetContext);
  const setOpenRef = React.useRef(setOpen);

  React.useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  React.useEffect(() => {
    setOpenRef.current = setOpen;
  }, [setOpen]);

  // Activity hides a route instead of unmounting it; close the native modal
  // and reset its owner so returning to the route does not reopen it.
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      dialog?.close();
      setOpenRef.current(false);
    };
  }, []);

  return (
    <>
      <dialog
        ref={ref}
        data-slot="sheet-content"
        data-side={side}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onCancel={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
        onClick={(event) => {
          if (event.target === ref.current) close();
        }}
        className={cn(
          "m-0 h-dvh max-h-none w-3/4 max-w-sm overflow-y-auto border-border-soft bg-background p-0 text-foreground shadow-xl backdrop:bg-black/60",
          "data-[side=left]:inset-y-0 data-[side=left]:right-auto data-[side=left]:left-0 data-[side=left]:border-r",
          "data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:left-auto data-[side=right]:border-l",
          "data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:w-full data-[side=top]:border-b",
          "data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:top-auto data-[side=bottom]:h-auto data-[side=bottom]:w-full data-[side=bottom]:border-t",
          className,
        )}
      >
        {children}
        {showCloseButton && (
          <SheetClose
            render={<Button variant="ghost" className="absolute top-3 right-3" size="icon-sm" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetClose>
        )}
      </dialog>
    </>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="sheet-header" className={cn("flex flex-col gap-1 p-4", className)} {...props} />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="sheet-title" className={cn("font-serif text-lg", className)} {...props} />;
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sheet-footer" className={cn("mt-auto p-4", className)} {...props} />;
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
  SheetOverlay,
};
