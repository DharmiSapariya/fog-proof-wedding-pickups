export const formatTime = (value) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value))
export const formatDate = (value) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
  }).format(new Date(value))
export const arrival = (guest) =>
  new Date(
    Date.parse(guest.scheduledArrival) + guest.delayMinutes * 60000,
  ).toISOString()
export function guestChanges(guestId, current, proposed) {
  const before = current.trips.find((t) => t.guestIds.includes(guestId))
  const after = proposed.trips.find((t) => t.guestIds.includes(guestId))
  if (after?.status === 'started') return ['Started trip preserved']
  if (
    proposed.cabGuestIds.includes(guestId) &&
    !current.cabGuestIds.includes(guestId)
  )
    return ['Now needs a cab']
  const changes = []
  if (after && before?.carId !== after.carId)
    changes.push(
      before
        ? `${before.carId} → ${after.carId}`
        : `Assigned to ${after.carId}`,
    )
  if (
    after &&
    before &&
    Date.parse(before.pickupAt) !== Date.parse(after.pickupAt)
  )
    changes.push(
      `${formatTime(before.pickupAt)} → ${formatTime(after.pickupAt)}`,
    )
  if (after && current.cabGuestIds.includes(guestId))
    changes.push('Cab no longer needed')
  return changes
}
