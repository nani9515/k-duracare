import { Link, useNavigate } from 'react-router-dom';

const later = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Changes page as one continuous move. Elements that share a `morph-*` class
 * (see index.css) travel from their old place to their new one.
 * Pass 'page-fade' for a plain cross-fade. `arrived` says when the new page is on screen.
 */
export async function morph(change, arrived, style = 'page-morph') {
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { await change(); return; }
  root.classList.add(style);
  const move = document.startViewTransition(async () => {
    await change();
    for (let i = 0; i < 60 && !arrived(); i++) await later(8);
  });
  await move.finished.catch(() => {});
  root.classList.remove(style);
}

/** A normal link that morphs into the next page. New tabs and modified clicks work as usual. */
export function MorphLink({ to, state, ...rest }) {
  const navigate = useNavigate();
  const go = (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const from = document.querySelector('[data-page]');
    morph(() => navigate(to, { state }), () => !from?.isConnected);
  };
  return <Link to={to} state={state} onClick={go} {...rest} />;
}
