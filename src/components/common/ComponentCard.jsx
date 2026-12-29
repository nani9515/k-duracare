import { cn } from '@/utils';

export default function ComponentCard({ title, children, className = '', desc = '', action = null, headerClassName = '', bodyClassName = '' }) {
  return (
    <section className={cn('surface min-w-0', className)}>
      {(title || action || desc) && (
        <header className={cn('flex flex-col justify-between gap-3 px-5 pb-1 pt-5 sm:flex-row sm:items-center sm:px-6', headerClassName)}>
          <div className="min-w-0">
            {title && <h2 className="text-[1.0625rem] font-semibold leading-snug">{title}</h2>}
            {desc && <p className="mt-0.5 text-xs text-ink-2">{desc}</p>}
          </div>
          {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cn('p-5 sm:p-6', title && 'pt-4 sm:pt-4', bodyClassName)}>{children}</div>
    </section>
  );
}
