<script setup lang="ts">
import { stamp } from '../model'

defineProps<{
  sourceCreatedAt?: 'at'
  fallbackCreatedAt?: number
}>()
</script>

<template>
  <el-table-column label="创建时间" prop="createdAt" min-width="168">
    <template #default="{ row }">
      {{ stamp(row.createdAt ?? (sourceCreatedAt ? row[sourceCreatedAt] : fallbackCreatedAt)) }}
    </template>
  </el-table-column>
  <el-table-column label="修改时间" prop="updatedAt" min-width="168">
    <template #default="{ row }">{{ stamp(row.updatedAt) }}</template>
  </el-table-column>
</template>
