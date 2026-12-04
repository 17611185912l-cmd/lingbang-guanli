<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ElAvatar, ElBreadcrumb, ElBreadcrumbItem, ElButton, ElIcon, ElMenu, ElMenuItem,
  ElSubMenu, ElTooltip,
} from 'element-plus'
import { DArrowLeft, DArrowRight, Expand, Fold, Operation, Refresh, Setting } from '@element-plus/icons-vue'
import 'element-plus/theme-chalk/el-avatar.css'
import 'element-plus/theme-chalk/el-breadcrumb.css'
import 'element-plus/theme-chalk/el-breadcrumb-item.css'
import 'element-plus/theme-chalk/el-button.css'
import 'element-plus/theme-chalk/el-icon.css'
import 'element-plus/theme-chalk/el-menu.css'
import 'element-plus/theme-chalk/el-tooltip.css'
import logoMark from '../../membership-rewards-admin/src/assets/logo.svg'
import FeeSettings from './components/fee-settings.vue'
import PrototypeGuide from './components/prototype-guide.vue'
import type { GuideContext, GuideTab } from './spec/types'

const settings = ref<InstanceType<typeof FeeSettings>>()
const collapsed = ref(false)
const guideOpen = ref(false)
const guideTab = ref<GuideTab>('current')
const guideContext = computed<GuideContext>(() => settings.value?.guideContext ?? { topic: 'loading' })

function openGuide(tab: GuideTab) {
  guideTab.value = tab
  guideOpen.value = true
}
</script>

<template>
  <div class="admin-page admin-shell fee-admin" :class="{ collapsed }">
    <aside class="sidebar" aria-label="管理端导航">
      <div class="brand">
        <img :src="logoMark" alt="领榜教育">
        <strong v-if="!collapsed">领榜教育管理系统</strong>
      </div>
      <el-menu default-active="global" :default-openeds="['operation']" :collapse="collapsed" class="side-menu">
        <el-sub-menu index="operation">
          <template #title><el-icon><Setting /></el-icon><span>运营中心</span></template>
          <el-menu-item index="global" aria-current="page">
            <el-icon><Operation /></el-icon><span>支付设置</span>
          </el-menu-item>
        </el-sub-menu>
      </el-menu>
      <el-button class="sidebar-toggle" :icon="collapsed ? DArrowRight : DArrowLeft" text
        :aria-label="collapsed ? '展开侧栏' : '折叠侧栏'" @click="collapsed = !collapsed" />
    </aside>

    <div class="shell-main">
      <header class="topbar">
        <el-tooltip content="切换侧栏">
          <el-button class="topbar-sidebar-toggle" text :icon="collapsed ? Expand : Fold" aria-label="切换侧栏" @click="collapsed = !collapsed" />
        </el-tooltip>
        <el-tooltip content="刷新">
          <el-button text :icon="Refresh" aria-label="刷新页面" @click="settings?.refresh()" />
        </el-tooltip>
        <el-breadcrumb separator="›">
          <el-breadcrumb-item>运营中心</el-breadcrumb-item>
          <el-breadcrumb-item>支付设置</el-breadcrumb-item>
        </el-breadcrumb>
        <div class="top-right">
          <div v-if="!guideOpen" class="fee-guide-entry" aria-label="原型说明入口">
            <el-button text class="spec-entry-button" @click="openGuide('current')">原型说明</el-button>
            <el-button text class="spec-entry-button" @click="openGuide('requirements')">需求列表</el-button>
          </div>
          <span class="prototype-label">独立原型</span>
          <el-avatar :size="32">管理</el-avatar>
        </div>
      </header>
      <main class="workspace">
        <fee-settings ref="settings" />
      </main>
    </div>
  </div>
  <prototype-guide v-model="guideOpen" v-model:tab="guideTab" :context="guideContext" />
</template>
