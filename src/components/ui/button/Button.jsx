import { cn } from '@/utils';

const VARIANTS = { primary: 'btn-primary', outline: 'btn-secondary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger', success: 'btn-success' };
const SIZES = { sm: 'btn-sm', md: '', lg: 'min-h-12 px-6 text-base' };

export default function Button({ children, size = 'md', variant = 'primary', startIcon, endIcon, className = '', type = 'button', ...props }) {
  return (
    <button type={type} className={cn(VARIANTS[variant] || VARIANTS.primary, SIZES[size], className)} {...props}>
      {startIcon && <span className="shrink-0">{startIcon}</span>}
      {children}
      {endIcon && <span className="shrink-0">{endIcon}</span>}
    </button>
  );
}
