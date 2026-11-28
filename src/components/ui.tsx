import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { AlertTriangle, Info, Loader2, X } from 'lucide-react';

export function Card({
  title,
  icon,
  action,
  children,
  className = '',
  hint,
}: {
  title?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || action) && (
        <header className="card-head">
          <div>
            {title && (
              <div className="card-title">
                {icon}
                {title}
              </div>
            )}
            {hint && <div className="card-hint">{hint}</div>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'cyan' | 'orange' | 'ghost' | 'danger' | 'plain';
  loading?: boolean;
  block?: boolean;
  size?: 'sm' | 'md';
  icon?: ReactNode;
};

export function Button({
  variant = 'ghost',
  loading = false,
  block = false,
  size = 'md',
  icon,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  const variantClass = variant === 'plain' ? '' : `btn-${variant}`;
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={`btn ${variantClass} ${size === 'sm' ? 'btn-sm' : ''} ${block ? 'btn-block' : ''} ${className}`.trim()}
    >
      {loading ? <Loader2 size={16} className="spin" /> : icon}
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error ? <span style={{ color: '#FFB4C1', fontSize: 12 }}>{error}</span> : null}
      {!error && hint ? <span className="form-note">{hint}</span> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props;
  return <input {...rest} className={`input ${className}`.trim()} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = '', ...rest } = props;
  return <select {...rest} className={`select ${className}`.trim()} />;
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: ReactNode;
  accent?: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-label" style={accent ? { color: accent } : undefined}>
        {icon}
        {label}
      </div>
      <div className="stat-value" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function Badge({
  children,
  tone = 'muted',
}: {
  children: ReactNode;
  tone?: 'muted' | 'cyan' | 'orange' | 'success' | 'danger' | 'vip';
}) {
  return <span className={`badge ${tone === 'muted' ? '' : `badge-${tone}`}`.trim()}>{children}</span>;
}

export function Progress({ value }: { value: number }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="progress" role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-bar" style={{ width: `${safe}%` }} />
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <header className="modal-head">
          <div className="modal-title">{title}</div>
          <button type="button" className="modal-close" aria-label="Fermer" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({
  icon,
  title,
  text,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
}) {
  return (
    <div className="empty">
      {icon}
      <strong style={{ color: '#E6F4FF', fontSize: 14 }}>{title}</strong>
      {text && <span style={{ fontSize: 12.5 }}>{text}</span>}
    </div>
  );
}

export function Notice({
  children,
  tone = 'warning',
}: {
  children: ReactNode;
  tone?: 'warning' | 'info';
}) {
  return (
    <div className={`notice ${tone === 'info' ? 'info' : ''}`.trim()}>
      {tone === 'info' ? <Info size={15} /> : <AlertTriangle size={15} />}
      <span>{children}</span>
    </div>
  );
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="empty" role="status">
      <Loader2 size={22} className="spin" color="#00D9F5" />
      <span style={{ fontSize: 12.5 }}>{label}</span>
    </div>
  );
}
