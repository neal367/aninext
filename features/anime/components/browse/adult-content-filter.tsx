"use client";

import { ChevronDownIcon } from "lucide-react";
import { useId, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function AdultContentFilter({
  enabled,
  open,
  disabled = false,
  onOpenChange,
  onChange,
}: {
  enabled: boolean;
  open: boolean;
  disabled?: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (enabled: boolean) => void;
}) {
  "use memo";
  const [confirmOpen, setConfirmOpen] = useState(false);
  const switchLabelId = useId();

  return (
    <section className="py-2.5">
      <button
        type="button"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => onOpenChange(!open)}
        className="flex min-h-11 w-full items-center gap-2 text-left focus-ring disabled:pointer-events-none disabled:opacity-50"
      >
        <ChevronDownIcon
          className={cn(
            "size-3 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
        <span className="font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-foreground">
          Adult content
        </span>
        {enabled && (
          <span className="ml-auto font-mono text-[0.75rem] uppercase tracking-[0.12em] text-signal">
            On
          </span>
        )}
      </button>
      {open && (
        <div className="flex min-h-9 items-center justify-between gap-4 pt-3">
          <span id={switchLabelId} className="text-xs text-muted-foreground">
            Include mature titles
          </span>
          <Switch
            aria-labelledby={switchLabelId}
            checked={enabled}
            disabled={disabled}
            onCheckedChange={(checked: boolean) => {
              if (checked) setConfirmOpen(true);
              else onChange(false);
            }}
          />
        </div>
      )}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Age confirmation</AlertDialogTitle>
            <AlertDialogDescription>
              Adult titles may include graphic material. Confirm you are 18 or older.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={disabled}
              onClick={() => {
                setConfirmOpen(false);
                onChange(true);
              }}
            >
              I am 18 or older
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
