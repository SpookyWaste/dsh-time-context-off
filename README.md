# dsh-time-context-off

[![npm](https://img.shields.io/npm/v/dsh-time-context-off?logo=npm&logoColor=white)](https://www.npmjs.com/package/dsh-time-context-off)
[![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.1-blue)](https://github.com/deepseek-ai/deepseek-harness)

[English](README.en.md) | 中文

~~避免肥鱼被时间上下文骗~~,把 `@deepseek-ai/dsh-time-context` 的自动注入精简并改写成勾选的几段，或压成空白：轮数步数、日期时间、时区三个复选框，保存在插件页里，写入立即生效。

![模型把 Elapsed 的 10m 读成 10M 上下文](img/img1.png)

## 它改写什么

`dsh-time-context` 每个合格步骤往请求里追加一条 user 消息，0.2.3-alpha.2 起把 reading 包在 `<system-reminder>` 帧里，帧内最全形态是三行，注入过于频繁且冗长，其中分钟单位 m 还容易与上下文长度单位 M 混淆：

```
<system-reminder>
Time sampled while preparing turn 14, step 55: 2026-11-21T13:32:57+08:00[Asia/Shanghai]
Browser time zone for this request: Asia/Shanghai. Interpret otherwise-unqualified dates and times in this zone.
Elapsed since the preceding step context: 10m 1s.
</system-reminder>
```

本插件在它追加之后、loop 落盘之前接管这条消息，按勾选拼成一句，再包回 `<system-reminder>` 帧；不套帧的同一段文本写进 `source.sections`。

| 勾选 | 段 | 示例 |
|---|---|---|
| 轮数 + 步数 | `Turn N, step M,` | `Turn 14, step 55,` |
| 日期 + 时间 | 时间戳的本地部分 | `2026-11-21T13:32:57` |
| 时区 | 偏移与 IANA 时区 | `+08:00[Asia/Shanghai]` |

全勾时拼接结果为 `Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]`。时区只在勾选日期+时间时生效：单独勾时区注入空白内容。三个都不勾，注入内容为空字符串，连帧也不写。

改写在 `session.append` 之前完成，所以**会话日志里记录的就是改写后的文本**；浏览器时区指令句和 `Elapsed ... 10m 1s` 那句不再出现，后者正是容易被读成上下文用量的部分。

读取时优先用 `source.sections` 里不套帧的文本（0.2.3-alpha.2 的迁移说明指定的读取位置），内容块只是旧记录的兜底，所以上游以后调整帧的写法不会再让改写失效。

注入频率由上游决定：0.3.0 的默认间隔是 10 分钟（`refreshIntervalMs`），想回到每个合格步骤都注入，得给 preset 里的 `time-context` 行配 `refreshIntervalMs: 0`——觉得注入少了先看这项，而不是本插件。

## 安装

### CLI 安装

> 以 `web` profile 为例

```
dsh plugin --profile web add dsh-time-context-off
```

### dsh 网页版 / 桌面版安装

> **dsh 插件页面** → 右上角 **添加插件** → 填入插件名 `dsh-time-context-off` 或仓库地址：

```
https://github.com/SpookyWaste/dsh-time-context-off
```
## 设置

在**插件**页打开 `时间上下文精简` 这一行：三个复选框各自对应一段文本，改一次立即写回 Host，不重启插件；底部「注入效果」实时预览当前勾选会产生的注入内容。

![时间上下文精简的设置卡：三个复选框与注入效果预览](img/img2.png)
