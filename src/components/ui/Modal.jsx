import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils';

const WIDTHS = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

/**
 * Dialog on the native <dialog> element: focus is trapped, Esc closes, the page
 * behind is inert, and focus returns to the trigger.
 */
export default function Modal({ open = true, onClose, title, description, icon: Icon, size = 'md', footer, children, className, bodyClassName }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (open && !el.open) { el.showModal(); el.querySelector('[data-autofocus]')?.focus(); }
    if (!open && el.open) el.close();
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = previous; };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={title ? titleId : undefined}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose?.(); }}
      className={cn('dialog glass-strong', WIDTHS[size], className)}
    >
      {title && (
        <header className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
          {Icon && (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1 self-center">
            <h2 id={titleId} className="text-lg font-semibold leading-snug">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-0.5" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </header>
      )}
      <div className={cn('custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6', bodyClassName)}>{children}</div>
      {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">{footer}</footer>}
    </dialog>
  );
}
