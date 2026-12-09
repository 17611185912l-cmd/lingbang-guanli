import type { RecordTimes, Store } from './model.js'

function comparable(row: RecordTimes) {
  return JSON.stringify(row, (key, value: unknown) => {
    if (key === 'createdAt' || key === 'updatedAt') return undefined
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
  })
}

function updateTimes<T extends RecordTimes>(
  previous: T | undefined, next: T, now: number, createdAt = now,
) {
  if (!previous) {
    next.createdAt = createdAt
    next.updatedAt = now
    return
  }

  if (previous.createdAt === undefined) delete next.createdAt
  else next.createdAt = previous.createdAt
  if (comparable(previous) !== comparable(next)) next.updatedAt = now
  else if (previous.updatedAt === undefined) delete next.updatedAt
  else next.updatedAt = previous.updatedAt
}

function updateRows<T extends RecordTimes>(
  previous: T[] = [], next: T[] = [], getKey: (row: T) => string, now: number,
  getCreatedAt?: (row: T) => number | undefined,
) {
  const byKey = new Map(previous.map(row => [getKey(row), row]))
  for (const row of next) updateTimes(byKey.get(getKey(row)), row, now, getCreatedAt?.(row))
}

export function updateStoreRecordTimes(previous: Store, next: Store, now: number) {
  const before = previous.config
  const after = next.config
  updateRows(before.member.plans, after.member.plans, row => row.id, now)
  updateRows(before.member.benefits, after.member.benefits, row => row.code, now)
  updateRows(before.vouchers?.templates, after.vouchers?.templates, row => row.id, now)
  updateRows(before.activities, after.activities, row => row.id, now)
  const previousActivities = new Map(before.activities?.map(activity => [activity.id, activity]))
  for (const activity of after.activities ?? []) {
    const saved = previousActivities.get(activity.id)
    updateRows(saved?.rewards, activity.rewards, reward => reward.kind, now)
  }

  updateRows(previous.users, next.users, row => row.id, now, row => row.createdAt)
  updateRows(previous.grants, next.grants, row => row.id, now, row => row.createdAt)
  updateRows(previous.invites, next.invites, row => row.id, now, row => row.at)
  const previousInvites = new Map(previous.invites?.map(invite => [invite.id, invite]))
  for (const invite of next.invites ?? []) {
    const saved = previousInvites.get(invite.id)
    updateRows(saved?.activityResults, invite.activityResults, result => result.activityId, now, () => invite.at)
  }
  for (const [key, progress] of Object.entries(next.progress ?? {})) {
    updateTimes(previous.progress?.[key], progress, now)
  }
}
