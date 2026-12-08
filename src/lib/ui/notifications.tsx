import {
  Toast,
  ToastAction,
  ToastClose,
  ToastRegion,
  ToastTitle,
  toast,
} from "@ui-sdk/react/toast";

import { buttonVariants } from "./button";
import { Icon } from "./icons";

export const notify = toast;

export function Notifications({ label, dismissLabel }: { label: string; dismissLabel: string }) {
  return (
    <ToastRegion
      aria-label={label}
      className="inset-auto right-4 bottom-4 left-4 mx-0 flex max-w-sm flex-col gap-2 sm:left-auto"
    >
      {() => (
        <Toast className="flex items-center gap-2 rounded-sm border border-control bg-canvas p-2 pl-4 font-body text-sm text-ink shadow-lg">
          <ToastTitle className="min-w-0 flex-1 font-medium" />
          <ToastAction className={buttonVariants({ variant: "outline" })} />
          <ToastClose className={buttonVariants({ variant: "quiet" })} aria-label={dismissLabel}>
            <Icon name="close" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  );
}
