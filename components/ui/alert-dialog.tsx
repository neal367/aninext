"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { Button } from "./button";

/**
 * Confirmation dialog built on the native `<dialog>` element.
 *
 * `showModal()` supplies focus trapping, Escape and the backdrop for free, so
 * Base UI's AlertDialog was pure first-load weight here (it is used only by the
 * browse filter's adult-content confirmation).
 */
const AlertDialogContext = React.createContext<{
  close: () => void;
  titleId: string;
  descriptionId: string;
}>({ close: () => {}, titleId: "", descriptionId: "" });

function AlertDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const onOpenChangeRef = React.useRef(onOpenChange);
  const baseId = React.useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;

  React.useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  React.useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  // Keep Activity-hidden routes from leaving a modal dialog in the top layer.
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      dialog?.close();
      onOpenChangeRef.current(false);
    };
  }, []);

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <AlertDialogContext.Provider value={{ close, titleId, descriptionId }}>
      <dialog
        ref={ref}
        data-slot="alert-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === ref.current) close();
        }}
        className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-[3px] border border-border-soft bg-background p-0 text-foreground shadow-xl backdrop:bg-black/60"
      >
        {children}
      </dialog>
    </AlertDialogContext.Provider>
  );
}

function AlertDialogContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-content" className={cn("p-6", className)} {...props} />;
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-header" className={cn("space-y-2", className)} {...props} />;
}

function AlertDialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  const { titleId } = React.useContext(AlertDialogContext);
  return (
    <h2
      id={titleId}
      data-slot="alert-dialog-title"
      className={cn("font-serif text-xl leading-snug", className)}
      {...props}
    />
  );
}

function AlertDialogDescription({ className, ...props }: React.ComponentProps<"p">) {
  const { descriptionId } = React.useContext(AlertDialogContext);
  return (
    <p
      id={descriptionId}
      data-slot="alert-dialog-description"
      className={cn("text-sm leading-6 text-muted-foreground", className)}
      {...props}
    />
  );
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn("mt-6 flex justify-end gap-3", className)}
      {...props}
    />
  );
}

function AlertDialogAction({ className, onClick, ...props }: React.ComponentProps<typeof Button>) {
  const { close } = React.useContext(AlertDialogContext);
  return (
    <Button
      data-slot="alert-dialog-action"
      className={cn(className)}
      onClick={(event) => {
        onClick?.(event);
        close();
      }}
      {...props}
    />
  );
}

function AlertDialogCancel({
  className,
  variant = "outline",
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { close } = React.useContext(AlertDialogContext);
  return (
    <Button
      data-slot="alert-dialog-cancel"
      variant={variant}
      className={cn(className)}
      onClick={(event) => {
        onClick?.(event);
        close();
      }}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
};
