"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function WorkoutEditDialog({ title, busy = false, onClose, children }: {
  title: string;
  busy?: boolean;
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function close() {
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
      className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-xl border border-gray-200 bg-white p-4 text-gray-950 backdrop:bg-slate-950/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close editor" disabled={busy} onClick={close}>
          <X aria-hidden="true" />
        </Button>
      </div>
      {children(close)}
    </dialog>
  );
}
