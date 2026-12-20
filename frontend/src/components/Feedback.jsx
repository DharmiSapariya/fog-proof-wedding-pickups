import { AlertCircle, ArrowRight, Check, RefreshCw } from 'lucide-react'

export function ErrorMessage({ error, onRetry }) {
  if (!error) return null
  return (
    <div className="feedback error" role="alert">
      <AlertCircle size={19} />
      <div>
        <strong>We couldn’t finish that request.</strong>
        <p>{error.message || String(error)}</p>
        {onRetry && (
          <button className="text-button" onClick={onRetry}>
            Try again <ArrowRight size={15} />
          </button>
        )}
      </div>
    </div>
  )
}
export function LoadingState() {
  return (
    <div className="loading-state" role="status">
      <RefreshCw size={20} />
      <span>Loading pickup details…</span>
    </div>
  )
}
export function SuccessMessage({ children }) {
  return (
    <div className="feedback success" role="status">
      <Check size={19} />
      <p>{children}</p>
    </div>
  )
}
export function StatusBadge({ started, children }) {
  return (
    <span className={`badge ${started ? 'success-text' : ''}`}>
      {started && <Check size={12} />}{' '}
      {children || (started ? 'Trip started' : 'Approved')}
    </span>
  )
}
