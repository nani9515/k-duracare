import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Page heading with its trail. Accepts `items` or the older `breadcrumbs` prop. */
export default function PageBreadcrumb({ pageTitle, description, items, breadcrumbs, action }) {
  const trail = (items || breadcrumbs || []).filter((c) => c.label !== 'Dashboard' && c.label !== pageTitle);
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {trail.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-1">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-2">
              {[{ label: 'Dashboard', path: '/dashboard' }, ...trail].map((item, i) => (
                <li key={item.label} className="flex items-center gap-1.5">
                  {i > 0 && <ChevronRight className="h-3 w-3 text-ink-3" aria-hidden />}
                  {item.path ? <Link to={item.path} className="rounded hover:text-accent-ink hover:underline">{item.label}</Link> : <span>{item.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">{pageTitle}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-2">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}
