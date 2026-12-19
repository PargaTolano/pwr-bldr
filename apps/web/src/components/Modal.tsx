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
  title: string;
  /** Body small subtitle under the title. */
  description?: string;
  children: ReactNode;
  /** Actions under the divider, right-aligned: Ghost Cancel, then the Primary action. */
  footer?: ReactNode;
  /** 560 px by default; 540 px ("narrow") for short forms such as New program. */
  width?: DialogWidth;
}

/** The shared dialog layout (constitution, Design System; contracts/ui.md). */
export function Modal({ open, onClose, title, description, children, footer, width }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent width={width} {...(description ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
