import Art from '../components/Art'
import { FogReport, EditPlan, Replay } from '../components/PlanTools'
import { useEffect, useRef, useState } from 'react'
import { CarFront, Check, Clock3, RotateCcw, UsersRound, X } from 'lucide-react'
import { api } from '../api'
import { usePolling } from '../hooks/usePolling'
import { formatDate } from '../format'
import {
  ErrorMessage,
  LoadingState,
  SuccessMessage,
} from '../components/Feedback'
import PlanComparison from '../components/PlanComparison'

export default function CoordinatorPage() {
  const { data: board, error, loading, refresh } = usePolling(api.board)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const [applying, setApplying] = useState(null)
  const [success, setSuccess] = useState('')
  const [unsavedPlanEdits, setUnsavedPlanEdits] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const cancelButton = useRef(null)
  const resetButton = useRef(null)
  const applied = !!applying && board?.currentPlan.id === applying
  const superseded =
    !!applying && !!board && !applied && board.pendingPlan?.id !== applying
  const activeApproval = applying && !applied && !superseded ? applying : null
  const approvalError = superseded
    ? new Error(
        'That proposal changed before it was applied. Review the latest proposal before approving again.',
      )
    : null
  useEffect(() => {
    if (!confirmReset) return
    cancelButton.current?.focus()
    const close = (event) => {
      if (event.key === 'Escape' && !busy) {
        setConfirmReset(false)
        resetButton.current?.focus()
      }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [confirmReset, busy])
  async function approve() {
    setBusy(true)
    setProblem(null)
    setSuccess('')
    const proposalId = board.pendingPlan.id
    try {
      await api.approve(proposalId)
      setApplying(proposalId)
      await refresh()
    } catch (error) {
      setProblem(error)
      if (error.status === 409) await refresh()
    } finally {
      setBusy(false)
    }
  }
  async function reset() {
    setBusy(true)
    setProblem(null)
    setSuccess('')
    try {
      await api.reset()
      setApplying(null)
      setConfirmReset(false)
      setSuccess(
        'Demo reset. The original guest list and pickup schedule are restored.',
      )
      await refresh()
      resetButton.current?.focus()
    } catch (error) {
      setProblem(error)
      if (error.status === 409) await refresh()
    } finally {
      setBusy(false)
    }
  }
  const accounted = board
    ? new Set([
        ...board.currentPlan.trips.flatMap((t) => t.guestIds),
        ...board.currentPlan.cabGuestIds,
      ]).size
    : 0
  return (
    <main id="main" className="page coordinator-page">
      <div className="page-heading">
        <Art
          name="bulbs"
          className={board?.pendingPlan ? 'warm bulbs' : 'bulbs'}
        />
        <div>
          <p className="eyebrow">COORDINATOR</p>
          <h1>Keep everyone moving.</h1>
          <p className="muted">
            {activeApproval
              ? 'Applying the plan…'
              : board?.pendingPlan
                ? 'A new plan is waiting for your approval'
                : 'No changes waiting'}
          </p>
        </div>
        <button
          className="button secondary reset-button"
          ref={resetButton}
          disabled={busy || !!activeApproval}
          onClick={() => setConfirmReset(true)}
        >
          <RotateCcw size={16} />
          Reset demo
        </button>
      </div>
      <ErrorMessage error={error} onRetry={refresh} />
      <ErrorMessage error={problem || approvalError} />
      {applied && (
        <div className="petals" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 37) % 100) + '%',
                animationDelay: (i % 5) * 0.09 + 's',
              }}
            />
          ))}
        </div>
      )}
      {applied && (
        <SuccessMessage>
          Pickup plan applied. Drivers now have the updated jobs.
        </SuccessMessage>
      )}
      {success && <SuccessMessage>{success}</SuccessMessage>}
      {activeApproval && (
        <div className="feedback applying" role="status">
          <Clock3 size={19} />
          <p>
            Applying approved plan… Drivers keep their current jobs until the
            update is confirmed.
          </p>
        </div>
      )}
      {loading && <LoadingState />}
      {board && (
        <>
          <div className="board-summary">
            <div className="summary-main">
              <UsersRound size={20} />
              <strong>
                {accounted}
                <span> / {board.guests.length}</span>
              </strong>
              <span>guests accounted for</span>
            </div>
            <div>
              <CarFront size={18} />
              <strong>{board.cars.length}</strong>
              <span>cars</span>
            </div>
            <div>
              <Check size={18} />
              <strong>
                {
                  board.currentPlan.trips.filter((t) => t.status === 'started')
                    .length
                }
              </strong>
              <span>trips started</span>
            </div>
            <span className="summary-date">
              {board.guests[0]
                ? formatDate(board.guests[0].scheduledArrival)
                : 'Wedding pickups'}
              <small>All times in IST</small>
            </span>
          </div>
          <FogReport board={board} />
          <h2>Old plan and new plan</h2>
          {board.pendingPlan && (
            <EditPlan
              key={board.pendingPlan.id}
              board={board}
              refresh={refresh}
              onError={setProblem}
              onDirtyChange={setUnsavedPlanEdits}
            />
          )}
          <PlanComparison
            key={`comparison-${board.pendingPlan?.id ?? 'no-proposal'}`}
            board={board}
            applying={activeApproval}
            busy={busy}
            unsavedEdits={unsavedPlanEdits}
            onApprove={approve}
          />
          <Replay
            board={board}
            refresh={refresh}
            onError={setProblem}
            onReset={() => setConfirmReset(true)}
          />
          <p>No login. Anyone with this link can approve a plan.</p>
        </>
      )}
      {confirmReset && (
        <div className="modal-backdrop">
          <section
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-heading"
            onKeyDown={(event) => {
              if (event.key === 'Tab') {
                const buttons = [
                  ...event.currentTarget.querySelectorAll(
                    'button:not(:disabled)',
                  ),
                ]
                if (event.shiftKey && document.activeElement === buttons[0]) {
                  event.preventDefault()
                  buttons.at(-1)?.focus()
                } else if (
                  !event.shiftKey &&
                  document.activeElement === buttons.at(-1)
                ) {
                  event.preventDefault()
                  buttons[0]?.focus()
                }
              }
            }}
          >
            <RotateCcw size={24} />
            <h2 id="reset-heading">Start the demo again?</h2>
            <p>
              This clears reported delays, proposals and started trips, and
              restores the original pickup schedule.
            </p>
            <ErrorMessage error={problem} />
            <div className="dialog-actions">
              <button
                ref={cancelButton}
                className="button secondary"
                disabled={busy}
                onClick={() => {
                  setConfirmReset(false)
                  resetButton.current?.focus()
                }}
              >
                <X size={16} />
                Keep this plan
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={reset}
              >
                {busy ? 'Resetting…' : 'Reset demo'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
