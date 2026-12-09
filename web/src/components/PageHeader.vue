<script setup lang="ts">
/** 页面标题只写标题：分页名与导航已经说明这一页做什么（与旧界面 `page_header` 一致）。
 *
 * 可选插槽放标题下的一行元信息（批次 5：历史详情写「只读记录 · 核对于 …」）。
 * 插槽留在 `page-header` 内，元信息与标题共享同一条 1px 收尾线，不额外加框。
 */
defineProps<{ title: string }>()
</script>

<template>
  <header class="page-header">
    <h1 class="page-title">{{ title }}</h1>
    <slot />
  </header>
</template>
