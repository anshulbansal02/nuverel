import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { buttonVariants } from "./button";

export function ConfirmationDialog({
  trigger,
  title,
  description,
  dismiss,
  confirm,
  pendingAnnouncement,
  onConfirm,
}: {
  trigger: string;
  title: string;
  description: string;
  dismiss: string;
  confirm: string;
  pendingAnnouncement: string;
  onConfirm: () => Promise<void>;
}) {
  return (
    <AlertDialog pendingAnnouncement={pendingAnnouncement}>
      <AlertDialogTrigger className={buttonVariants({ variant: "outline" })}>
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="bg-ink/35" />
      <AlertDialogContent className="m-auto max-h-dvh w-11/12 max-w-md overflow-y-auto rounded-sm border border-line bg-canvas p-5 font-body text-ink shadow-xl">
        <AlertDialogTitle className="font-display text-2xl">{title}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-sm">{description}</AlertDialogDescription>
        <div className="mt-5 flex flex-wrap gap-2">
          <AlertDialogClose className={buttonVariants({ variant: "outline" })}>
            {dismiss}
          </AlertDialogClose>
          <AlertDialogClose
            value="confirm"
            action={onConfirm}
            data-agent-confirm={description}
            className={buttonVariants()}
          >
            {confirm}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
