import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Actions under the divider, right-aligned. */
  footer?: ReactNode;
}

export function Modal({ open, onClose, title, description, children, footer }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        {...(description ? {} : { "aria-describedby": undefined })}
        className="flex max-h-[90vh] flex-col"
      >
        <DialogHeader className="pt-5 pr-12 pb-4 pl-6">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pb-6">{children}</div>
        {footer && (
          <DialogFooter className="min-h-16 shrink-0 flex-row flex-wrap items-center justify-end gap-2 rounded-b-lg border-t border-border-color bg-surface-sunken px-6 py-4">
            {footer}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
