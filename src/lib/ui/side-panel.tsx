import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@ui-sdk/react/drawer";
import type { ComponentProps, ReactNode } from "react";

import { buttonVariants } from "./button";
import { Icon } from "./icons";

export function SidePanel({
  open,
  onOpenChange,
  trigger,
  triggerLabel,
  closeLabel,
  title,
  children,
  footer,
  initialFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  triggerLabel: string;
  closeLabel: string;
  title: string;
  children: ReactNode;
  footer: ReactNode;
  initialFocus?: ComponentProps<typeof DrawerContent>["initialFocus"];
}) {
  return (
    <Drawer side="end" open={open} onOpenChange={onOpenChange}>
      <DrawerTrigger className={buttonVariants({ variant: "quiet" })} aria-label={triggerLabel}>
        {trigger}
      </DrawerTrigger>
      <DrawerBackdrop className="bg-ink/35" />
      <DrawerContent
        initialFocus={initialFocus}
        className="flex h-dvh w-full max-w-md flex-col bg-canvas font-body text-ink shadow-xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 sm:px-6">
          <DrawerTitle className="font-display text-2xl">{title}</DrawerTitle>
          <DrawerClose className={buttonVariants({ variant: "quiet" })} aria-label={closeLabel}>
            <Icon name="close" />
          </DrawerClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          {children}
        </div>
        <div className="grid border-t border-line px-4 py-4 sm:px-6">{footer}</div>
      </DrawerContent>
    </Drawer>
  );
}
