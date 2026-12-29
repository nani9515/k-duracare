import { useEffect, useRef, useState } from 'react';
import { ThinkingOrb } from 'thinking-orbs';
import { ArrowUp } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { askAI } from '@/services/aiService';
import { cn } from '@/utils';

const QUICK = ["Today's staffing status?", 'Departments under-staffed?', 'Pending leave requests?', 'Camera alert summary'];

/** Renders **bold** and *italic* as elements, never as raw HTML. */
export function RichText({ children = '' }) {
  return children.split('\n').map((line, i) => (
    <span key={i} className={cn('block', !line && 'h-2')}>
      {line.split(/(\*\*.+?\*\*|\*[^*]+?\*)/g).map((part, j) => (
        part.startsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : /^\*[^*]+\*$/.test(part) ? <em key={j}>{part.slice(1, -1)}</em> : part
      ))}
    </span>
  ));
}

export default function AIChat({ className }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const log = useRef(null);
  const history = useRef([]);

  useEffect(() => { if (messages.length && log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, loading]);

  const send = async (text) => {
    const q = (text || input).trim();
    if (!q || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: q }]);
    setLoading(true);
    let reply;
    try {
      reply = await askAI(q, history.current, user);
      history.current = [...history.current, { role: 'user', content: q }, { role: 'model', content: reply }];
    } catch {
      reply = 'The assistant could not be reached. Try again in a moment.';
    }
    setMessages((m) => [...m, { role: 'assistant', content: reply }]);
    setLoading(false);
  };

  return (
    <section className={cn('surface flex flex-col p-5 sm:p-6', className)} aria-label="K-DuraCare assistant">
      <div className="flex items-center gap-4">
        <ThinkingOrb state={loading ? 'searching' : 'composing'} size={64} />
        <div><h2 className="text-xl font-semibold tracking-tight">Ask about the hospital</h2><p className="text-sm text-ink-2">Staffing, attendance, leave, payroll or camera alerts. Check answers before acting on them.</p></div>
      </div>

      {messages.length > 0 && (
        <div ref={log} role="log" aria-live="polite" className="custom-scrollbar mt-5 max-h-96 space-y-3 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div key={i} className={cn('animate-fade-in w-fit max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed', m.role === 'user' ? 'ml-auto rounded-br-lg bg-accent text-on-accent' : 'rounded-bl-lg bg-well-2')}><RichText>{m.content}</RichText></div>
          ))}
          {loading && <p className="px-2 text-sm text-ink-2">Looking through today’s records…</p>}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="relative mt-5">
        <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Your question" placeholder="What do you want to know?" className="input-field min-h-14 rounded-full pl-6 pr-16 text-base" />
        <button type="submit" aria-label="Send" disabled={loading || !input.trim()} className="btn-primary absolute right-1.5 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full p-0"><ArrowUp className="h-5 w-5" aria-hidden /></button>
      </form>
      {messages.length < 3 && (
        <div className="mt-3 flex flex-wrap gap-2">{QUICK.map((q) => <button key={q} type="button" onClick={() => send(q)} disabled={loading} className="min-h-10 rounded-full bg-well px-4 text-sm text-ink-2 transition-colors hover:bg-well-2 hover:text-ink">{q}</button>)}</div>
      )}
    </section>
  );
}
