/**
 * dsh-time-context-off — browser half.
 *
 * Contributes the row's configuration page to the Plugins page: three
 * checkboxes over the volatile Host fields, plus a preview of the injected
 * line. The page supplies the row's `form` (accepted value + `mutate`), so this
 * module never talks to a Host route of its own.
 *
 * The artifact is a classic script in the Client module-loader format: one
 * lazy factory whose id is the package name. `react` and the locale service
 * come from the Host module table.
 */
;(function () {
	const NS = "settings.timeContextOff";
	const KEY = "dsh-time-context-off#time-context-off";
	const inject = ["slots", "locale"];

	const zh = {
		summary: "选择时间上下文注入里保留哪几段：轮数步数、日期时间、时区。全不选时注入空白内容。",
		note: "只改写 @deepseek-ai/dsh-time-context 的注入内容，并保留 <system-reminder> 帧；会话日志记录的就是改写后的文本。",
		turnStep: "轮数 + 步数",
		turnStepHint: "Turn 14, step 55,",
		dateTime: "日期 + 时间",
		dateTimeHint: "2026-11-21T13:32:57",
		zone: "时区",
		zoneHint: "+08:00[Asia/Shanghai]，仅在开启日期+时间时生效",
		preview: "注入效果：",
		empty: "（空白内容）",
		failed: "保存失败，宿主未接受这次修改。",
	};

	const en = {
		summary: "Choose which parts of the time-context injection survive: turn/step, date+time, zone. None selected injects blank content.",
		note: "Rewrites the @deepseek-ai/dsh-time-context reading before it is appended and keeps its <system-reminder> frame; the rewritten text is what the session log records.",
		turnStep: "Turn + step",
		turnStepHint: "Turn 14, step 55,",
		dateTime: "Date + time",
		dateTimeHint: "2026-11-21T13:32:57",
		zone: "Zone",
		zoneHint: "+08:00[Asia/Shanghai]; only applies while date+time is on",
		preview: "Injected line:",
		empty: "(blank content)",
		failed: "Save failed; the host did not accept this change.",
	};

	const css = [
		".TCO_root{display:flex;flex-direction:column;gap:10px;max-width:640px;color:var(--dsw-alias-label-primary);font:inherit}",
		".TCO_note{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;margin:0}",
		".TCO_row{display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:20px;cursor:pointer}",
		".TCO_row input{margin:2px 0 0;accent-color:var(--dsw-alias-state-business-primary);flex:none}",
		".TCO_label{flex:none}",
		".TCO_hint{color:var(--dsw-alias-label-tertiary);font-family:ui-monospace,SFMono-Regular,Consolas,Menlo,monospace;font-size:12px;line-height:20px;word-break:break-all}",
		".TCO_preview{margin:0;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-family:ui-monospace,SFMono-Regular,Consolas,Menlo,monospace;font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-all}",
		".TCO_failure{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px;margin:0}",
	].join("");

	/** Preview of the content the Host would inject for one accepted value. */
	function preview(value) {
		const parts = [];
		if (value.turnStep === true) parts.push("Turn 14, step 55,");
		if (value.dateTime === true) {
			parts.push(value.zone === true ? "2026-11-21T13:32:57+08:00[Asia/Shanghai]" : "2026-11-21T13:32:57");
		}
		const line = parts.join(" ");
		return line === "" ? "" : "<system-reminder>\n" + line + "\n</system-reminder>";
	}

	/**
	 * Build the card around the Host's React and one locale binding.
	 * @param React - the Host module table's React.
	 * @param t - the dictionary binding for this plugin's namespace.
	 */
	function makeCard(React, t) {
		return function TimeContextOffCard(props) {
			const [failed, setFailed] = React.useState(false);
			if (props.view === "summary") return t("summary");
			const form = props.form;
			const snapshot = form && form.state ? form.state : undefined;
			const value = (snapshot && snapshot.value) || {};
			const disabled = form === undefined || (snapshot !== undefined && snapshot.writable === false);
			const write = (field, checked) => {
				if (form === undefined) return;
				void form.mutate([{ op: "set", path: [field], value: checked }]).then(
					(accepted) => { setFailed(!accepted); },
					() => { setFailed(true); },
				);
			};
			const row = (field, label, hint) => React.createElement("label", { className: "TCO_row", htmlFor: "tco-" + field },
				React.createElement("input", {
					id: "tco-" + field,
					type: "checkbox",
					checked: value[field] === true,
					disabled,
					onChange: (event) => { write(field, event.target.checked); },
				}),
				React.createElement("span", { className: "TCO_label" }, label),
				hint === undefined ? null : React.createElement("span", { className: "TCO_hint" }, hint),
			);
			return React.createElement("div", { className: "TCO_root" },
				React.createElement("style", null, css),
				React.createElement("p", { className: "TCO_note" }, t("note")),
				row("turnStep", t("turnStep"), t("turnStepHint")),
				row("dateTime", t("dateTime"), t("dateTimeHint")),
				row("zone", t("zone"), t("zoneHint")),
				failed ? React.createElement("p", { className: "TCO_failure" }, t("failed")) : null,
				React.createElement("p", { className: "TCO_preview" }, t("preview") + " " + (preview(value) || t("empty"))),
			);
		};
	}

	// Set by the lazy factory before `apply` can run; the Host module table
	// answers it for the seeds a client artifact may require.
	let hostRequire;

	function apply(ctx) {
		const React = hostRequire("react");
		ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-time-context-off: dictionaries");
		const t = ctx.locale.bind(NS);
		ctx.slots.inject("plugins.row.config", () => ctx.slots.register({
			name: "plugins.row.config",
			key: KEY,
			order: 10,
			locale: NS,
		}, makeCard(React, t)));
	}

	window.__ModuleLoader__.load({
		id: "dsh-time-context-off",
		factory: (require) => {
			hostRequire = require;
			const module = { exports: {} };
			Object.defineProperty(module.exports, Symbol.toStringTag, { value: "Module" });
			module.exports.apply = apply;
			module.exports.inject = inject;
			module.exports.NS = NS;
			return module.exports;
		},
	});
})();
