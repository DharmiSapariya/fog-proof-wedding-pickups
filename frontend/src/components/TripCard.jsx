import {
  ArrowRightLeft,
  CarFront,
  Check,
  Clock3,
  UsersRound,
} from 'lucide-react'
import { formatTime, guestChanges } from '../format'
import { StatusBadge } from './Feedback'

export function GuestName({ guest }) {
  return (
    <span className="guest-name">
      {guest?.name ?? 'Guest unavailable'}
      {guest?.isElder && <span className="elder">Elder</span>}
    </span>
  )
}
export default function TripCard({ trip, board, proposed = false }) {
  const car = board.cars.find((c) => c.id === trip.carId)
  return (
    <article
      className={`trip-card ${trip.status === 'started' ? 'started' : ''}`}
    >
      <div className="trip-top">
        <div className="car-heading">
          <span className="car-icon">
            <CarFront size={20} />
          </span>
          <div>
            <h3>
              {trip.carId}
              <span>{car?.driverName ?? 'Driver unavailable'}</span>
            </h3>
            <small>
              <UsersRound size={12} />
              {trip.guestIds.length} / {car?.seats ?? '—'} seats
            </small>
          </div>
        </div>
        <div className="pickup-time">
          <time dateTime={trip.pickupAt}>{formatTime(trip.pickupAt)}</time>
          <small>Station pickup</small>
        </div>
      </div>
      <ul className="guest-list">
        {trip.guestIds.map((id) => {
          const guest = board.guests.find((g) => g.id === id)
          const changes = proposed
            ? guestChanges(id, board.currentPlan, board.pendingPlan)
            : []
          return (
            <li key={id}>
              <GuestName guest={guest} />
              {changes.length > 0 && (
                <span className="change-note">
                  {trip.status === 'started' ? (
                    <Check size={13} />
                  ) : (
                    <ArrowRightLeft size={13} />
                  )}{' '}
                  {changes.join(' · ')}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <div className="trip-bottom">
        <StatusBadge started={trip.status === 'started'}>
          {trip.status === 'started'
            ? 'Trip started'
            : proposed
              ? 'Awaiting approval'
              : 'Approved'}
        </StatusBadge>
        {trip.status === 'started' && (
          <small>
            <Clock3 size={12} />
            Protected from replanning
          </small>
        )}
      </div>
    </article>
  )
}
