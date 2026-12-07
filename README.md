# Maple's Notes

> 一个基于 Quartz v4 的个人数字花园，用于记录学习、实践与复盘。

在线访问：[muvosl.github.io/maple](https://muvosl.github.io/maple)

想把这份仓库改成自己的站点并发布，请看 [GUIDE.md](GUIDE.md)。

## 技术栈

- **Quartz v4**：静态站点生成，提供双链、反向链接、图谱、搜索与标签等数字花园能力。
- **Markdown / Obsidian**：笔记以 Obsidian 风格的 Markdown 编写，支持 `[[wikilinks]]` 与 callout。
- **GitHub Actions + GitHub Pages**：推送到 `main` 后自动构建并部署。

## 本地运行

要求：Node.js 22+ 与 npm 10.9+。

```bash
npm install
npx quartz build --serve
```

启动本地预览服务后即可访问；笔记位于 [`content/`](content/)，站点配置位于 [`quartz.config.ts`](quartz.config.ts)，布局配置位于 [`quartz.layout.ts`](quartz.layout.ts)。

## 目录结构

```text
content/          笔记内容
quartz/           主题、组件与插件
quartz.config.ts  站点配置
quartz.layout.ts  页面布局
public/           构建输出（自动生成）
```

## 写作

在 `content/` 下新建 Markdown 文件即可。一篇笔记的最小 frontmatter：

```yaml
---
title: "标题"
date: 2026-01-01
tags: [标签]
---
```

## 首页热力图

首页以「耕耘」呈现自然年的笔记更新日历，采用柔和的苔绿色，默认显示当年。
标题和年份同排，只保留日历主体；有多个年份时显示翻年箭头和年份选择，只有一年时仅显示年份。
鼠标悬停、手机点按或键盘聚焦日期可查看简洁的日期与改动字数提示，方向键可在日期间移动。
年份从仓库最早的 Git 提交所在年份开始，直到当年，中间没有更新的年份也会保留。
历史年份显示完整的 365 / 366 天，当年尚未到来的日期以浅色标识。

每日热度为“新增字数＋删除字数”，按北京时间的 Git 提交日期累计。同一天多次提交会累计，
同一段文字反复修改也会累计。按 Markdown 源文的 Unicode 非空白字符计算，包含代码、标记和
frontmatter；仅换行、空格等排版调整不计入。统计范围为当前已发布的 Markdown 笔记，
图片、配置、草稿和已不在发布列表中的笔记不计入；首次导入仓库的文字按新增计算。
各年份使用固定颜色档位：0、1—100、101—500、501—2000、2001 字及以上，方便跨年比较。

线上构建使用 GitHub Actions 正在部署的提交，本地预览使用最近一次已知的 `origin/main`，
不会把本地未推送的提交、未提交修改或未跟踪文件计入。推送后随下一次站点构建更新；
日期反映提交时间，不是推送时间。需要完整 Git 历史，部署流程中的 `fetch-depth: 0` 应保留。
若没有可用的远程分支或历史不完整，界面显示“尚待落笔”，构建日志保留原因，不会用本地文件修改时间代替。

## 致谢

本项目使用 [Quartz](https://github.com/jackyzha0/quartz) 构建。感谢 jackyzha0 与 Quartz 社区提供轻量、开放的数字花园发布能力。
