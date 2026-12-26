import type { ReactNode } from "react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogWidth,
} from "./ui/dialog";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Text, or blocks while it is loading (with words for screen readers). */
  title: ReactNode;
  /** Body small subtitle under the title. */
  description?: string;
  children: ReactNode;
  /** Actions under the divider, right-aligned: Ghost Cancel, then the Primary action. */
  footer?: ReactNode;
  /** 560 px by default; 540 px ("narrow") for short forms such as New program. */
  width?: DialogWidth;
  /** Fixed content between the header and the scrolling body, such as a search row. */
  subheader?: ReactNode;
  /** Per-frame spacing differences from the shared layout. */
  classNames?: { header?: string; body?: string; footer?: string };
}

/** The shared dialog layout (constitution, Design System; contracts/ui.md). */
export function Modal({ open, onClose, title, description, children, footer, width, subheader, classNames }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        width={width}
        {...(description ? {} : { "aria-describedby": undefined })}
        // The field marked `data-autofocus` gets focus instead of the close button. `autoFocus`
        // alone is undone when this dialog opens over another one.
        onOpenAutoFocus={(event) => {
          const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-autofocus]");
          if (!field) return;
          event.preventDefault();
          field.focus();
        }}
      >
        <DialogHeader className={classNames?.header}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {subheader}
        <DialogBody className={classNames?.body}>{children}</DialogBody>
        {footer && <DialogFooter className={classNames?.footer}>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
