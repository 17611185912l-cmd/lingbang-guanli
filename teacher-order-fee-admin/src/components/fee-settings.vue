<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  ElAlert, ElButton, ElDialog, ElDrawer, ElForm, ElFormItem, ElInput, ElInputNumber,
  ElMessage, ElRadio, ElRadioGroup, ElSkeleton, ElSpace, ElTable, ElTableColumn, ElTag,
} from 'element-plus'
import { Document } from '@element-plus/icons-vue'
import 'element-plus/theme-chalk/el-alert.css'
import 'element-plus/theme-chalk/el-dialog.css'
import 'element-plus/theme-chalk/el-drawer.css'
import 'element-plus/theme-chalk/el-form.css'
import 'element-plus/theme-chalk/el-form-item.css'
import 'element-plus/theme-chalk/el-input.css'
import 'element-plus/theme-chalk/el-input-number.css'
import 'element-plus/theme-chalk/el-overlay.css'
import 'element-plus/theme-chalk/el-radio.css'
import 'element-plus/theme-chalk/el-radio-group.css'
import 'element-plus/theme-chalk/el-skeleton.css'
import 'element-plus/theme-chalk/el-skeleton-item.css'
import 'element-plus/theme-chalk/el-space.css'
import 'element-plus/theme-chalk/el-tag.css'
import 'element-plus/theme-chalk/el-table.css'
import 'element-plus/theme-chalk/el-table-column.css'
import {
  formatAmount, isValidAmount, loadFeeStore, modeLabels, ruleText, savedRule, saveDisplayCopy, saveFeeStore, teacherTypes,
  type FeeDraft, type FeeRule, type FeeStore,
} from '../data'
import type { GuideContext } from '../spec/types'

const impact = '保存后，新生成的接单支付单按新规则计费。已生成的支付单在有效期内按原价支付。'
const store = ref<FeeStore>()
const draft = ref<FeeDraft>()
const pending = ref<FeeRule>()
const loading = ref(true)
const temporary = ref(false)
const saving = ref(false)
const error = ref('')
const saveError = ref('')
const submitted = ref(false)
const confirmOpen = ref(false)
const historyOpen = ref(false)
const copyDraft = ref('')
const copyError = ref('')
const copySaving = ref(false)
const copyFocused = ref(false)
const copyChanged = computed(() => !!store.value && copyDraft.value !== store.value.displayCopy)
const busy = computed(() => saving.value || copySaving.value)

const fixedFeesChanged = computed(() => {
  if (!draft.value || !store.value) return false
  const { fixedFees } = draft.value
  const current = store.value.current.fixedFees
  return teacherTypes.some(({ id }) => fixedFees[id] !== current[id])
})

const changed = computed(() => {
  if (!draft.value || !store.value) return false
  const { current } = store.value
  return draft.value.mode !== current.mode || (draft.value.mode === 'multiplier'
    ? draft.value.multiplier !== current.multiplier
    : fixedFeesChanged.value)
})

const dirty = computed(() => changed.value || fixedFeesChanged.value || draft.value?.multiplier !== store.value?.current.multiplier)

const guideContext = computed<GuideContext>(() => {
  if (loading.value) return { topic: 'loading' }
  if (error.value) return { topic: 'loadError', detail: error.value }
  if (confirmOpen.value) return { topic: 'save', detail: saveError.value || (saving.value ? '正在保存本次收费设置。' : '核对修改前后规则，返回可继续编辑。') }
  if (historyOpen.value) return { topic: 'history', detail: store.value?.changes.length ? '按最近保存时间倒序显示。' : '当前暂无修改记录。' }
  if (copyFocused.value) return { topic: 'copy', detail: copyError.value || (copySaving.value ? '正在保存展示文案。' : undefined) }
  return { topic: draft.value?.mode === 'fixed' ? 'fixed' : 'multiplier', detail: temporary.value ? '预览中的配置在当前页面临时保存。' : undefined }
})

function reset() {
  if (!store.value) return
  draft.value = { ...store.value.current, fixedFees: { ...store.value.current.fixedFees } }
  submitted.value = false
  saveError.value = ''
}

function resetCopy() {
  copyDraft.value = store.value?.displayCopy ?? ''
  copyError.value = ''
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const snapshot = await loadFeeStore()
    store.value = snapshot.store
    temporary.value = snapshot.temporary
    reset()
    resetCopy()
  } catch {
    error.value = '读取收费设置失败，请重试。'
  } finally {
    loading.value = false
  }
}

function refresh() {
  if (loading.value || busy.value) return
  if (dirty.value || copyChanged.value) {
    ElMessage.info('请先保存或取消当前修改。')
    return
  }
  void load()
}

function review() {
  if (!draft.value || !store.value || !changed.value || busy.value || confirmOpen.value) return
  submitted.value = true
  try {
    const next = savedRule(draft.value, store.value.current)
    pending.value = next
    saveError.value = ''
    confirmOpen.value = true
  } catch (cause) {
    ElMessage.warning(cause instanceof Error ? cause.message : '请检查收费设置。')
  }
}

async function save() {
  if (busy.value || !store.value || !pending.value) return
  saving.value = true
  saveError.value = ''
  try {
    const snapshot = await saveFeeStore(store.value, pending.value)
    store.value = snapshot.store
    temporary.value = snapshot.temporary
    reset()
    confirmOpen.value = false
    ElMessage.success(snapshot.temporary ? '收费设置已临时保存。' : '收费设置已保存。')
  } catch (cause) {
    saveError.value = cause instanceof Error ? cause.message : '保存失败，请重试。'
  } finally {
    saving.value = false
  }
}

async function saveCopy() {
  if (!store.value || !copyChanged.value || busy.value) return
  copySaving.value = true
  copyError.value = ''
  try {
    const snapshot = await saveDisplayCopy(store.value, copyDraft.value)
    store.value = snapshot.store
    temporary.value = snapshot.temporary
    resetCopy()
    ElMessage.success(snapshot.temporary ? '展示文案已临时保存。' : '展示文案已保存。')
  } catch (cause) {
    copyError.value = cause instanceof Error ? cause.message : '保存失败，请重试。'
  } finally {
    copySaving.value = false
  }
}

const dateLabel = (at: string) => new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23',
}).format(new Date(at)).replaceAll('/', '-')

onMounted(load)
defineExpose({ refresh, guideContext })
</script>

<template>
  <div class="order-fee-page">
    <el-skeleton v-if="loading" :rows="4" animated class="panel skeleton" />
    <el-alert v-else-if="error" :title="error" type="error" :closable="false" show-icon>
      <el-button link @click="load">重新加载</el-button>
    </el-alert>

    <template v-else-if="store && draft">
      <el-alert v-if="temporary" title="当前预览仅临时保存，浏览器刷新后恢复默认设置。"
        type="info" :closable="false" show-icon class="mb16" />
      <el-form label-width="138px" class="configuration-form" novalidate @submit.prevent="review" @focusin="copyFocused = false">
        <section class="panel" aria-labelledby="fee-heading">
          <div class="panel-heading">
            <div class="order-fee-heading">
              <h2 id="fee-heading">老师接单收费配置</h2>
              <el-tag type="success">生效中</el-tag>
            </div>
            <el-button :icon="Document" @click="historyOpen = true">修改记录</el-button>
          </div>

          <div class="form-body">
            <el-form-item label="当前生效规则">
              <span class="current-fee-rule">{{ ruleText(store.current) }}</span>
            </el-form-item>

            <el-form-item label="计费模式" required>
              <el-radio-group v-model="draft.mode" aria-label="计费模式">
                <el-radio value="multiplier">{{ modeLabels.multiplier }}</el-radio>
                <el-radio value="fixed">{{ modeLabels.fixed }}</el-radio>
              </el-radio-group>
            </el-form-item>

            <el-form-item v-if="draft.mode === 'multiplier'" label="收费倍数" required
              :error="submitted && !isValidAmount(draft.multiplier) ? '请输入大于 0 的倍数' : ''">
              <el-input-number v-model="draft.multiplier" :min="0" :precision="2" :step="0.01"
                :controls="false" aria-label="收费倍数" placeholder="请输入倍数" />
              <span class="unit">倍</span>
              <p class="field-hint">接单费 = 需求课时费计费基数 × 收费倍数</p>
            </el-form-item>

            <template v-else>
              <el-form-item v-for="teacher in teacherTypes" :key="teacher.id" :label="teacher.name" required
                :error="submitted && !isValidAmount(draft.fixedFees[teacher.id]) ? '请输入大于 0 的金额' : ''">
                <el-input-number v-model="draft.fixedFees[teacher.id]" :min="0" :precision="2" :step="0.01"
                  :controls="false" :aria-label="teacher.name + '接单费'" placeholder="请输入金额" />
                <span class="unit">元 / 次</span>
              </el-form-item>
            </template>

            <el-form-item label="计费示例">
              <div class="fee-example">
                <template v-if="draft.mode === 'multiplier'">
                  <span v-if="isValidAmount(draft.multiplier)">
                    课时费计费基数 100 元 × {{ formatAmount(draft.multiplier) }} 倍，接单应收
                    <strong>¥{{ formatAmount(100 * draft.multiplier) }}</strong>
                  </span>
                  <span v-else class="muted">填写收费倍数后显示接单应收金额</span>
                </template>
                <template v-else>
                  <span v-for="teacher in teacherTypes" :key="teacher.id">
                    {{ teacher.name }}
                    <strong v-if="isValidAmount(draft.fixedFees[teacher.id])">¥{{ formatAmount(draft.fixedFees[teacher.id]!) }}</strong>
                    <span v-else class="muted">待填写</span>
                  </span>
                  <p class="field-hint">按接单老师审核生效的类型取价。</p>
                </template>
              </div>
            </el-form-item>
            <el-alert :title="impact" type="info" :closable="false" show-icon />
          </div>
        </section>

        <div class="save-bar order-fee-actions">
          <span v-if="dirty" role="status">有未保存的修改</span>
          <el-space>
            <el-button :disabled="!dirty || saving" @click="reset">取消修改</el-button>
            <el-button type="primary" :disabled="!changed || copySaving" :loading="saving" @click="review">保存</el-button>
          </el-space>
        </div>
      </el-form>

      <el-form label-width="138px" class="configuration-form display-copy-form" novalidate
        @submit.prevent="saveCopy" @focusin="copyFocused = true">
        <section class="panel" aria-labelledby="display-copy-heading">
          <div class="panel-heading"><h2 id="display-copy-heading">文案设置</h2></div>
          <div class="form-body">
            <el-form-item label="小程序展示文案" :error="copyError">
              <el-input v-model="copyDraft" type="textarea" :rows="3" aria-label="小程序展示文案"
                placeholder="请输入小程序展示文案" :disabled="copySaving" @input="copyError = ''" />
            </el-form-item>
          </div>
        </section>
        <div class="save-bar order-fee-actions">
          <el-space>
            <el-button :disabled="!copyChanged || copySaving" @click="resetCopy">取消修改</el-button>
            <el-button type="primary" :disabled="!copyChanged || saving" :loading="copySaving" @click="saveCopy">保存文案</el-button>
          </el-space>
        </div>
      </el-form>

      <el-dialog v-model="confirmOpen" title="确认保存收费设置" width="min(500px, calc(100% - 32px))"
        :show-close="!saving" :close-on-press-escape="!saving" :close-on-click-modal="false" append-to-body>
        <dl v-if="pending" class="review-changes">
          <div><dt>当前规则</dt><dd>{{ ruleText(store.current) }}</dd></div>
          <div><dt>保存后</dt><dd>{{ ruleText(pending) }}</dd></div>
        </dl>
        <el-alert :title="impact" type="info" :closable="false" show-icon />
        <el-alert v-if="saveError" :title="saveError" type="error" :closable="false" show-icon class="mt16" />
        <template #footer>
          <el-button :disabled="saving" @click="confirmOpen = false">返回修改</el-button>
          <el-button type="primary" :loading="saving" @click="save">确认保存</el-button>
        </template>
      </el-dialog>

      <el-drawer v-model="historyOpen" title="收费设置修改记录" size="min(720px, 100%)" append-to-body>
        <el-table :data="store.changes" border empty-text="暂无修改记录">
          <el-table-column label="修改时间" width="170">
            <template #default="{ row }">{{ dateLabel(row.at) }}</template>
          </el-table-column>
          <el-table-column label="修改前" min-width="160">
            <template #default="{ row }">{{ ruleText(row.before) }}</template>
          </el-table-column>
          <el-table-column label="修改后" min-width="160">
            <template #default="{ row }">{{ ruleText(row.after) }}</template>
          </el-table-column>
        </el-table>
      </el-drawer>
    </template>
  </div>
</template>
