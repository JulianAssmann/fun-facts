import { useLayoutEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";

interface Props {
  id: string;
  open: boolean;
  onClose?: () => void;
  descriptionId?: string;
  children: ReactNode;
}

/** A popup. It closes with Esc or a press outside, unless there is no `onClose`. */
export function Dialog({ id, open, onClose, descriptionId, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const closed = () => {
    if (!open) return;
    if (onClose) onClose();
    else ref.current?.showModal();
  };
  const pressed = (event: PointerEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) onClose?.();
  };

  return (
    <dialog
      id={id}
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={descriptionId}
      onClose={closed}
      onPointerDown={pressed}
    >
      {open && children}
    </dialog>
  );
}
