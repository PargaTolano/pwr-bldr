import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { Icon } from "./Icon";
import { Button } from "./ui/button";
import { IconButton } from "./ui/icon-button";

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  /** Primary: a change that is not destructive, drawn with a close button (node 16764). */
  variant?: "danger" | "primary";
  /** The short form width with a close button. Always so for primary dialogs (node 16801). */
  narrow?: boolean;
  /** Drawn before the confirm label. */
  icon?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: Props) {
  const { open, title, description, confirmLabel, variant = "danger", icon, onConfirm, onCancel } = props;
  const narrow = props.narrow ?? variant === "primary";
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent width={narrow ? "narrow" : "default"}>
        <AlertDialogHeader
          close={
            narrow && (
              <IconButton aria-label="Close" className="self-start text-text" onClick={onCancel}>
                <Icon.X />
              </IconButton>
            )
          }
        >
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant={variant} onClick={onConfirm}>
            {icon}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
