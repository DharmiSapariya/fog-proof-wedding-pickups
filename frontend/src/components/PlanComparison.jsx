import { useState } from 'react'
import assets from '../elements.manifest'
import {
  ArrowDown,
  ArrowRight,
  Check,
  GitCompareArrows,
  CarTaxiFront,
} from 'lucide-react'
import { GuestName } from './TripCard'
import TripCard from './TripCard'
import { guestChanges } from '../format'

export function CabAlert({ plan, board, pending = false }) {
  if (!plan.cabGuestIds.length) return null
  return (
    <section
      className="cab-alert"
      aria-label={
        pending ? 'Proposed cab recommendation' : 'Approved cab recommendation'
      }
    >
      <CarTaxiFront size={23} />
      <div>
        <h3>Book a cab</h3>
        <p>
          {pending
            ? 'This proposal recommends a cab for these guests.'
            : 'Arrange a cab for these guests.'}{' '}
          This app does not make bookings.
        </p>
        <ul>
          {plan.cabGuestIds.map((id) => (
            <li key={id}>
              <GuestName guest={board.guests.find((g) => g.id === id)} />
              {pending && !board.currentPlan.cabGuestIds.includes(id) && (
                <span className="change-note">Now needs a cab</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
export default function PlanComparison({ board, applying, busy, onApprove }) {
  const [confirm, setConfirm] = useState(false)
  const changes = board.pendingPlan
    ? board.guests.filter((g) =>
        guestChanges(g.id, board.currentPlan, board.pendingPlan).some(
          (c) => c !== 'Started trip preserved',
        ),
      ).length
    : 0
  const sorted = (plan) =>
    [...plan.trips].sort(
      (a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt),
    )
  return (
    <div className="comparison">
      <section className="schedule-column" aria-labelledby="approved-heading">
        <div className="column-heading">
          <div>
            <p className="eyebrow">ON THE ROAD</p>
            <h2 id="approved-heading">Approved schedule</h2>
          </div>
          <span className="badge">
            <Check size={13} />
            Current
          </span>
        </div>
        <p className="column-intro">The pickups your drivers have now.</p>
        <div className="trip-stack">
          {sorted(board.currentPlan).map((trip) => (
            <TripCard key={trip.id} trip={trip} board={board} />
          ))}
        </div>
        {!board.currentPlan.trips.length && (
          <p className="muted">
            No approved pickups yet. Review a proposal when it is ready.
          </p>
        )}
        <CabAlert plan={board.currentPlan} board={board} />
      </section>
      <section
        className={`schedule-column proposal-column ${board.pendingPlan ? 'has-proposal' : ''}`}
        aria-labelledby="proposal-heading"
      >
        <div className="column-heading">
          <div>
            <p className="eyebrow">A LITTLE REARRANGING</p>
            <h2 id="proposal-heading">
              {board.pendingPlan ? 'Proposed changes' : 'Room for a new plan'}
            </h2>
          </div>
          <GitCompareArrows size={22} />
        </div>
        {board.pendingPlan ? (
          <>
            <p className="column-intro">
              {changes} {changes === 1 ? 'guest has' : 'guests have'} a pickup
              change. Drivers keep their current jobs until approval.
            </p>
            {board.pendingPlan.reasons.length > 0 && (
              <div className="proposal-reasons">
                <h3>Why this plan?</h3>
                <ul>
                  {board.pendingPlan.reasons.map((reason, i) => (
                    <li key={i}>
                      {board.guests.reduce(
                        (text, g) => text.replaceAll(g.id, g.name),
                        reason,
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <CabAlert plan={board.pendingPlan} board={board} pending />
            {board.pendingPlan.needsReplan && (
              <p className="feedback error" role="alert">
                New delay information arrived after this plan was edited. Use
                Replan in the edit panel above, then approve the new plan.
              </p>
            )}
            <div className="approval-area">
              {confirm && (
                <p>
                  Apply this plan to drivers?{' '}
                  <button onClick={() => setConfirm(false)}>Cancel</button>
                </p>
              )}
              <p>
                <ArrowDown size={16} />
                Once applied, drivers will see these pickups.
              </p>
              <button
                className="button primary"
                disabled={busy || !!applying || board.pendingPlan.needsReplan}
                onClick={() =>
                  confirm ? (setConfirm(false), onApprove()) : setConfirm(true)
                }
              >
                {applying
                  ? 'Applying approved plan…'
                  : busy
                    ? 'Sending approval…'
                    : confirm
                      ? 'Yes, approve'
                      : 'Approve plan'}
                <ArrowRight size={18} />
              </button>
            </div>
            <div className="trip-stack">
              {sorted(board.pendingPlan).map((trip) => (
                <TripCard key={trip.id} trip={trip} board={board} proposed />
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="column-intro">
              A new train delay will bring the next proposal here.
            </p>
            <div className="no-proposal">
              <img
                src={assets['vignette'].src}
                width="1200"
                height="800"
                alt="An empty railway platform with tracks disappearing into morning mist"
              />
              <div>
                <span className="section-icon">
                  <GitCompareArrows size={24} />
                </span>
                <h3>No changes to review.</h3>
                <p>
                  When a guest reports a train delay, the proposed pickups will
                  appear here.
                </p>
                <span className="quiet-note">
                  <Check size={15} />
                  Your approved schedule stays in place.
                </span>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
