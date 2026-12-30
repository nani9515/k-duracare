/** "3 min ago", for anything that happened recently. */
export function ago(at, now = Date.now()) {
  const minutes = Math.round((now - new Date(at)) / 6e4);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} hr ago`;
  return new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Today as YYYY-MM-DD where the person is. */
export const isoDay = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
