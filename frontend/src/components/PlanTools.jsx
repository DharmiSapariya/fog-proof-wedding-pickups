import { useEffect, useState } from 'react'
import { api } from '../api'
import { formatTime } from '../format'
import Art from './Art'
export function FogReport({ board }) {
  return (
    <section className="fog-report">
      <Art name="station-fog" />
      <h2>Fog report</h2>
      {[...new Set(board.guests.map((g) => g.trainNumber))].map((t) => {
        const guests = board.guests.filter((g) => g.trainNumber === t),
          g = guests[0]
        return (
          <div key={t}>
            <strong>{t}</strong>
            <time>{formatTime(g.scheduledArrival)}</time>
            <span>
              {g.delayMinutes ? g.delayMinutes + ' min late' : 'On time'}
            </span>
            <small>{guests.length} guests</small>
          </div>
        )
      })}
    </section>
  )
}
export function EditPlan({ board, refresh, onError, onDirtyChange }) {
  const p = board.pendingPlan,
    [draft, setDraft] = useState(null),
    [original, setOriginal] = useState(null),
    [warnings, setWarnings] = useState([]),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false)
  const hasUnsavedChanges =
    !!draft && JSON.stringify(draft) !== JSON.stringify(original)
  const canSave =
    hasUnsavedChanges &&
    draft.trips.every((trip) => /^\d{2}:\d{2}$/.test(trip.pickupAt.slice(11, 16)))
  useEffect(() => {
    onDirtyChange(hasUnsavedChanges)
  }, [hasUnsavedChanges, onDirtyChange])

  async function save(replan) {
    setBusy(true)
    onError(null)
    try {
      const result = replan
        ? await api.replan()
        : await api.editPlan(p.id, {
            trips: draft.trips.map(({ id, carId, pickupAt, guestIds }) => ({
              id,
              carId,
              guestIds,
              pickupAt,
            })),
            cabGuestIds: draft.cabGuestIds,
          })
      setWarnings(result.warnings || [])
      setDraft(null)
      setOriginal(null)
      setConfirm(false)
      await refresh()
    } catch (e) {
      if (e.status === 409) {
        setDraft(null)
        setOriginal(null)
        onError(
          new Error('The plan changed. The latest board has been reloaded.'),
        )
        await refresh()
      } else {
        onError(e)
      }
    } finally {
      setBusy(false)
    }
  }
  function move(id, to) {
    const next = structuredClone(draft)
    next.trips.forEach((t) => {
      t.guestIds = t.guestIds.filter((g) => g !== id)
    })
    next.cabGuestIds = next.cabGuestIds.filter((g) => g !== id)
    if (to === 'cab') next.cabGuestIds.push(id)
    else next.trips.find((t) => t.id === to)?.guestIds.push(id)
    setDraft(next)
  }
  function setPickupTime(id, time) {
    setDraft((current) => ({
      ...current,
      trips: current.trips.map((trip) =>
        trip.id === id
          ? {
              ...trip,
              pickupAt: `${trip.pickupAt.slice(0, 10)}T${time}:00+05:30`,
            }
          : trip,
      ),
    }))
  }
  function startEditing() {
    const copy = structuredClone(p)
    setOriginal(copy)
    setDraft(structuredClone(copy))
  }
  function requestReplan() {
    if (hasUnsavedChanges || p.edited) setConfirm(true)
    else save(true)
  }
  return (
    <section className="edit-panel">
      {p.edited && <strong>Edited proposal · {p.id}</strong>}
      {p.needsReplan && (
        <div className="feedback warning" role="status">
          <p>Delays changed, replan?</p>
          <button
            className="button secondary"
            disabled={busy}
            onClick={requestReplan}
          >
            Replan
          </button>
        </div>
      )}
      {draft ? (
        <>
          <h3>Edit proposal</h3>
          <div className="edit-plan-times">
            {draft.trips.map((trip) => (
              <label key={trip.id}>
                {trip.carId} pickup time
                <input
                  type="time"
                  required
                  value={trip.pickupAt.slice(11, 16)}
                  disabled={busy || trip.status === 'started'}
                  onChange={(event) =>
                    setPickupTime(trip.id, event.target.value)
                  }
                />
              </label>
            ))}
          </div>
          <div className="edit-plan-guests">
            {board.guests.map((g) => {
              const trip = draft.trips.find((t) => t.guestIds.includes(g.id))
              return (
                <label key={g.id}>
                  {g.name}
                  <select
                    disabled={busy || trip?.status === 'started'}
                    value={trip?.id || 'cab'}
                    onChange={(e) => move(g.id, e.target.value)}
                  >
                    {draft.trips.map((t) => {
                      const full =
                        t.guestIds.length >=
                        board.cars.find((c) => c.id === t.carId).seats
                      return (
                        <option
                          key={t.id}
                          value={t.id}
                          disabled={
                            t.id !== trip?.id &&
                            (full || t.status === 'started')
                          }
                        >
                          {t.carId} · {formatTime(t.pickupAt)}{' '}
                          {full ? '· Full' : ''}
                        </option>
                      )
                    })}
                    <option value="cab">Book a cab</option>
                  </select>
                </label>
              )
            })}
          </div>
          <div className="edit-plan-actions">
            <button
              className="button primary"
              disabled={busy || !canSave}
              onClick={() => save(false)}
            >
              {busy ? 'Saving…' : 'Save changes'}
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={requestReplan}
            >
              Replan
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => {
                setDraft(null)
                setOriginal(null)
                setConfirm(false)
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="edit-plan-actions">
          <button className="button secondary" onClick={startEditing}>
            Edit proposal
          </button>
          {!p.needsReplan && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={requestReplan}
            >
              Replan
            </button>
          )}
        </div>
      )}
      {confirm && (
        <div className="replan-confirm" role="group">
          <p>Replanning discards your edits. Continue?</p>
          <button
            className="button primary"
            disabled={busy}
            onClick={() => save(true)}
          >
            Continue
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Keep editing
          </button>
        </div>
      )}
      {!!warnings.length && (
        <div className="feedback warning" role="status">
          <div>
            <strong>Plan warnings</strong>
            <ul>
              {warnings.map((warning, index) => (
                <li key={`${warning}-${index}`}>{warning}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
export function Replay({ board, refresh, onError, onReset }) {
  const [train, setTrain] = useState('DEMOA'),
    [minutes, setMinutes] = useState(60)
  return (
    <details>
      <summary>Demo controls</summary>
      <p>Delays here are simulated.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await api.replay(train, Number(minutes))
            await refresh()
          } catch (err) {
            onError(err)
          }
        }}
      >
        <label>
          Train
          <select value={train} onChange={(e) => setTrain(e.target.value)}>
            {[...new Set(board.guests.map((g) => g.trainNumber))].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Minutes
          <input
            type="number"
            min="1"
            max="600"
            required
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        <button className="button secondary">Replay delay</button>
        <button className="button" type="button" onClick={onReset}>
          Reset demo
        </button>
      </form>
    </details>
  )
}
