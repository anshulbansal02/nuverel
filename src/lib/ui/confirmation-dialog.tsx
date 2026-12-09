import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import type { ReactNode } from "react";
import { buttonVariants } from "./button";

export function ConfirmationDialog({
  trigger,
  title,
  description,
  dismiss,
  confirm,
  pending,
  onConfirm,
}: {
  trigger: string;
  title: string;
  description: ReactNode;
  dismiss: string;
  confirm: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger disabled={pending} className={buttonVariants({ variant: "outline" })}>
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="bg-ink/35" />
      <AlertDialogContent className="m-auto w-11/12 max-w-md rounded-sm border border-line bg-canvas p-5 font-body text-ink shadow-xl">
        <AlertDialogTitle className="font-display text-2xl">{title}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-sm">{description}</AlertDialogDescription>
        <div className="mt-5 flex flex-wrap gap-2">
          <AlertDialogClose className={buttonVariants({ variant: "outline" })}>
            {dismiss}
          </AlertDialogClose>
          <AlertDialogClose value="confirm" onClick={onConfirm} className={buttonVariants()}>
            {confirm}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
