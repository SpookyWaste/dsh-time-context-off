# dsh-time-context-off

[![npm](https://img.shields.io/npm/v/dsh-time-context-off?logo=npm&logoColor=white)](https://www.npmjs.com/package/dsh-time-context-off)
[![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.1-blue)](https://github.com/deepseek-ai/deepseek-harness)

[中文](README.md) | English

~~So the fat fish stops being fooled by the time context~~. It trims the `@deepseek-ai/dsh-time-context` auto-injection into the segments you tick, or flattens it to blank: turn/step, date+time, and zone checkboxes, kept on the Plugins page, applied as soon as you write.

![The model reads the elapsed 10m as 10M of context](img/img1.png)

## What it rewrites

`dsh-time-context` appends one user message to the request on every eligible step, wrapped in a `<system-reminder>` frame since 0.2.3-alpha.2, three lines in its fullest form — injected far too often and too long, with the minute unit `m` easy to confuse with the context-length unit `M`:

```
<system-reminder>
Time sampled while preparing turn 14, step 55: 2026-11-21T13:32:57+08:00[Asia/Shanghai]
Browser time zone for this request: Asia/Shanghai. Interpret otherwise-unqualified dates and times in this zone.
Elapsed since the preceding step context: 10m 1s.
</system-reminder>
```

This plugin takes the message over after that append and before the loop persists it, joins the ticked segments into one line, and puts the frame back around the content; the unframed text goes into `source.sections`.

| Switch | Segment | Example |
|---|---|---|
| Turn + step | `Turn N, step M,` | `Turn 14, step 55,` |
| Date + time | local part of the timestamp | `2026-11-21T13:32:57` |
| Zone | offset and IANA zone | `+08:00[Asia/Shanghai]` |

With all three ticked the concatenation is `Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]`. The zone only applies while date+time is ticked: ticked alone it injects blank content. With none ticked, the injected content is an empty string and no frame is written.

The rewrite happens before `session.append`, so **the session log records the rewritten text**; the browser-zone instruction line and the `Elapsed ... 10m 1s` line never appear, and the latter is the part easily misread as context usage.

Reads prefer the unframed text under `source.sections` (the reading location named by the 0.2.3-alpha.2 migration note) and fall back to the content block only for older records, so a future change to the frame wording cannot break the rewrite again.

Injection cadence belongs to the upstream plugin: 0.3.0 injects at most once per 10 minutes (`refreshIntervalMs`). To inject on every eligible step again, set `refreshIntervalMs: 0` on the `time-context` row of the preset — fewer injections are that throttle, not this plugin.

## Install

### CLI

> using the `web` profile as an example

```
dsh plugin --profile web add dsh-time-context-off
```

### dsh web / desktop

> **dsh Plugins page** → **Add plugin** at the top right → enter the plugin name `dsh-time-context-off` or the repository URL:

```
https://github.com/SpookyWaste/dsh-time-context-off
```

## Settings

Open the `Time context trimming` row on the **Plugins** page: each checkbox covers one segment, and a change is written back to the Host immediately without restarting the plugin; the "Injected line" preview at the bottom shows in real time what the current selection produces.

![The row's settings card: three checkboxes and the injected-line preview](img/img2.png)
