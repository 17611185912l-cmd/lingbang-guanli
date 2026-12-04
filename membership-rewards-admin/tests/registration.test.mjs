import test from 'node:test'
import assert from 'node:assert/strict'
import { seedStore } from '../.test-build/data.js'
import { clone, deliver, migrateStore, newActivity, processInvite, processRegistration, stamp, validateActivity } from '../.test-build/model.js'

const templateId = 'VC-INVITE-002'
function registrationActivity(overrides = {}) {
  return {
    ...newActivity('ACT-FIRST-REG'), name: '新用户注册礼', trigger: 'first-register',
    inviterRoles: [], inviteeRoles: ['parent'],
    rewards: [{ kind: 'voucher', enabled: true, target: 1, repeat: false, perUserLimit: 0, templateId, quantity: 2 }],
    ...overrides,
  }
}

function registration(overrides = {}) {
  return {
    id: 'REGISTER-1', at: Date.now(), isNew: true,
    user: { id: 'NEW-REG-1', name: '新人', phone: '', role: 'parent', memberExpiry: null, blocked: false },
    ...overrides,
  }
}

test('首次注册券发给注册人，每张独立留痕，刷新及换事件编号后仍不重复发放', () => {
  const store = seedStore()
  const activity = registrationActivity()
  store.config.activities.push(activity)
  assert.deepEqual(validateActivity(store.config, activity), [])
  const event = registration()
  const before = clone(store.progress)
  const grants = processRegistration(store, event, store.config, 'CFG-REG')
  assert.equal(grants.length, 2)
  assert.equal(new Set(grants.map(grant => grant.key)).size, 2)
  for (const grant of grants) {
    assert.equal(grant.userId, event.user.id)
    assert.equal(grant.source, '注册奖励')
    assert.equal(grant.status, '已发放')
    assert.equal(grant.version, 'CFG-REG')
    assert.equal(grant.expiresAt - grant.issuedAt, 30 * 86400000)
  }
  assert.ok(store.users.some(user => user.id === event.user.id))
  assert.deepEqual(store.progress, before)
  const restored = migrateStore(store).store
  assert.deepEqual(processRegistration(restored, event, restored.config, 'REPLAY'), [])
  assert.deepEqual(processRegistration(restored, {
    ...event, id: 'REGISTER-2', user: { ...event.user, role: 'teacher' },
  }, restored.config, 'REPLAY'), [])
  assert.equal(restored.grants.length, store.grants.length)
  assert.deepEqual(restored.registrations, [{ id: event.id, userId: event.user.id }])
})

test('首次注册活动按成功时间、启停和身份匹配，老用户及不匹配事件不补发', () => {
  const event = registration()
  const at = Math.floor(event.at / 1000) * 1000
  const start = stamp(at)
  const end = stamp(at + 10000)
  const candidates = [
    [registrationActivity({ period: 'range', start, end }), { ...event, at }, 2],
    [registrationActivity({ period: 'range', start, end }), { ...event, at: at + 10000 }, 0],
    [registrationActivity({ period: 'range', start, end }), { ...event, at: at - 1 }, 0],
    [registrationActivity({ enabled: false }), event, 0],
    [registrationActivity({ archived: true }), event, 0],
    [registrationActivity({ inviteeRoles: ['teacher'] }), event, 0],
    [registrationActivity(), { ...event, isNew: false }, 0],
  ]
  for (const [activity, input, expected] of candidates) {
    const store = seedStore()
    store.config.activities = [activity]
    assert.equal(processRegistration(store, input, store.config, store.configId).length, expected)
    if (input.isNew) {
      store.config.activities = [registrationActivity()]
      assert.deepEqual(processRegistration(store, input, store.config, store.configId), [])
    }
  }
  const oldUserStore = seedStore()
  oldUserStore.config.activities = [registrationActivity()]
  assert.deepEqual(processRegistration(oldUserStore, { ...event, user: oldUserStore.users[0] }, oldUserStore.config, 'OLD'), [])
})

test('同一注册事件可分别给新用户和邀请人发券，历史邀请优先级不拦截注册礼', () => {
  const store = seedStore()
  store.config.activities = [registrationActivity(), ...store.config.activities]
  store.config.activitySettings.stacking = 'priority'
  const withInvitation = registration({
    invitation: { inviterId: 'U1001', inviterRole: 'parent', risk: false, failure: 'none' },
  })
  processRegistration(store, withInvitation, store.config, store.configId)
  assert.deepEqual(store.grants.filter(grant => grant.eventId === withInvitation.id).map(grant => [grant.userId, grant.source]), [
    [withInvitation.user.id, '注册奖励'], [withInvitation.user.id, '注册奖励'], ['U1001', '邀请奖励'],
  ])
  assert.ok(store.invites[0].activityResults.every(result => result.activityId !== 'ACT-FIRST-REG'))
  const before = store.grants.length
  processInvite(store, {
    ...withInvitation.invitation, id: withInvitation.id, inviteeId: withInvitation.user.id,
    name: withInvitation.user.name, role: 'parent', at: withInvitation.at, isNew: true,
  }, store.config, 'REPLAY')
  assert.equal(store.grants.length, before)
})

test('注册券额度不足时按原发放单重试，模板变更不覆盖已锁定规则', () => {
  const store = seedStore()
  store.config.activities = [registrationActivity()]
  const template = store.config.vouchers.templates.find(item => item.id === templateId)
  template.totalLimit = store.stock[templateId] + 1
  const grants = processRegistration(store, registration(), store.config, 'CFG-REG')
  assert.deepEqual(grants.map(grant => grant.status), ['已发放', '待发放'])
  template.totalLimit += 1
  template.amount = 9
  template.usage.orderScope = ['会员支付']
  deliver(store, grants[1], Date.now())
  assert.equal(grants[1].status, '已发放')
  assert.equal(grants[1].amount, 2)
  assert.deepEqual(grants[1].usage.orderScope, ['需求单支付'])
  const stock = store.stock[templateId]
  deliver(store, grants[1], Date.now())
  assert.equal(store.stock[templateId], stock)
})

test('首次注册活动阻止未选模板、无匹配身份及邀请累计参数', () => {
  const store = seedStore()
  const activity = registrationActivity()
  const invalid = clone(activity)
  invalid.inviteeRoles = []
  invalid.rewards[0].target = 2
  invalid.rewards[0].repeat = true
  invalid.rewards[0].templateId = ''
  const fields = validateActivity(store.config, invalid).map(issue => issue.field)
  assert.ok(fields.some(field => field.endsWith('参与身份')))
  assert.ok(fields.some(field => field.endsWith('达标条件')))
  assert.ok(fields.some(field => field.endsWith('奖励券模板')))
  store.config.vouchers.templates.find(template => template.id === templateId).enabled = false
  assert.ok(validateActivity(store.config, activity).some(issue => issue.field.endsWith('关联模板')))
})
