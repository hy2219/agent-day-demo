'use client';

import * as React from 'react';

import { useDisclosure } from '../../hooks/use-disclosure';
import { Button } from '../button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTrigger,
  DrawerTitle,
} from '../drawer';

type FormDrawerProps = {
  isDone: boolean;
  triggerButton?: React.ReactElement;
  submitButton: React.ReactElement;
  title: string;
  description?: string;
  closeLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
};

export const FormDrawer = ({
  title,
  description,
  closeLabel = 'Close',
  open: controlledOpen,
  onOpenChange,
  returnFocusRef,
  children,
  isDone,
  triggerButton,
  submitButton,
}: FormDrawerProps) => {
  const { close, open, isOpen } = useDisclosure();
  const isControlled = controlledOpen !== undefined;
  const drawerOpen = isControlled ? controlledOpen : isOpen;
  const previousIsDone = React.useRef(isDone);
  const setDrawerOpen = React.useCallback(
    (nextOpen: boolean) => {
      if (isControlled) {
        onOpenChange?.(nextOpen);
      } else if (nextOpen) {
        open();
      } else {
        close();
      }
    },
    [close, isControlled, onOpenChange, open],
  );

  React.useEffect(() => {
    const completed = isDone && !previousIsDone.current;
    previousIsDone.current = isDone;

    if (completed) setDrawerOpen(false);
  }, [isDone, setDrawerOpen]);

  return (
    <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
      {triggerButton && (
        <DrawerTrigger asChild>{triggerButton}</DrawerTrigger>
      )}
      <DrawerContent
        className="flex max-w-[800px] flex-col justify-between sm:max-w-[540px]"
        onCloseAutoFocus={(event) => {
          if (!returnFocusRef?.current) return;

          event.preventDefault();
          returnFocusRef.current.focus();
        }}
      >
        <div className="flex flex-col">
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description && (
              <DrawerDescription>{description}</DrawerDescription>
            )}
          </DrawerHeader>
          <div>{children}</div>
        </div>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline" type="button">
              {closeLabel}
            </Button>
          </DrawerClose>
          {submitButton}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
};
