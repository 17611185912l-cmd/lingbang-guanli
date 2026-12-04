<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  ElButton, ElDropdown, ElDropdownItem, ElDropdownMenu, ElInput, ElOption, ElPagination,
  ElRadioButton, ElRadioGroup, ElSelect, ElTabPane, ElTable, ElTableColumn, ElTabs,
} from 'element-plus'
import { Close, Download } from '@element-plus/icons-vue'
import 'element-plus/theme-chalk/el-dropdown.css'
import 'element-plus/theme-chalk/el-dropdown-item.css'
import 'element-plus/theme-chalk/el-dropdown-menu.css'
import 'element-plus/theme-chalk/el-option.css'
import 'element-plus/theme-chalk/el-pagination.css'
import 'element-plus/theme-chalk/el-radio-button.css'
import 'element-plus/theme-chalk/el-select.css'
import 'element-plus/theme-chalk/el-tabs.css'
import fullMarkdown from '../../docs/原型开发与测试说明.md?raw'
import requirementsMarkdown from '../../docs/需求列表.md?raw'
import casesMarkdown from '../../docs/测试用例基线.md?raw'
import fullHtml from '../../docs/原型开发与测试说明.html?raw'
import SpecContent from './spec-content.vue'
import { spec, type GuideContext, type GuideTab, type GuideTopicConfig, type SpecRequirement, type SpecSection } from '../spec/types'

const open = defineModel<boolean>({ required: true })
const tab = defineModel<GuideTab>('tab', { required: true })
const props = defineProps<{ context: GuideContext }>()
const scrollEl = ref<HTMLElement>()
const view = ref<'actions' | 'fields' | 'rules' | 'cases'>('actions')
const query = ref('')
const module = ref('')
const status = ref('')
const page = ref(1)
const pageSize = 10
const selected = ref<SpecRequirement>()
const chapter = ref('overview')
const sectionsById = new Map(spec.sections.map(section => [section.id, section]))

const currentTopic = computed<GuideTopicConfig>(() => spec.topics[props.context.topic])
const sections = computed(() => currentTopic.value.sectionIds
  .map(id => sectionsById.get(id))
  .filter((section): section is SpecSection => Boolean(section))
  .map(section => {
    const entries = currentTopic.value.actionEntries?.[section.id]
    return entries ? { ...section, actions: section.actions.filter(action => entries.includes(action.entry)) } : section
  }))

const requirements = spec.sections.flatMap(section => section.requirements.map(requirement => ({
  ...requirement,
  sectionTitle: section.title,
  module: section.module,
  moduleName: section.moduleName,
})))
const modules = [...new Map(spec.sections.map(section => [section.module, section.moduleName]))]
const states = [...new Set(requirements.map(requirement => requirement.status))]
const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return requirements.filter(requirement => (
    (!module.value || requirement.module === module.value)
    && (!status.value || requirement.status === status.value)
    && [requirement.id, requirement.title, requirement.description, requirement.sectionTitle]
      .some(text => text.toLowerCase().includes(keyword))
  ))
})
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const selectedCases = computed(() => {
  const caseIds = selected.value?.caseIds ?? []
  return spec.sections.flatMap(section => section.cases).filter(testCase => caseIds.includes(testCase.id))
})
const selectedSection = computed(() => spec.sections.find(section => section.requirements.some(requirement => requirement.id === selected.value?.id)))
const fullSection = computed(() => sectionsById.get(chapter.value))

function resetFilters() {
  query.value = ''
  module.value = ''
  status.value = ''
  page.value = 1
  selected.value = undefined
}

function chooseRequirement(row: SpecRequirement) {
  selected.value = row
  scrollToTop()
}

function scrollToTop() {
  void nextTick(() => scrollEl.value?.scrollTo({ top: 0 }))
}

function showFull(sectionId = sections.value[0]?.id ?? 'overview') {
  chapter.value = sectionId
  tab.value = 'full'
}

watch([query, module, status], () => {
  page.value = 1
  selected.value = undefined
})
watch(tab, scrollToTop)
watch(() => props.context.topic, () => {
  if (tab.value === 'current') scrollToTop()
})
watch(open, value => {
  document.body.classList.toggle('operation-guide-open', value)
  if (value && tab.value === 'current') view.value = 'actions'
}, { immediate: true })
onBeforeUnmount(() => document.body.classList.remove('operation-guide-open'))

const downloads = {
  full: { name: '原型开发与测试说明.md', content: fullMarkdown, type: 'text/markdown;charset=utf-8' },
  requirements: { name: '需求列表.md', content: requirementsMarkdown, type: 'text/markdown;charset=utf-8' },
  cases: { name: '测试用例基线.md', content: casesMarkdown, type: 'text/markdown;charset=utf-8' },
  html: { name: '原型开发与测试说明.html', content: fullHtml, type: 'text/html;charset=utf-8' },
}

function download(kind: keyof typeof downloads) {
  const file = downloads[kind]
  if (!file) return
  const url = URL.createObjectURL(new Blob([file.content], { type: file.type }))
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>
<template>
 <Teleport to="body">
 <aside v-if="open" class="prototype-guide" aria-label="原型开发与测试说明" data-testid="prototype-guide">
  <header class="guide-heading"><div><strong>开发与测试说明</strong><small>{{spec.updated}} · {{requirements.length}}项需求</small></div><el-button :icon="Close" text circle aria-label="收起原型说明" @click="open=false"/></header>
  <div class="guide-current" aria-live="polite"><b>{{currentTopic.title}}</b><p v-if="context.detail">{{context.detail}}</p></div>
  <el-tabs v-model="tab" class="guide-tabs"><el-tab-pane label="当前页面" name="current"/><el-tab-pane label="需求列表" name="requirements"/><el-tab-pane label="完整说明" name="full"/></el-tabs>
  <div ref="scrollEl" class="guide-scroll">
   <template v-if="tab==='current'">
    <p class="guide-hint">说明随收费模式与弹窗切换。测试页签提供操作步骤和预期结果。</p>
    <el-radio-group v-model="view" size="small" aria-label="说明内容分类" class="guide-view-switch"><el-radio-button value="actions">操作</el-radio-button><el-radio-button value="fields">字段</el-radio-button><el-radio-button value="rules">规则</el-radio-button><el-radio-button value="cases">测试</el-radio-button></el-radio-group>
    <spec-content :sections="sections" :mode="view"/>
    <el-button link type="primary" @click="showFull()">查看本场景完整说明</el-button>
   </template>
   <template v-else-if="tab==='requirements'">
    <template v-if="!selected">
    <div class="guide-query"><el-input v-model="query" aria-label="搜索需求" placeholder="需求编号、名称或规则关键词" clearable/><div><el-select v-model="module" aria-label="需求模块" placeholder="全部模块" clearable><el-option v-for="[id,name] in modules" :key="id" :label="name" :value="id"/></el-select><el-select v-model="status" aria-label="需求实现范围" placeholder="全部范围" clearable><el-option v-for="item in states" :key="item" :label="item" :value="item"/></el-select></div><el-button size="small" @click="resetFilters">重置需求筛选</el-button><span>共 {{filtered.length}} / {{requirements.length}} 项</span></div>
    <el-table :data="rows" border size="small" empty-text="没有匹配需求" @row-click="chooseRequirement"><el-table-column label="需求 / 编号" min-width="180"><template #default="{row}"><el-button type="primary" link class="requirement-title" @click.stop="chooseRequirement(row)">{{row.title}}</el-button><code>{{row.id}}</code><small>{{row.moduleName}} · {{row.sectionTitle}}</small></template></el-table-column><el-table-column label="范围" width="98"><template #default="{row}"><span>{{row.status}}</span></template></el-table-column></el-table>
    <el-pagination v-model:current-page="page" :page-size="pageSize" size="small" :total="filtered.length" layout="prev, pager, next"/>
    </template>
    <section v-else class="requirement-detail" aria-label="选中需求详情"><el-button size="small" @click="selected=undefined">返回需求列表</el-button><h3>{{selected.title}}</h3><code>{{selected.id}}</code><p>{{selected.status}} · {{selected.description}}</p><el-button v-if="selectedSection" link type="primary" @click="showFull(selectedSection.id)">查看所属章节完整说明</el-button><h4>验收标准</h4><ul><li v-for="item in selected.acceptance" :key="item">{{item}}</li></ul><article v-for="c in selectedCases" :key="c.id" class="spec-entry"><h4>{{c.id}} {{c.title}}</h4><p><b>前置条件 </b>{{c.preconditions}}</p><ol><li v-for="step in c.steps" :key="step">{{step}}</li></ol><p><b>预期</b></p><ul><li v-for="item in c.expected" :key="item">{{item}}</li></ul></article></section>
   </template>
   <template v-else>
    <el-select v-model="chapter" aria-label="完整说明章节" filterable class="guide-chapters"><el-option v-for="s in spec.sections" :key="s.id" :value="s.id" :label="s.moduleName+' / '+s.title"/></el-select>
    <spec-content v-if="fullSection" :sections="[fullSection]" mode="all"/>
   </template>
  </div>
  <footer class="guide-downloads"><el-dropdown trigger="click" @command="download"><el-button size="small" :icon="Download">下载文档</el-button><template #dropdown><el-dropdown-menu><el-dropdown-item command="full">完整开发与测试说明 MD</el-dropdown-item><el-dropdown-item command="requirements">需求列表 MD</el-dropdown-item><el-dropdown-item command="cases">测试用例基线 MD</el-dropdown-item><el-dropdown-item command="html">独立 HTML（可打印）</el-dropdown-item></el-dropdown-menu></template></el-dropdown><span>页面与文档共用规范源</span></footer>
 </aside>
 </Teleport>
</template>
