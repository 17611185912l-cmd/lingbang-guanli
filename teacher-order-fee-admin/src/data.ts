export const teacherTypes = [
  { id: 'student', name: '大学生' },
  { id: 'professional', name: '专职老师' },
] as const

type TeacherType = typeof teacherTypes[number]['id']
type FeeMode = 'multiplier' | 'fixed'

export type FeeRule = {
  mode: FeeMode
  multiplier: number
  fixedFees: Record<TeacherType, number>
}

export type FeeDraft = {
  mode: FeeMode
  multiplier: number | undefined
  fixedFees: Record<TeacherType, number | undefined>
}

export type FeeStore = {
  current: FeeRule
  changes: { before: FeeRule; after: FeeRule; at: string }[]
  displayCopy: string
}

type FeeSnapshot = { store: FeeStore; temporary: boolean }

const storageKey = 'lingbang.teacher-order-fee.prototype.v1'
const defaultDisplayCopy = [
  '1.人工排课费标准为1个小时的课时费；',
  '2.若授课对接失败，您可在【订单】页面申请退款。',
].join('\n')
let temporaryStore: FeeStore | undefined
let storageBlocked = false

export const modeLabels = { multiplier: '按课时费倍数收取', fixed: '按老师类型收取固定价' }
export const formatAmount = (value: number) => value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
export const ruleText = (rule: FeeRule) => rule.mode === 'multiplier'
  ? `课时费 × ${formatAmount(rule.multiplier)}`
  : teacherTypes.map(({ id, name }) => `${name} ¥${formatAmount(rule.fixedFees[id])}/次`).join('，')

export function isValidAmount(value: number | undefined): value is number {
  return typeof value === 'number' && value > 0 && Number.isSafeInteger(Math.round(value * 100))
}

export function savedRule(draft: FeeDraft, current: FeeRule): FeeRule {
  if (draft.mode === 'multiplier') {
    if (!isValidAmount(draft.multiplier)) throw new Error('请输入大于 0 的收费倍数。')
    return { ...current, mode: 'multiplier', multiplier: draft.multiplier }
  }

  const { student, professional } = draft.fixedFees
  if (!isValidAmount(student) || !isValidAmount(professional)) {
    throw new Error('请为大学生和专职老师填写大于 0 的收费金额。')
  }
  return { ...current, mode: 'fixed', fixedFees: { student, professional } }
}

const delay = () => new Promise<void>(resolve => window.setTimeout(resolve, 180))

function defaultFeeStore(): FeeStore {
  return { current: { mode: 'multiplier', multiplier: 3, fixedFees: { student: 200, professional: 360 } }, changes: [], displayCopy: defaultDisplayCopy }
}

function useTemporaryStorage(cause: unknown) {
  if (!(cause instanceof DOMException) || cause.name !== 'SecurityError') throw cause
  storageBlocked = true
}

function readFeeStore(): { store: FeeStore; storage: Storage | null } {
  if (!storageBlocked) {
    try {
      const storage = window.localStorage
      const serialized = storage.getItem(storageKey)
      if (!serialized) return { storage, store: defaultFeeStore() }
      const saved = JSON.parse(serialized) as Omit<FeeStore, 'displayCopy'> & { displayCopy?: string }
      return { storage, store: { ...saved, displayCopy: saved.displayCopy ?? defaultDisplayCopy } }
    } catch (cause) {
      useTemporaryStorage(cause)
    }
  }
  return { storage: null, store: temporaryStore ?? defaultFeeStore() }
}

export async function loadFeeStore(): Promise<FeeSnapshot> {
  await delay()
  const { store, storage } = readFeeStore()
  return { store, temporary: storage === null }
}

async function updateFeeStore(before: FeeStore, update: (current: FeeStore) => FeeStore): Promise<FeeSnapshot> {
  await delay()
  const { store: current, storage } = readFeeStore()
  if (JSON.stringify(current) !== JSON.stringify(before)) {
    throw new Error('当前配置已更新。请返回并取消当前修改，刷新后重新编辑。')
  }
  const updated = update(current)
  if (storage) {
    try {
      storage.setItem(storageKey, JSON.stringify(updated))
      return { store: updated, temporary: false }
    } catch (cause) {
      useTemporaryStorage(cause)
    }
  }
  temporaryStore = updated
  return { store: updated, temporary: true }
}

export function saveFeeStore(before: FeeStore, next: FeeRule): Promise<FeeSnapshot> {
  return updateFeeStore(before, current => ({
    ...current,
    current: next,
    changes: [{ before: current.current, after: next, at: new Date().toISOString() }, ...current.changes],
  }))
}

export function saveDisplayCopy(before: FeeStore, displayCopy: string): Promise<FeeSnapshot> {
  return updateFeeStore(before, current => ({ ...current, displayCopy }))
}
