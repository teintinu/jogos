import { type ReactNode, useEffect } from 'react';

export function Modal(props: { title: string; onClose: () => void; children: ReactNode }) {
  const { onClose } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-2.5 sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-felt-700 bg-felt-900 p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl text-cream-100">{props.title}</h2>
          <button type="button" onClick={onClose} className="btn-ghost" aria-label="Fechar">
            ✕
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}
