<h1 align="center">
  <picture>
    <source srcset="https://picsum.photos/id/30/1200/400" media="(prefers-color-scheme: dark)">
    <img src="https://picsum.photos/id/30/1200/400" alt="StudyFlow Banner" width="100%">
  </picture>
</h1>

<h1 align="center">StudyFlow</h1>
<p align="center"><strong>学习规划数字化管理</strong> — 进度可视化 · 截止时间预警 · 过期事项处理 · 多标签体系</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="License: MIT">
  <img src="https://img.shields.io/badge/vanilla-no%20framework-brightgreen" alt="Vanilla JS">
  <img src="https://img.shields.io/badge/design-Swiss%20Grid-informational" alt="Swiss Grid Design">
</p>

---

## ✨ 功能特性

### 📊 进度可视化
- **SVG 环形图** — 动态展示整体完成率，支持 stroke-dashoffset 动画
- **柱状图** — 七日活跃度追踪，分别展示每日「完成」与「新增」任务数
- **统计卡片** — 全部任务 / 进行中 / 临近截止 / 已过期 四项指标

### ⏰ 截止时间预警
- **环境色级别标识** — 琥珀色（7天内截止）、珊瑚色（3天内截止）、脉冲动画（已过期）
- **自动计算** — 基于当前日期与截止日期的剩余天数
- **状态标签** — 正常 · 临近截止 · 已过期 · 已完成

### 🔦 过期事项聚焦
- **Spotlight 面板** — 仪表盘顶部集中展示所有过期任务
- **三种处理路径**：
  - 🔄 **改期** — 快速跳转到编辑面板，调整截止日期
  - ✅ **完成** — 标记为已完成，支持添加完成备注
  - 📦 **归档** — 移入归档区，保留记录但不再活跃展示

### 🏷️ 多标签体系
- **多标签绑定** — 每个任务可关联多个标签
- **标签关联编辑器** — 建立标签间的双向关联关系（如「JavaScript」↔「前端」）
- **标签筛选** — 在任务列表中按标签维度过滤
- **4 个默认标签** — JavaScript / CSS / 算法 / Python，开箱即用

### 📋 计划管理
- **计划容器** — 将相关任务归类到学习计划中
- **自动进度计算** — 计划进度由子任务完成率自动聚合
- **计划筛选** — 按计划维度查看任务

### 🔔 过期提醒
- **可配置提醒开关** — 每个任务独立控制是否启用过期提醒
- **可关闭通知横幅** — 仪表盘顶部显示所有已开启提醒的过期任务

### 📤 数据导出
- **JSON 备份** — 一键导出全部数据为 JSON 文件
- **本地优先** — 所有数据仅存储在浏览器 localStorage，无需服务器

---

## 🎨 设计理念

设计融合了两种风格：

| 灵感来源 | 借鉴要素 |
|---------|---------|
| **Josef Müller-Brockmann** (瑞士平面设计) | 网格系统 · 非对称排版 · 留白节奏 · 功能性层级 |
| **Olafur Eliasson** (装置艺术) | 氛围色彩 · 材质感知 · 光影渐变 · 时间性体验 |

**色彩方案** — 温暖的石头色基底 + 琥珀/珊瑚/鼠尾草功能性色彩，无紫色/蓝色。

---

## 🚀 快速开始

### 直接使用
1. Clone 本项目或下载源码
2. 用浏览器打开 `index.html`
3. 开始管理你的学习任务！

```bash
git clone https://github.com/YOUR_USERNAME/studyflow.git
cd studyflow
# 用浏览器打开 index.html
```

> **无需任何构建工具或服务器** — 纯静态页面，所有数据存储在浏览器 localStorage 中。

---

## 🏗️ 项目结构

```
studyflow/
├── index.html          # 主页面 (HTML 结构)
├── css/
│   └── style.css       # 样式表 (CSS Custom Properties 设计令牌)
├── js/
│   └── app.js          # 应用逻辑 (IIFE 模块化)
├── LICENSE             # MIT 许可证
└── README.md           # 项目说明
```

---

## 🛠️ 技术栈

| 类别 | 技术选型 |
|------|---------|
| 前端框架 | **无** — 原生 HTML/CSS/JS |
| 字体 | [Inter](https://fonts.google.com/specimen/Inter) + [Noto Sans SC](https://fonts.google.com/specimen/Noto+Sans+SC) + [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) |
| 图标 | [Tabler Icons](https://tabler.io/icons) (CDN) |
| 图片 | [Picsum](https://picsum.photos/) (占位图) |
| 数据存储 | `localStorage` (键: `studyflow_v2`) |
| 响应式 | 3 断点：<768px / 768-1024px / >1024px |
| 可访问性 | WCAG 关注：ARIA 标签、焦点样式、`prefers-reduced-motion` |
| 无依赖 | 零 npm 包，零构建步骤 |

---

## 📖 使用指南

### 创建任务
点击右上角「新建」按钮或仪表盘上的「添加第一个任务」填写表单。

### 管理标签
切换到「标签」视图，创建自定义标签并编辑标签间的关联关系。

### 组织计划
在「计划」视图中创建学习计划（如「成为前端工程师」），然后将任务关联到计划中。

### 处理过期任务
仪表盘的「过期事项聚焦」面板提供三种处理方式 — 改期、完成、归档。

### 数据备份
点击导出按钮，将全部数据保存为 JSON 文件。

---

## 📄 许可证

[MIT](LICENSE) © 2026 StudyFlow Contributors

---

<p align="center">
  <sub>Built with ❤️ for learners everywhere · 数据仅存储于本地，隐私无忧</sub>
</p>
