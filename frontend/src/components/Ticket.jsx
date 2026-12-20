import { cn } from '../lib/cn'

const TONES = {
  plain: 'bg-paper',
  changed: 'bg-paper ring-2 ring-marigold',
  cab: 'bg-rose',
  started: 'bg-mist',
}

// Perforated ticket drawn in CSS: half-circle notches by mask, dashed line as a border.
// The stub below the perforation has a fixed height so the line always sits on the split.
export default function Ticket({ tone = 'plain', stub, stubHeight = 64, className, bodyClassName, children }) {
  const hasStub = Boolean(stub)
  return (
    <div
      className={cn('relative flex flex-col rounded-2xl border border-ink/10', TONES[tone], hasStub && 'ticket-mask', className)}
      style={hasStub ? { '--notch-y': `calc(100% - ${stubHeight}px)` } : undefined}
    >
      <div className={cn('flex-1 p-6', bodyClassName)}>{children}</div>
      {hasStub && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-x-5 border-t-2 border-dashed border-ink/25"
            style={{ top: `calc(100% - ${stubHeight}px)` }}
          />
          <div className="flex shrink-0 items-center px-6" style={{ height: stubHeight }}>
            {stub}
          </div>
        </>
      )}
    </div>
  )
}
