<script setup lang="ts">
/**
 * 趋势图（规格 006 §1：ECharts **按需引入**，只服务这一张图）。
 *
 * - 只 `use` 柱状图与用到的组件/渲染器：不 `import 'echarts'` 全量包；
 * - 组件本身由 `HistoryView` 异步加载，ECharts 因此落在独立 chunk，不拖慢首屏；
 * - 画什么完全来自服务端 `TrendView.points`（最近 12 次、时间正序），前端不重算口径。
 */
import { BarChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { TrendPoint } from '@/api/types'

echarts.use([BarChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

const props = defineProps<{ points: TrendPoint[] }>()

const host = ref<HTMLElement | null>(null)
let chart: ReturnType<typeof echarts.init> | null = null

/**
 * 从设计 token 读颜色，拿不到就回退到同值的 hex。
 *
 * 为什么不在 CSS 里管：ECharts 走 Canvas，颜色是 JS 常量，CSS 变量对它无效。
 * 为什么要 fallback：首帧、SSR、jsdom（单测）里 `getComputedStyle` 可能返回空串，
 * 空颜色会让整张图变成透明或黑色，回退值保证任何环境都能画出来。
 */
function css(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function buildOption(): Record<string, unknown> {
  const labels = props.points.map((point) => point.label)
  const accent = css('--mla-accent', '#8b1a1a')
  const success = css('--mla-success', '#3e6044')
  const border = css('--mla-border', '#e5ddd2')
  const borderStrong = css('--mla-border-strong', '#ddd3c6')
  const muted = css('--mla-text-muted', '#8a8178')
  const primary = css('--mla-text-primary', '#1c1a17')
  const surface = css('--mla-bg-surface', '#faf7f2')
  const subtle = css('--mla-bg-subtle', '#f3eee6')
  // 坐标轴与图例用无衬线：11px 的小字在衬线下会糊成一团
  const sans = css('--mla-font-sans', '"Microsoft YaHei UI", "Segoe UI", Arial, sans-serif')

  return {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: sans },
    grid: { left: 8, right: 8, top: 36, bottom: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: subtle } },
      backgroundColor: surface,
      borderColor: borderStrong,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: primary, fontFamily: sans, fontSize: 12 },
      // 纸面风：tooltip 也不带阴影与圆角
      extraCssText: 'box-shadow:none;border-radius:2px;',
    },
    legend: {
      top: 0,
      data: ['风险条目', '处理建议'],
      textStyle: { color: muted, fontFamily: sans, fontSize: 12 },
      itemWidth: 10,
      itemHeight: 10,
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { interval: 0, rotate: -40, fontSize: 11, color: muted, fontFamily: sans },
      axisTick: { alignWithLabel: true, lineStyle: { color: border } },
      axisLine: { lineStyle: { color: border } },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: muted, fontFamily: sans, fontSize: 11 },
      splitLine: { lineStyle: { color: border } },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series: [
      {
        name: '风险条目',
        type: 'bar',
        barMaxWidth: 26,
        itemStyle: { color: accent },
        data: props.points.map((point) => point.risk_item_count),
      },
      {
        name: '处理建议',
        type: 'bar',
        barMaxWidth: 26,
        itemStyle: { color: success },
        data: props.points.map((point) => point.suggestion_count),
      },
    ],
  }
}

function draw(): void {
  if (host.value === null) return
  try {
    chart ??= echarts.init(host.value)
    chart.setOption(buildOption(), true)
  } catch {
    // jsdom 等无 canvas 环境：图不可画，但页面其余部分（指标与文案）照常可用
    chart = null
  }
}

onMounted(draw)
watch(() => props.points, draw, { deep: true })

onBeforeUnmount(() => {
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div ref="host" class="trend-chart" data-testid="trend-chart"></div>
</template>
