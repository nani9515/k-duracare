import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PERMISSION_INFO, rolesWith } from '../config/access';

export default function AccessRestricted({ module }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const name = PERMISSION_INFO[module]?.label || 'This page';
  const allowed = rolesWith(module);

  return (
    <div className="grid min-h-[70vh] place-items-center">
      <section className="surface w-full max-w-lg p-7 sm:p-9" aria-labelledby="restricted-title">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-warn-soft text-warn-ink"><Lock className="h-6 w-6" aria-hidden /></span>
        <h1 id="restricted-title" className="mt-5 text-2xl font-semibold">{name} isn’t part of your role</h1>
        <p className="mt-2 text-ink-2">
          You’re signed in as {user?.name}, {user?.role}. If your work needs this, ask your administrator to review your access.
        </p>
        <div className="mt-6">
          <h2 className="text-sm font-semibold">Who can open it</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {allowed.map((role) => <li key={role} className="rounded-full bg-well-2 px-3 py-1 text-xs text-ink-2">{role}</li>)}
          </ul>
        </div>
        <button type="button" onClick={() => navigate('/dashboard')} className="btn-primary mt-7"><ArrowLeft className="h-4 w-4" aria-hidden />Back to my dashboard</button>
      </section>
    </div>
  );
}
