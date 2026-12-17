'use strict';
'require baseclass';
'require poll';
'require rpc';
'require uci';
'require qmodem-generic.controls as controls';

const E = controls.element;
const writeOptions = rpc.declare({
	object:'uci', method:'set', params:['config','section','values'], reject:true
});
const pendingChanges = rpc.declare({
	object:'uci', method:'changes', params:['config'], reject:true
});
const actions = {
	redial: _('仅重拨'),
	switch_sim_slot: _('仅切换 SIM 卡'),
	redial_then_switch: _('重拨失败后切卡'),
	switch_then_redial: _('先切卡，再重拨')
};
const phases = {
	starting:_('等待注册'), probing:_('检测中'), online:_('在线'), offline:_('离线'),
	waiting:_('等待上联'), recovering:_('恢复中'), settling:_('等待网络稳定'),
	cooldown:_('恢复冷却中'), error:_('异常'), stopped:_('已停止'), disabled:_('已关闭')
};
const reasons = {
	registration_grace:_('等待初始注册'), interface_unavailable:_('找不到数据接口'),
	targets_unreachable:_('检测地址不可达'), invalid_configuration:_('监测配置无效'),
	sim_switch_unsupported:_('模组不支持切卡'), legacy_conflict:_('存在其他监测任务'),
	rate_limited:_('两次恢复至少间隔 120 秒'), cfun_off:_('正在关闭射频'),
	restoring_cfun:_('正在开启射频'), cfun_restore_failed:_('开启射频失败'),
	restarting_dialer:_('正在重拨'), waiting_registration:_('等待重新注册'),
	recovery_not_verified:_('恢复后仍未联网'), uplink_manager_stale:_('上联状态已过期'),
	uplink_manager_unreachable:_('上联不可达')
};
const fields = [
	['primary_ip', _('主检测 IPv4'), '223.5.5.5'],
	['backup_ip', _('备用 IPv4（可空）'), '119.29.29.29'],
	['interval', _('检测间隔（秒）'), '30', 5, 3600],
	['timeout', _('单次超时（秒）'), '3', 1, 30],
	['failure_packets', _('连续失败轮数'), '3', 1, 10],
	['packet_interval', _('失败重试间隔（秒）'), '1', 1, 60],
	['settle_timeout', _('注册等待（秒）'), '60', 10, 600],
	['action_failures', _('切卡前重拨失败次数'), '3', 1, 12]
];

function validIp(value) {
	const parts = value.split('.');
	return parts.length === 4 && parts.every(p => /^(0|[1-9][0-9]{0,2})$/.test(p) && +p <= 255)
		&& +parts[0] > 0 && +parts[0] !== 127 && +parts[0] < 224;
}

function options(inputs, enabled, action, canSwitch) {
	const values = {monitor_enabled: enabled ? '1' : '0'};
	if (!enabled) return values;
	if (!Object.hasOwnProperty.call(actions, action) || (action !== 'redial' && !canSwitch))
		throw new Error(_('当前模组未确认支持切卡，请选择仅重拨。'));
	values.monitor_profile = 'network_recovery';
	values.monitor_recovery_action = action;
	for (const [key, label, , min, max] of fields) {
		if (key === 'action_failures' && action !== 'redial_then_switch') {
			// The backend validates this number even for redial-only profiles.
			values.monitor_action_failures = /^[1-9]$|^1[0-2]$/.test(inputs[key].value) ? inputs[key].value : '3';
			continue;
		}
		const value = inputs[key].value.trim();
		if (min != null) {
			if (!/^[1-9][0-9]*$/.test(value) || +value < min || +value > max)
				throw new Error(label + _(' 请输入整数 ') + min + '–' + max);
		} else if (!(key === 'backup_ip' && !value) && !validIp(value)) {
			throw new Error(label + _(' 请输入有效的单播 IPv4 地址'));
		}
		values['monitor_' + key] = value;
	}
	if (values.monitor_primary_ip === values.monitor_backup_ip)
		throw new Error(_('主备用检测地址不能相同。'));
	return values;
}

function monitorCard(res) {
	const id = res.section;
	const get = key => uci.get('qmodem', id, key);
	const initial = res.monitor || {};
	const note = text => E('div', {class:'mt-control-note'}, text);
	const title = _('网络监测');
	const summary = E('div', {'aria-live':'polite'});
	const feedback = E('div', {role:'status', style:'font-size:13px;overflow-wrap:anywhere'});
	const enabled = E('input', {type:'checkbox', class:'cbi-input-checkbox', 'aria-label':_('启用自动恢复')});
	enabled.checked = initial.enabled === true || (initial.enabled == null && get('monitor_enabled') === '1');
	const legacy = (initial.profile || get('monitor_profile')) !== 'network_recovery';
	const inputs = {};
	const rows = {};
	const action = E('select', {'aria-label':_('恢复策略')}, Object.keys(actions).map(key =>
		E('option', {value:key}, actions[key])));
	action.value = get('monitor_recovery_action') || (legacy ? 'redial' : 'switch_sim_slot');
	let savedAction = action.value, busy = false, loading = false, canSwitch = false;
	let valid = false, watching = false;
	const editor = E('div', {class:'qm-monitor-form'});
	const save = E('button', {type:'button',class:'btn cbi-button-apply'}, _('保存并应用监测'));
	const refresh = E('button', {type:'button',class:'btn'}, _('刷新状态'));
	const readonly = L.hasViewPermission && L.hasViewPermission() === false;
	const buttonRow = E('div', {class:'mt-control-actions',style:'flex-wrap:wrap;gap:8px'}, [refresh, save]);
	const toggle = controls.row(_('启用自动恢复'), enabled);
	const card = controls.card(title, _('通过当前模组发送 IPv4 Ping，主备地址均失败才计入一轮。'),
		[summary, toggle, editor, feedback, buttonRow]);
	for (const [key, label, fallback, min, max] of fields) {
		const input = E('input', {type:min == null ? 'text' : 'number', 'aria-label':label,
			style:'width:100%;min-width:0;box-sizing:border-box'});
		if (min != null) { input.min = min; input.max = max; input.placeholder = min + '–' + max; }
		const value = get('monitor_' + key);
		input.value = value == null ? (!legacy && key === 'backup_ip' ? '' : fallback) : value;
		inputs[key] = input;
		rows[key] = controls.row(label, input);
		rows[key].style.gridTemplateColumns = 'minmax(0,1fr) minmax(0,1fr)';
		editor.appendChild(rows[key]);
	}
	action.style.cssText = 'width:100%;min-width:0';
	const actionRow = controls.row(_('恢复策略'), action);
	actionRow.style.gridTemplateColumns = 'minmax(0,1fr) minmax(0,1fr)';
	editor.insertBefore(actionRow, rows.action_failures);
	const warning = note('');
	editor.appendChild(warning);
	function updateForm() {
		editor.hidden = !enabled.checked;
		rows.action_failures.style.display = action.value === 'redial_then_switch' ? '' : 'none';
		warning.textContent = action.value === 'redial'
			? _('重拨会短暂关闭并恢复射频。恢复动作至少间隔 120 秒。')
			: _('此策略会更换 SIM 卡并中断连接，请确认两张卡均可用。');
	}
	enabled.onchange = action.onchange = updateForm;
	updateForm();
	function render(m) {
		valid = typeof m.enabled === 'boolean' && m.phase !== 'unavailable';
		watching = m.enabled === true || m.running === true;
		toggle.style.display = valid ? '' : 'none';
		save.style.display = !valid || readonly ? 'none' : '';
		enabled.disabled = busy || readonly || !valid;
		editor.hidden = !valid || !enabled.checked || readonly;
		if (!valid) {
			summary.replaceChildren(note(m.phase === 'unavailable'
				? _('未安装 qmodem_monitor 组件。') : _('监测状态读取失败，请刷新重试。')));
			return;
		}
		const lines = [controls.state(_('监测开关'), m.enabled ? _('已启用') : _('未启用')),
			controls.state(_('监测进程'), m.running ? _('运行中') : _('未运行'))];
		if (m.enabled && m.profile !== 'network_recovery')
			lines.push(note(_('正在使用传统监测，保存启用状态将切换至新版网络恢复。')));
		else if (m.enabled) {
			lines.push(controls.state(_('当前策略'), actions[savedAction] || savedAction));
			if (m.running && !m.stale) {
				lines.push(controls.state(_('阶段'), phases[m.phase] || m.phase),
					controls.state(_('连通性'), ({online:_('在线'),offline:_('离线')})[m.connectivity] || _('待确认')),
					controls.state(_('连续失败轮数'), m.failures == null ? '—' : String(m.failures)),
					controls.state(_('最近恢复动作'), actions[m.last_action]),
					controls.state(_('原因'), reasons[m.reason]));
			} else lines.push(note(m.running ? _('等待最新心跳') : _('监测进程尚未启动，请检查服务。')));
		}
		summary.replaceChildren(...lines.filter(Boolean));
	}
	async function readStatus() {
		if (loading || busy || !card.isConnected) return;
		loading = true;
		try {
			const m = await controls.getMonitorStatus(id);
			if (!busy) render(m || {});
		} catch (_) { if (!busy) render({}); }
		finally { loading = false; }
	}
	refresh.onclick = async function() {
		await readStatus();
		if (valid && !readonly) await checkSwitch();
	};
	save.onclick = async function() {
		if (busy || readonly || !valid || enabled.disabled) return;
		let committed = false;
		try {
			const values = options(inputs, enabled.checked, action.value, canSwitch);
			const alias = get('alias');
			if (enabled.checked && alias && alias !== '-' && !/^[A-Za-z0-9_-]+$/.test(alias))
				throw new Error(_('模组接口别名不符合监测脚本要求。'));
			if (enabled.checked && get('state') === 'disabled') throw new Error(_('当前模组离线，无法启用监测。'));
			if (enabled.checked && !get('at_port')) throw new Error(_('当前模组未配置 AT 端口。'));
			if (enabled.checked && !window.confirm(_('为模组 %s 启用网络监测？').format(id) + ' ' +
				actions[action.value] + '。' + warning.textContent)) return;
			busy = save.disabled = enabled.disabled = true;
			editor.querySelectorAll('input,select').forEach(el => el.disabled = true);
			feedback.textContent = _('正在保存…');
			const changes = await pendingChanges('qmodem');
			if (!changes || changes.changes == null || Object.keys(changes.changes).length)
				throw new Error(_('有待应用的 QModem 设置，请先应用或撤销后再保存监测。'));
			const rc = await controls.rcList('qmodem_monitor');
			const service = rc.qmodem_monitor || rc;
			if (typeof service.enabled !== 'boolean') throw new Error(_('无法确认监测服务状态。'));
			await writeOptions('qmodem', id, values);
			await controls.commitConfig('qmodem');
			committed = true;
			if (enabled.checked) savedAction = action.value;
			if (enabled.checked && !service.enabled) await controls.setInitAction('qmodem_monitor','enable');
			await controls.setInitAction('qmodem_monitor','reload');
			const current = await controls.getMonitorStatus(id);
			render(current || {});
			if (!current || current.enabled !== enabled.checked ||
				(enabled.checked && current.profile !== 'network_recovery'))
				throw new Error(_('监测状态尚未同步，请刷新确认。'));
			feedback.textContent = enabled.checked ? _('监测设置已保存。') : _('已关闭当前模组的监测。');
		} catch (err) {
			feedback.textContent = (committed ? _('已写入，应用未确认。') : '') + err.message;
		} finally {
			if (busy) {
				busy = save.disabled = false;
				enabled.disabled = !valid || readonly;
				editor.querySelectorAll('input,select').forEach(el => el.disabled = false);
			}
		}
	};
	render(initial);
	function checkSwitch() {
		return controls.getSimSwitchCapabilities(id).then(caps => {
			canSwitch = String(caps.supportSwitch) === '1' && Array.isArray(caps.simSlots) && caps.simSlots.length >= 2;
		}).catch(() => { canSwitch = false; }).finally(() => {
			for (const option of action.options) option.disabled = option.value !== 'redial' && !canSwitch;
		});
	}
	if (valid && !readonly) checkSwitch();
	function tick() {
		if (!card.isConnected) { poll.remove(tick); return; }
		if (watching) return readStatus();
	}
	poll.add(tick, 10);
	return card;
}

return baseclass.extend({ card: monitorCard });
