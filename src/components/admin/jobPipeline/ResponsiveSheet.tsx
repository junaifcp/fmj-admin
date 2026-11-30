// Admin job pipeline 3.2: the employer app's ResponsiveSheet (employer-frontend
// src/components/ResponsiveSheet.tsx) for the ported filters sheet. fmj-admin has no
// `vaul`, so both sizes use Radix Dialog: a centred dialog from md (as the employer
// app), a bottom sheet on phones (no drag-to-close; the close button and a tap outside
// close it).
import { createContext, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

const PhoneContext = createContext(false);

export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  className,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A screen-reader-only title; leave out when children render SheetTitle. */
  title?: string;
  className?: string;
  /** Always visible under the scrolling body (e.g. Clear all / Show results). */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const phone = useIsMobile();
  return (
    <PhoneContext.Provider value={phone}>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-primary/60 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            className={cn(
              "fixed z-50 flex flex-col overflow-hidden bg-card text-foreground focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
              phone
                ? "inset-x-0 bottom-0 max-h-[92dvh] gap-3 rounded-t-3xl px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-[0_-8px_24px_hsl(var(--primary)/0.18)] data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom"
                : "left-1/2 top-1/2 max-h-[calc(100dvh-48px)] w-[calc(100%-32px)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 gap-[18px] rounded-3xl p-7 shadow-[0_24px_60px_hsl(var(--primary)/0.35)] data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
              className,
            )}
          >
            {title && <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>}
            <div
              className={cn(
                "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain py-1",
                phone ? "-mx-4 gap-4 px-4" : "-mx-7 gap-[18px] px-7",
              )}
            >
              {children}
            </div>
            {footer && (
              <div className={cn("shrink-0", phone && "-mx-4 border-t border-border px-4 pt-3")}>
                {footer}
              </div>
            )}
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute right-3.5 top-3.5 flex h-11 w-11 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-[22px] w-[22px]" aria-hidden="true" />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </PhoneContext.Provider>
  );
}

/** The sheet's visible title. */
export function SheetTitle({ className, children }: { className?: string; children: ReactNode }) {
  return <DialogPrimitive.Title className={className}>{children}</DialogPrimitive.Title>;
}

/** The sheet's description, linked for screen readers. */
export function SheetDescription({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <DialogPrimitive.Description className={className}>{children}</DialogPrimitive.Description>;
}
