/**
 * DSH Deep Dive voice control — Web Client half.
 *
 * Self-contained browser module: React from the page module table only, no
 * Harness Client package imports. Speech is captured and transcribed through
 * the profile's existing Voice Input stack; commands and cancellation go
 * through the normal Session Remote; screen work stays in Computer Use.
 */

window.__ModuleLoader__.load({
  id: '@pandzay/deep-dive',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const NS = 'skydiveVoice'
    const PANEL_ID = 'skydive-voice'
    const PRESET_ID = 'skydive'
    const VOICE_BUNDLE = '@deepseek-ai/dsh-experimental-voice-input-bundle'
    const MAX_AUDIO_SECONDS = 20
    const MAX_RECORD_MS = 30000
    const MAX_SEGMENT_MS = 20000
    const MAX_NO_SPEECH_MS = 8000
    const SILENCE_END_MS = 500
    const VAD_POLL_MS = 50
    const CONTINUOUS = 'continuous'
    const SINGLE = 'single'
    const REPLY_PREF_KEY = 'dsh.deepDive.replyVoice'
    const ENDPOINT_PREF_KEY = 'dsh.deepDive.endpointMs'
    const BARGE_IN_PREF_KEY = 'dsh.deepDive.bargeIn'
    const SCREEN_FPS_CHOICES = [2, 5]
    const SCREEN_FPS_PREF_KEY = 'dsh.deepDive.screenFps'
    const DEFAULT_SCREEN_FPS = 2
    const SCREEN_SAMPLE_LIMIT = 4
    const PREVIEW_INTERVAL_MS = 1500
    const LIVE_CAPTIONS_PREF_KEY = 'dsh.deepDive.liveCaptions'
    const ENDPOINT_CHOICES = [350, 500, 800, 1200]

    const EN = {
      panel: 'Deep Dive',
      'page.title': 'Deep Dive',
      'page.subtitle': 'Voice-first computer control with Computer Use',
      'bar.label': 'Deep Dive voice',
      'bar.region': 'Deep Dive voice control',
      'bar.mode': 'Voice mode',
      'bar.mode.continuous': 'Hands-free',
      'bar.mode.single': 'Single',
      'bar.start': 'Start listening',
      'bar.record': 'Record',
      'bar.cancel': 'Cancel',
      'bar.stopListening': 'Stop listening',
      'bar.stopRecord': 'Stop and send',
      'bar.stopTask': 'Stop task',
      'bar.stopSpeaking': 'Stop speaking',
      'bar.options': 'Voice options',
      'bar.options.endpoint': 'End of speech',
      'bar.options.endpoint.ms': '{ms} ms',
      'bar.options.bargeIn': 'Voice barge-in',
      'bar.options.liveCaptions': 'Live captions',
      'bar.options.screenFps': 'Screen sampling',
      'bar.options.screenFps.value': '{fps} fps',
      'bar.preview': 'Hearing: {text}',
      'bar.screen.attach': 'Attach screenshot',
      'bar.screen.attached': 'Screenshot attached',
      'bar.screen.busy': 'Reading clipboard…',
      'bar.screen.clear': 'Remove screenshot',
      'bar.screen.hint': 'First put a screenshot on the clipboard (macOS: Control+Shift+Command+4), then click to attach it to your next voice command.',
      'bar.screen.empty': 'The clipboard does not contain an image.',
      'bar.screen.error': 'Could not read the clipboard screenshot: {message}',
      'bar.screen.tooLarge': 'The screenshot is too large (max 6 MB).',
      'bar.live.start': 'Share screen',
      'bar.live.stop': 'Stop screen',
      'bar.live.on': 'Screen live',
      'bar.live.hint': 'Share the primary screen. The latest frame is attached to each voice command as a screenshot. Requires DSH Desktop.',
      'bar.live.unavailable': 'Screen capture is unavailable in this environment.',
      'bar.live.error': 'Screen capture failed: {message}',
      'prompt.screenNote': 'The attached images are {count} recent frames sampled from the active screen stream, oldest first. Use them to ground your action in what is currently on screen.',
      'bar.reply.on': 'Replies aloud: on',
      'bar.reply.off': 'Replies aloud: off',
      'bar.reply.hint': 'Speak the assistant reply with the browser voice after each turn, then resume listening.',
      'bar.status.idle': 'Ready for a voice command',
      'bar.status.requesting': 'Requesting microphone…',
      'bar.status.listening': 'Listening — say “stop” to cancel the task',
      'bar.status.recording': 'Recording — click Stop and send',
      'bar.status.transcribing': 'Transcribing…',
      'bar.status.sending': 'Sending…',
      'bar.status.sent': 'Sent',
      'bar.status.stopped': 'Task stopped',
      'bar.status.speaking': 'Speaking the reply…',
      'bar.cuaOff': 'Computer Use is off. Enable it in Plugins > Computer use and grant its permissions.',
      'bar.cuaAction': 'Open settings',
      'bar.voiceOff': 'Voice Input is unavailable. Enable its bundle in Plugins.',
      'bar.voiceChecking': 'Checking voice input…',
      'bar.voiceNotReady': 'Voice Input is not ready. Prepare its speech provider in Plugins > Voice Input.',
      'bar.voiceError': 'Voice input status failed: {message}',
      'bar.voiceAction': 'Open settings',
      'bar.last': 'Last: {text}',
      'bar.emptyTranscript': 'No speech was recognized.',
      'bar.error.permission': 'Microphone permission was denied.',
      'bar.error.device': 'No microphone was found.',
      'bar.error.recording': 'Recording failed.',
      'bar.error.unavailable': 'Microphone capture is unavailable.',
      'bar.error.unknown': 'Microphone capture failed.',
      'bar.error.ended': 'The microphone was disconnected.',
      'bar.error.encode': 'The recorded audio could not be encoded.',
      'bar.error.speech': 'Speech recognition failed: {message}',
      'bar.error.speechSignIn': 'Speech recognition needs a DeepSeek sign-in or API key.',
      'bar.error.speechUnavailable': 'The speech provider is unavailable or out of quota.',
      'bar.error.prompt': 'Could not send the command: {message}',
      'bar.error.stop': 'Could not stop the task: {message}',
      'prompt.prefix': '[Deep Dive voice command]',
      'prompt.footer': 'Act on this now using Computer Use when needed. Verify the result, keep the reply brief, and ask before destructive or irreversible actions. Your final message may be read aloud: use short plain sentences and avoid tables or code blocks.',
      'setup.cua.title': 'Computer Use',
      'setup.cua.ready': 'Computer Use is enabled.',
      'setup.cua.off': 'Computer Use is off. Turn it on and grant macOS Accessibility and Screen Recording to its helper.',
      'setup.cua.action': 'Open Computer Use settings',
      'setup.voice.title': 'Voice input',
      'setup.voice.ready': 'Ready: {provider}',
      'setup.voice.off': 'Voice Input is unavailable. Enable its bundle and prepare a provider.',
      'setup.voice.checking': 'Checking voice input…',
      'setup.voice.notReady': 'Voice Input is not ready. Prepare or sign in to a speech provider.',
      'setup.voice.error': 'Status check failed: {message}',
      'setup.voice.action': 'Open Voice Input settings',
      'setup.voice.retry': 'Check again',
      'setup.ready.title': 'Before you start',
      'setup.start.title': 'Start a voice session',
      'setup.start.body': 'Create a Session with the Deep Dive preset for a lean desktop-operator prompt, or open any ordinary conversation and use its Deep Dive voice bar.',
      'setup.start.button': 'New Deep Dive session',
      'setup.start.hint': 'The voice bar sits above the message composer in every ordinary conversation.',
      'setup.start.failed': 'Could not start a Session: {message}',
      'setup.steps.title': 'Using the voice bar',
      'setup.steps.modes': 'Hands-free keeps listening and sends each utterance after a short pause; Single records and sends one utterance.',
      'setup.steps.stop': 'Say “stop” or “停” to cancel the current task. Stop listening stops capture; Stop task cancels the agent.',
      'setup.steps.keep': 'Keep this DSH window open and this conversation visible. Navigating away or closing the page stops capture.',
      'setup.steps.reply': 'With Replies aloud on, Deep Dive speaks the final reply, pauses the microphone while talking, and resumes listening afterwards. Speaking loudly while it reads cancels playback and returns to listening (barge-in).',
      'setup.steps.hotkey': 'Option+Shift+Space (Alt+Shift+Space on Windows/Linux) toggles listening while DSH has focus. Search “Deep Dive” in Settings → Shortcuts to find or change it.',
      'setup.steps.screenshot': 'Put a screenshot on the clipboard and use Attach screenshot in the voice bar to send it with your next voice command. This is a manual snapshot, not continuous screen video.',
      'shortcut.toggle': 'Deep Dive: toggle listening',
      'shortcut.unavailable': 'Open a conversation with the Deep Dive voice bar first',
      'shortcut.notReady': 'Deep Dive voice is not ready yet',
      'setup.limits.title': 'Limits',
      'setup.limits.video': 'This is transcript-driven Computer Use, not a continuous 30 fps desktop video feed or raw audio-token stream. The agent reads the screen on demand.',
      'setup.limits.permissions': 'Computer Use can control apps. Its helper requires macOS Accessibility and Screen Recording permissions; manage them in Computer Use settings.',
      'setup.limits.cloud': 'Audio goes to the speech provider selected in Voice Input and may be processed in the cloud. Transcripts become Session user messages.',
      'setup.limits.model': 'Screenshot observation requires a model route with image input. If images are refused, the agent can still use accessibility trees.',
    }

    const ZH = {
      panel: 'Deep Dive',
      'page.title': 'Deep Dive',
      'page.subtitle': '基于 Computer Use 的语音电脑控制',
      'bar.label': 'Deep Dive 语音',
      'bar.region': 'Deep Dive 语音控制',
      'bar.mode': '语音模式',
      'bar.mode.continuous': '连续聆听',
      'bar.mode.single': '单次',
      'bar.start': '开始聆听',
      'bar.record': '录音',
      'bar.cancel': '取消',
      'bar.stopListening': '停止聆听',
      'bar.stopRecord': '停止并发送',
      'bar.stopTask': '停止任务',
      'bar.stopSpeaking': '停止播报',
      'bar.options': '语音选项',
      'bar.options.endpoint': '静音判定',
      'bar.options.endpoint.ms': '{ms} 毫秒',
      'bar.options.bargeIn': '语音打断',
      'bar.options.liveCaptions': '实时字幕',
      'bar.options.screenFps': '屏幕采样',
      'bar.options.screenFps.value': '{fps} 帧/秒',
      'bar.preview': '听到：{text}',
      'bar.screen.attach': '附上截图',
      'bar.screen.attached': '已附截图',
      'bar.screen.busy': '正在读取剪贴板…',
      'bar.screen.clear': '移除截图',
      'bar.screen.hint': '先把截图放到剪贴板（macOS：Control+Shift+Command+4），再点此按钮，把图片附到下一条语音指令里。',
      'bar.screen.empty': '剪贴板里没有图片。',
      'bar.screen.error': '无法读取剪贴板截图：{message}',
      'bar.screen.tooLarge': '截图太大（上限 6 MB）。',
      'bar.live.start': '共享屏幕',
      'bar.live.stop': '停止共享',
      'bar.live.on': '屏幕共享中',
      'bar.live.hint': '共享主屏幕，把最新一帧作为截图随每条语音指令发送。需要 DSH Desktop。',
      'bar.live.unavailable': '当前环境无法进行屏幕捕获。',
      'bar.live.error': '屏幕捕获失败：{message}',
      'prompt.screenNote': '附图是当前屏幕流最近 {count} 帧的采样（由旧到新），请据此了解屏幕上正在显示的内容后再操作。',
      'bar.reply.on': '语音回复：开',
      'bar.reply.off': '语音回复：关',
      'bar.reply.hint': '每轮结束后用浏览器语音播报助手的最终回复，播报时暂停麦克风，结束后继续聆听。',
      'bar.status.idle': '可以开始语音控制',
      'bar.status.requesting': '正在请求麦克风…',
      'bar.status.listening': '正在聆听，说“停”可中止当前任务',
      'bar.status.recording': '正在录音，点击“停止并发送”',
      'bar.status.transcribing': '正在识别…',
      'bar.status.sending': '正在发送…',
      'bar.status.sent': '已发送',
      'bar.status.stopped': '任务已停止',
      'bar.status.speaking': '正在播报回复…',
      'bar.cuaOff': 'Computer Use 未开启。请在“插件”中打开 Computer use，并按系统提示授权。',
      'bar.cuaAction': '打开设置',
      'bar.voiceOff': '语音输入不可用。请在“插件”中启用 Voice Input。',
      'bar.voiceChecking': '正在检查语音输入…',
      'bar.voiceNotReady': '语音输入尚未就绪。请在“插件 > Voice Input”中准备或登录语音服务商。',
      'bar.voiceError': '检查语音输入失败：{message}',
      'bar.voiceAction': '打开设置',
      'bar.last': '上一句：{text}',
      'bar.emptyTranscript': '未识别到语音。',
      'bar.error.permission': '麦克风权限被拒绝。',
      'bar.error.device': '未找到麦克风。',
      'bar.error.recording': '录音失败。',
      'bar.error.unavailable': '无法使用麦克风采集。',
      'bar.error.unknown': '麦克风采集失败。',
      'bar.error.ended': '麦克风已断开。',
      'bar.error.encode': '无法编码录制的音频。',
      'bar.error.speech': '语音识别失败：{message}',
      'bar.error.speechSignIn': '语音识别需要登录 DeepSeek 账号或配置 API key。',
      'bar.error.speechUnavailable': '语音服务不可用或额度不足。',
      'bar.error.prompt': '发送指令失败：{message}',
      'bar.error.stop': '停止任务失败：{message}',
      'prompt.prefix': '[Deep Dive 语音指令]',
      'prompt.footer': '请立即使用 Computer Use 执行这条指令。先查看当前屏幕状态，操作后验证结果；回复保持简短；破坏性或不可逆操作请先询问。你的最终回复可能会被语音朗读：请用简短的纯文本句子，避免表格和代码块。',
      'setup.cua.title': 'Computer Use',
      'setup.cua.ready': 'Computer Use 已开启。',
      'setup.cua.off': 'Computer Use 未开启。请打开开关，并为它的助手授予 macOS“辅助功能”和“屏幕录制”权限。',
      'setup.cua.action': '打开 Computer Use 设置',
      'setup.voice.title': '语音输入',
      'setup.voice.ready': '就绪：{provider}',
      'setup.voice.off': '语音输入不可用。请启用 Voice Input 并准备语音服务商。',
      'setup.voice.checking': '正在检查语音输入…',
      'setup.voice.notReady': '语音输入尚未就绪。请准备或登录语音服务商。',
      'setup.voice.error': '状态检查失败：{message}',
      'setup.voice.action': '打开语音输入设置',
      'setup.voice.retry': '重新检查',
      'setup.ready.title': '开始前检查',
      'setup.start.title': '开始语音会话',
      'setup.start.body': '用 Deep Dive 预设新建会话可获得精简的电脑操作提示词；也可以打开任意普通会话，直接使用其上方的 Deep Dive 语音条。',
      'setup.start.button': '新建 Deep Dive 会话',
      'setup.start.hint': '每个普通会话的消息输入框上方都有 Deep Dive 语音条。',
      'setup.start.failed': '无法新建会话：{message}',
      'setup.steps.title': '使用语音条',
      'setup.steps.modes': '“连续聆听”会持续收音，每段话说完停顿一下就会自动发送；“单次”录制一段，点击“停止并发送”后发送。',
      'setup.steps.stop': '说“停”或“stop”可中止当前任务。“停止聆听”只关闭采集；“停止任务”会中止智能体。',
      'setup.steps.keep': '请保持 DSH 窗口打开，并停留在目标会话。切换页面或关闭页面会停止采集。',
      'setup.steps.reply': '打开“语音回复”后，Deep Dive 会朗读最终回复；播报期间会暂停麦克风，结束后自动恢复聆听。播报时大声说话可打断朗读并回到聆听。',
      'setup.steps.hotkey': 'DSH 获得焦点时，Option+Shift+Space（Windows/Linux 为 Alt+Shift+Space）可开始或停止聆听。可在“设置 → 快捷键”中搜索 Deep Dive 查看或修改。',
      'setup.steps.screenshot': '把截图放到剪贴板后，点击语音条上的“附上截图”，它就会随下一条语音指令一起发送。这是手动快照，不是持续屏幕视频。',
      'shortcut.toggle': 'Deep Dive：开始/停止聆听',
      'shortcut.unavailable': '请先打开带 Deep Dive 语音条的会话',
      'shortcut.notReady': 'Deep Dive 语音尚未就绪',
      'setup.limits.title': '边界说明',
      'setup.limits.video': '这不是 30 FPS 的持续桌面视频推流或原始音频 Token 流；语音会先转成文字，智能体再按需通过 Computer Use 读取屏幕。',
      'setup.limits.permissions': 'Computer Use 可以控制应用，其助手需要 macOS“辅助功能”和“屏幕录制”权限；请在 Computer Use 设置中管理。',
      'setup.limits.cloud': '音频会发送给在语音输入中选择的语音服务商，可能由云端处理。转写文本会成为会话中的用户消息。',
      'setup.limits.model': '屏幕截图需要支持图像输入的模型路由；如果模型拒绝图像，智能体仍可使用无障碍树。',
    }

    const CSS = `
.skydive-page, .skydive-page *, .skydive-voice-bar, .skydive-voice-bar * { box-sizing: border-box; }
.skydive-page button, .skydive-voice-bar button { -webkit-app-region: no-drag; }
.skydive-button { appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 28px; padding: 0 10px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; white-space: nowrap; }
.skydive-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
.skydive-button:disabled { opacity: 0.55; cursor: default; }
.skydive-button.small { min-height: 24px; height: 24px; padding: 0 8px; font-size: 11px; line-height: 16px; }
.skydive-button.primary { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 50%, var(--dsw-alias-border-l2)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-brand-primary); font-weight: 500; }
.skydive-button.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, var(--dsw-alias-bg-layer-1)); }
.skydive-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.skydive-page { display: flex; flex-direction: column; gap: 14px; height: 100%; min-height: 0; min-width: 0; padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) clamp(20px, 4vw, 48px) 22px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); font-size: 14px; line-height: 1.5; overflow: auto; }
.skydive-head { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.skydive-title-group { display: flex; align-items: center; gap: 10px; min-width: 0; }
.skydive-title-icon { display: inline-flex; color: var(--dsw-alias-brand-primary); flex: none; }
.skydive-title-group h1 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; letter-spacing: 0; }
.skydive-subtitle { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.skydive-body { display: flex; flex-direction: column; gap: 12px; width: 100%; max-width: 960px; min-width: 0; }
.skydive-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; align-items: start; }
.skydive-card { min-width: 0; padding: 14px 16px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-1); }
.skydive-card h2 { margin: 0 0 8px; font-size: 14px; line-height: 20px; font-weight: 500; }
.skydive-card p { margin: 0 0 8px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
.skydive-card p:last-child { margin-bottom: 0; }
.skydive-status-list { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.skydive-status { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.skydive-status-dot { flex: none; width: 8px; height: 8px; margin-top: 6px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }
.skydive-status[data-tone='ok'] .skydive-status-dot { background: var(--dsw-alias-state-success-primary); }
.skydive-status[data-tone='warn'] .skydive-status-dot { background: var(--dsw-alias-state-warn-primary); }
.skydive-status[data-tone='error'] .skydive-status-dot { background: var(--dsw-alias-state-error-primary); }
.skydive-status-main { flex: 1; min-width: 0; }
.skydive-status-title { font-size: 13px; line-height: 20px; font-weight: 500; }
.skydive-status-body { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
.skydive-status-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.skydive-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
.skydive-steps { display: flex; flex-direction: column; gap: 5px; margin: 0; padding-left: 18px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; }
.skydive-steps li { padding-left: 2px; }
.skydive-note { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.55; }
.skydive-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
.skydive-voice-bar { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 7px 10px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 18px; }
.skydive-voice-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.skydive-voice-brand { display: inline-flex; align-items: center; gap: 5px; flex: none; font-weight: 500; color: var(--dsw-alias-label-primary); }
.skydive-voice-brand-icon { display: inline-flex; color: var(--dsw-alias-brand-primary); flex: none; }
.skydive-voice-controls { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.skydive-voice-mode { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-2); }
.skydive-voice-mode .skydive-button { min-height: 22px; height: 22px; padding: 0 7px; border-color: transparent; background: transparent; font-size: 11px; }
.skydive-voice-mode .skydive-button[aria-pressed='true'] { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.skydive-voice-status { flex: 1; min-width: 132px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.skydive-voice-level { display: inline-flex; align-items: center; gap: 2px; flex: none; height: 16px; color: var(--dsw-alias-brand-primary); }
.skydive-voice-level > span { display: block; width: 2px; height: 16px; border-radius: 1px; background: currentColor; transform-origin: center; transform: scaleY(0.35); }
.skydive-voice-warning { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.skydive-voice-warning-text { flex: 1; min-width: 170px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.skydive-voice-last { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.skydive-voice-error { color: var(--dsw-alias-state-error-primary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.skydive-voice-options { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }
.skydive-voice-options > summary { cursor: pointer; width: fit-content; }
.skydive-voice-options-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding-top: 4px; }
.skydive-voice-options-row select, .skydive-voice-options-row input { font: inherit; color: inherit; }
@media (max-width: 680px) {
  .skydive-page { padding-left: 16px; padding-right: 16px; }
  .skydive-grid { grid-template-columns: minmax(0, 1fr); }
}
`

    function createSnapshotStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        getSnapshot: () => state,
        subscribe: (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set: (next) => {
          const value = typeof next === 'function' ? next(state) : next
          if (Object.is(value, state)) return
          state = value
          for (const listener of [...listeners]) listener()
        },
      }
    }

    function remoteResult(value) {
      if (value && typeof value === 'object' && typeof value.ok === 'boolean') return value
      return { ok: true, value }
    }

    function errorMessage(error) {
      if (!error) return 'Unknown error'
      if (typeof error.message === 'string' && error.message !== '') return error.message
      if (error.error && typeof error.error.message === 'string') return error.error.message
      if (typeof error === 'string') return error
      return 'Unknown error'
    }

    function readStoredFlag(key, fallback) {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return fallback
        const raw = window.localStorage.getItem(key)
        if (raw === '1' || raw === 'true') return true
        if (raw === '0' || raw === 'false') return false
      } catch { /* localStorage is optional */ }
      return fallback
    }

    function writeStoredFlag(key, value) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(key, value ? '1' : '0')
      } catch { /* localStorage is optional */ }
    }

    function readStoredScreenFps() {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_SCREEN_FPS
        const value = Number(window.localStorage.getItem(SCREEN_FPS_PREF_KEY))
        if (SCREEN_FPS_CHOICES.includes(value)) return value
      } catch { /* localStorage is optional */ }
      return DEFAULT_SCREEN_FPS
    }

    function readStoredEndpoint() {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return SILENCE_END_MS
        const value = Number(window.localStorage.getItem(ENDPOINT_PREF_KEY))
        if (ENDPOINT_CHOICES.includes(value)) return value
      } catch { /* localStorage is optional */ }
      return SILENCE_END_MS
    }

    function recordEventOf(record) {
      return record && record.type === 'event' && record.event ? record.event : record
    }

    function recordSeqOf(record) {
      const event = recordEventOf(record)
      return event && typeof event.seq === 'number' ? event.seq : 0
    }

    function assistantTextFromRecord(record) {
      const event = recordEventOf(record)
      if (!event || event.type !== 'assistant/message') return ''
      const message = event.data && event.data.message
      const content = message && message.content
      if (typeof content === 'string') return content.trim()
      if (!Array.isArray(content)) return ''
      const parts = []
      for (const block of content) {
        if (block && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
      }
      return parts.join('\n').trim()
    }

    function lastAssistantText(records) {
      if (!Array.isArray(records)) return ''
      const ordered = [...records].sort((a, b) => recordSeqOf(b) - recordSeqOf(a))
      for (const record of ordered) {
        const text = assistantTextFromRecord(record)
        if (text) return text
      }
      return ''
    }

    function promptContentWithImage(text, image) {
      const content = [{ type: 'text', text }]
      if (image && typeof image.data === 'string' && image.data !== '' && typeof image.mediaType === 'string') {
        content.push({ type: 'image', mediaType: image.mediaType, data: image.data, ...(image.name ? { name: image.name } : {}) })
      }
      return content
    }

    function voicePromptContent(text, attachedImage, screenFrames) {
      const content = promptContentWithImage(text, attachedImage)
      const frames = Array.isArray(screenFrames) ? screenFrames : (screenFrames ? [screenFrames] : [])
      for (const frame of frames) {
        if (frame && typeof frame.data === 'string' && frame.data !== '' && typeof frame.mediaType === 'string') {
          content.push({ type: 'image', mediaType: frame.mediaType, data: frame.data, ...(frame.name ? { name: frame.name } : {}) })
        }
      }
      return content
    }

    function spokenText(text) {
      let value = String(text || '')
      value = value.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, ' ')
      value = value.replace(/\x60([^\x60]+)\x60/g, '$1')
      value = value.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      value = value.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      value = value.replace(/https?:\/\/[^\s)]+/g, ' ')
      value = value.replace(/[*_#>|]+/g, ' ')
      value = value.replace(/\s+/g, ' ').trim()
      if (value.length > 1800) value = value.slice(0, 1800) + ' …'
      return value
    }

    function splitSpokenText(text) {
      const cleaned = spokenText(text)
      if (cleaned === '') return []
      const sentences = cleaned.match(/[^。！？!?]+[。！？!?]*/g) || [cleaned]
      const chunks = []
      for (const sentence of sentences) {
        let part = sentence.trim()
        while (part.length > 160) {
          let cut = Math.max(part.lastIndexOf('，', 150), part.lastIndexOf(',', 150), part.lastIndexOf(' ', 150), part.lastIndexOf('；', 150), part.lastIndexOf(';', 150))
          if (cut < 40) cut = 150
          chunks.push(part.slice(0, cut + 1).trim())
          part = part.slice(cut + 1).trim()
        }
        if (part) chunks.push(part)
      }
      return chunks.filter(Boolean)
    }

    function speechOutput() {
      if (typeof window === 'undefined') return null
      if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') return null
      return window.speechSynthesis
    }

    function speechLanguage(text) {
      const docLang = typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : ''
      if (/^zh/i.test(docLang) || /[\u3400-\u9fff]/.test(text)) return 'zh-CN'
      if (/^ja/i.test(docLang)) return 'ja-JP'
      return 'en-US'
    }

    function makeRequestId() {
      const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
      if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
      const bytes = new Uint8Array(16)
      if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') cryptoApi.getRandomValues(bytes)
      else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256)
      bytes[6] = (bytes[6] & 0x0f) | 0x40
      bytes[8] = (bytes[8] & 0x3f) | 0x80
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    }

    function currentTimeZone() {
      try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return undefined }
    }

    function normalizeSpeech(text) {
      return String(text).toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '')
    }

    const STOP_PHRASES = new Set([
      '停', '停一下', '停下来', '停停', '停停停', '停止', '停止操作', '暂停', '别动', '不要动',
      '住手', '停手', '取消', '取消当前任务', '取消任务', '停下', '先停', '先停下', '停一停',
      '等一等', '等一下', '等等', '别做了', '不要继续', '不用继续', '先别动', '先别做',
      'stop', 'stopnow', 'stopit', 'abort', 'cancel', 'halt', 'pause', 'holdon', 'wait',
    ])

    const STOP_PREFIXES = ['请你', '请', '麻烦你', '麻烦', 'please', '你', '先', '快', '赶紧', '马上', '立即']
    const STOP_SUFFIXES = ['吧', '啊', '呀', '嘛', '好吗', '好不好', '谢谢', 'please']

    function isStopPhrase(text) {
      const normalized = normalizeSpeech(text)
      if (normalized.length === 0) return false
      if (STOP_PHRASES.has(normalized)) return true
      let candidate = normalized
      for (let pass = 0; pass < 2; pass += 1) {
        let changed = false
        for (const prefix of STOP_PREFIXES) {
          if (candidate.startsWith(prefix) && candidate.length > prefix.length) {
            candidate = candidate.slice(prefix.length)
            changed = true
            break
          }
        }
        for (const suffix of STOP_SUFFIXES) {
          if (candidate.endsWith(suffix) && candidate.length > suffix.length) {
            candidate = candidate.slice(0, -suffix.length)
            changed = true
            break
          }
        }
        if (!changed) break
      }
      return STOP_PHRASES.has(candidate)
    }

    function micFailure(code) {
      const error = new Error(code)
      error.code = code
      return error
    }

    function micFailureCode(error) {
      const name = error && error.name
      if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission'
      if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'device'
      if (error && typeof error.code === 'string') return error.code
      return 'unavailable'
    }

    function micErrorKey(code) {
      if (code === 'permission') return 'bar.error.permission'
      if (code === 'device') return 'bar.error.device'
      if (code === 'recording') return 'bar.error.recording'
      if (code === 'unavailable') return 'bar.error.unavailable'
      if (code === 'ended') return 'bar.error.ended'
      if (code === 'encode') return 'bar.error.encode'
      return 'bar.error.unknown'
    }

    function encodeWave(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2)
      const view = new DataView(bytes.buffer)
      const writeText = (offset, text) => {
        for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i)
      }
      writeText(0, 'RIFF')
      view.setUint32(4, bytes.length - 8, true)
      writeText(8, 'WAVE')
      writeText(12, 'fmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, 16000, true)
      view.setUint32(28, 32000, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      writeText(36, 'data')
      view.setUint32(40, samples.length * 2, true)
      for (let i = 0; i < samples.length; i += 1) {
        const value = Math.max(-1, Math.min(1, samples[i]))
        view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true)
      }
      return bytes
    }

    function audioBase64(bytes) {
      let text = ''
      for (let i = 0; i < bytes.length; i += 0x2000) {
        text += String.fromCharCode(...bytes.subarray(i, i + 0x2000))
      }
      return btoa(text)
    }

    async function acquireMicrophone() {
      const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
      if (!media || typeof media.getUserMedia !== 'function') throw micFailure('unavailable')
      try {
        return await media.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false,
        })
      } catch (error) {
        throw micFailure(micFailureCode(error))
      }
    }

    async function createAudioCapture(stream) {
      if (typeof AudioContext === 'undefined') throw micFailure('unavailable')
      const context = new AudioContext()
      if (context.state === 'suspended') {
        try { await context.resume() } catch { /* keep going; analysis can still work */ }
      }
      const analyser = context.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.2
      const source = context.createMediaStreamSource(stream)
      source.connect(analyser)
      return { context, analyser, source, samples: new Float32Array(analyser.fftSize) }
    }

    function measureLevel(analyser, samples) {
      analyser.getFloatTimeDomainData(samples)
      let sum = 0
      for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i]
      return Math.sqrt(sum / samples.length)
    }

    function nowMs() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()
    }

    function beginRecorder(stream) {
      if (typeof MediaRecorder === 'undefined') throw micFailure('unavailable')
      const chunks = []
      const recorder = new MediaRecorder(stream)
      let resolveBlob
      let rejectBlob
      const blob = new Promise((resolve, reject) => { resolveBlob = resolve; rejectBlob = reject })
      // A disposed recorder can reject this promise with nobody awaiting it.
      void blob.catch(() => {})
      let settled = false
      const settle = (callback, value) => {
        if (settled) return
        settled = true
        callback(value)
      }
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => settle(resolveBlob, new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
      recorder.onerror = () => settle(rejectBlob, micFailure('recording'))
      recorder.start(500)
      return {
        recorder,
        blob,
        startedAt: nowMs(),
        snapshot: () => new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }),
      }
    }

    async function stopRecorder(segment) {
      const recorder = segment.recorder
      try { if (recorder.state !== 'inactive') recorder.stop() } catch { /* onstop still settles an active recorder */ }
      return await segment.blob
    }

    async function waveFromBlob(context, blob, maxSeconds) {
      if (!blob || blob.size === 0) throw micFailure('recording')
      let decoded
      try { decoded = await context.decodeAudioData(await blob.arrayBuffer()) } catch { throw micFailure('recording') }
      if (!decoded || !(decoded.duration > 0)) throw micFailure('recording')
      const seconds = Math.max(0.1, Math.min(decoded.duration, maxSeconds))
      const frames = Math.max(1, Math.floor(seconds * 16000))
      const offline = new OfflineAudioContext(1, frames, 16000)
      const source = offline.createBufferSource()
      source.buffer = decoded
      source.connect(offline.destination)
      source.start()
      const resampled = await offline.startRendering()
      return audioBase64(encodeWave(resampled.getChannelData(0)))
    }

    function stopTracks(stream) {
      if (!stream) return
      for (const track of stream.getTracks()) {
        try { track.stop() } catch { /* already stopped */ }
      }
    }

    class SingleCapture {
      constructor() {
        this.disposed = false
        this.stream = null
        this.context = null
        this.source = null
        this.analyser = null
        this.samples = null
        this.segment = null
      }

      async start() {
        if (this.disposed) throw micFailure('cancelled')
        const stream = await acquireMicrophone()
        if (this.disposed) { stopTracks(stream); throw micFailure('cancelled') }
        this.stream = stream
        const capture = await createAudioCapture(stream)
        this.context = capture.context
        this.source = capture.source
        this.analyser = capture.analyser
        this.samples = capture.samples
        if (this.disposed) { await this.dispose(); throw micFailure('cancelled') }
        this.segment = beginRecorder(stream)
      }

      level() {
        if (!this.analyser || !this.samples) return 0
        return measureLevel(this.analyser, this.samples)
      }

      async stop() {
        const segment = this.segment
        if (!segment) throw micFailure('recording')
        this.segment = null
        try {
          const blob = await stopRecorder(segment)
          if (!this.context) throw micFailure('recording')
          return await waveFromBlob(this.context, blob, MAX_AUDIO_SECONDS)
        } finally {
          await this.dispose()
        }
      }

      async dispose() {
        if (this.disposed) return
        this.disposed = true
        if (this.segment) {
          try { if (this.segment.recorder.state !== 'inactive') this.segment.recorder.stop() } catch { /* ignore */ }
          this.segment = null
        }
        stopTracks(this.stream)
        this.stream = null
        const context = this.context
        this.context = null
        this.source = null
        this.analyser = null
        this.samples = null
        if (context) {
          try { await context.close() } catch { /* ignore */ }
        }
      }
    }

    class ContinuousCapture {
      constructor(callbacks) {
        this.callbacks = callbacks
        this.disposed = false
        this.paused = false
        this.silenceEndMs = typeof callbacks.silenceEndMs === 'number' ? callbacks.silenceEndMs : SILENCE_END_MS
        this.bargeInFrames = 0
        this.stream = null
        this.context = null
        this.source = null
        this.analyser = null
        this.samples = null
        this.segment = null
        this.timer = null
        this.noiseFloor = 0.004
        this.speechStarted = false
        this.speechFrames = 0
        this.lastSpeechAt = 0
        this.lastPreviewAt = 0
        this.previewPending = false
        this.trackEndHandler = () => {
          if (!this.disposed) this.callbacks.onError('ended')
        }
      }

      async start() {
        if (this.disposed) throw micFailure('cancelled')
        const stream = await acquireMicrophone()
        if (this.disposed) { stopTracks(stream); throw micFailure('cancelled') }
        this.stream = stream
        const capture = await createAudioCapture(stream)
        this.context = capture.context
        this.source = capture.source
        this.analyser = capture.analyser
        this.samples = capture.samples
        if (this.disposed) { await this.dispose(); throw micFailure('cancelled') }
        for (const track of stream.getAudioTracks()) track.addEventListener('ended', this.trackEndHandler)
        this.beginSegment()
        this.timer = setInterval(() => this.tick(), VAD_POLL_MS)
      }

      level() {
        if (!this.analyser || !this.samples) return 0
        return measureLevel(this.analyser, this.samples)
      }

      requestPreview() {
        if (this.previewPending || this.disposed || this.paused || !this.segment || !this.context) return
        const segment = this.segment
        if (typeof segment.snapshot !== 'function') return
        const blob = segment.snapshot()
        if (!blob || blob.size === 0) return
        this.previewPending = true
        void waveFromBlob(this.context, blob, MAX_AUDIO_SECONDS).then((audioBase64) => {
          if (!this.disposed && !this.paused && this.segment === segment) {
            try { this.callbacks.onPreview(audioBase64) } catch { /* listener failure is contained */ }
          }
        }).catch(() => { /* an incomplete recorder snapshot may not decode yet */ }).finally(() => { this.previewPending = false })
      }

      pause() {
        if (this.disposed || this.paused) return
        this.paused = true
        this.bargeInFrames = 0
        this.speechStarted = false
        this.speechFrames = 0
        this.lastSpeechAt = 0
        const segment = this.segment
        this.segment = null
        if (segment) {
          try { if (segment.recorder.state !== 'inactive') segment.recorder.stop() } catch { /* ignore */ }
        }
      }

      resume() {
        if (this.disposed || !this.paused) return
        this.paused = false
        try { this.beginSegment() } catch { this.callbacks.onError('recording') }
      }

      beginSegment() {
        this.segment = beginRecorder(this.stream)
        this.speechStarted = false
        this.speechFrames = 0
        this.lastSpeechAt = 0
        this.lastPreviewAt = nowMs()
      }

      tick() {
        if (this.disposed) return
        if (this.paused) {
          if (typeof this.callbacks.onBargeIn === 'function' && this.analyser && this.samples) {
            const level = this.level()
            const gate = Math.max(0.045, this.noiseFloor * 5)
            if (level >= gate) this.bargeInFrames += 1
            else this.bargeInFrames = 0
            if (this.bargeInFrames >= 4) {
              this.bargeInFrames = 0
              try { this.callbacks.onBargeIn() } catch { /* listener failure is contained */ }
            }
          }
          return
        }
        if (!this.segment || !this.analyser || !this.samples) return
        const level = this.level()
        const now = nowMs()
        const elapsed = now - this.segment.startedAt
        const startGate = Math.max(0.018, Math.min(0.08, this.noiseFloor * 3.5 + 0.004))
        const endGate = Math.max(0.011, Math.min(0.06, this.noiseFloor * 2.4 + 0.002))
        if (!this.speechStarted) {
          if (level < startGate) {
            this.noiseFloor = this.noiseFloor * 0.97 + level * 0.03
            this.speechFrames = 0
          } else {
            this.speechFrames += 1
            if (this.speechFrames >= 2) {
              this.speechStarted = true
              this.lastSpeechAt = now
              this.lastPreviewAt = now
              try { if (typeof this.callbacks.onSpeechStart === 'function') this.callbacks.onSpeechStart() } catch { /* listener failure is contained */ }
            }
          }
          if (!this.speechStarted && elapsed >= MAX_NO_SPEECH_MS) {
            this.rotate(false)
            return
          }
        } else {
          if (typeof this.callbacks.onPreview === 'function' && now - this.lastPreviewAt >= PREVIEW_INTERVAL_MS) {
            this.lastPreviewAt = now
            this.requestPreview()
          }
          if (level >= endGate) this.lastSpeechAt = now
          else if (now - this.lastSpeechAt >= this.silenceEndMs) {
            this.rotate(true)
            return
          }
          if (elapsed >= MAX_SEGMENT_MS) {
            this.rotate(true)
            return
          }
        }
      }

      rotate(emit) {
        if (this.disposed || !this.stream || !this.segment) return
        const previous = this.segment
        try {
          this.beginSegment()
        } catch {
          if (!this.disposed) this.callbacks.onError('recording')
          return
        }
        try { if (previous.recorder.state !== 'inactive') previous.recorder.stop() } catch { /* ignore */ }
        previous.blob.then(async (blob) => {
          if (this.disposed || this.paused || !emit || !blob || blob.size === 0) return
          try {
            const audio = await waveFromBlob(this.context, blob, MAX_AUDIO_SECONDS)
            if (!this.disposed) this.callbacks.onSegment(audio)
          } catch {
            if (!this.disposed) this.callbacks.onError('encode')
          }
        }).catch(() => { /* disposal can reject an abandoned segment */ })
      }

      async dispose() {
        if (this.disposed) return
        this.disposed = true
        if (this.timer !== null) {
          clearInterval(this.timer)
          this.timer = null
        }
        if (this.segment) {
          try { if (this.segment.recorder.state !== 'inactive') this.segment.recorder.stop() } catch { /* ignore */ }
          this.segment = null
        }
        if (this.stream) {
          for (const track of this.stream.getAudioTracks()) track.removeEventListener('ended', this.trackEndHandler)
        }
        stopTracks(this.stream)
        this.stream = null
        const context = this.context
        this.context = null
        this.source = null
        this.analyser = null
        this.samples = null
        if (context) {
          try { await context.close() } catch { /* ignore */ }
        }
      }
    }

    function fallbackT(key, vars) {
      let text = EN[key] !== undefined ? EN[key] : key
      if (vars) {
        for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
      }
      return text
    }

    const EMPTY_SPEECH = { connected: false, loading: false, ready: false, catalog: null, error: null }

    function useStoreSnapshot(subscribe, getSnapshot) {
      const [value, setValue] = useState(getSnapshot)
      useEffect(() => {
        let active = true
        const sync = () => { if (active) setValue(getSnapshot()) }
        sync()
        const dispose = subscribe(sync)
        return () => {
          active = false
          if (typeof dispose === 'function') dispose()
        }
      }, [subscribe, getSnapshot])
      return value
    }

    function speechFailureText(t, failure) {
      const code = failure && failure.code === 'speech/transcription-failed'
        ? failure.details && failure.details.code
        : failure && failure.code
      if (code === 'sign-in-required') return t('bar.error.speechSignIn')
      if (code === 'service-unavailable' || code === 'quota-exceeded') return t('bar.error.speechUnavailable')
      return t('bar.error.speech', { message: errorMessage(failure) })
    }

    function SkydiveIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 18
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': true,
        focusable: false,
        style: { display: 'block' },
      },
      h('rect', { x: 9.6, y: 5.2, width: 7.2, height: 13.2, rx: 3.6, fill: 'currentColor' }),
      h('path', { d: 'M7.2 15.2a6.2 6.2 0 0 0 12.4 0', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' }),
      h('path', { d: 'M13.2 21.6v3.6M9.8 25.4h6.8', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' }),
      h('path', { d: 'M21.7 15.4 29.4 27l-4.1-.6 1.3 4.2-2.8.9-1.4-4.3-2.7 2.2z', fill: 'currentColor', opacity: 0.75 }))
    }

    function LevelBars({ getLevel, active }) {
      const barsRef = useRef([])
      const getLevelRef = useRef(getLevel)
      getLevelRef.current = getLevel
      useEffect(() => {
        const bars = barsRef.current.filter(Boolean)
        if (bars.length === 0) return undefined
        if (!active) {
          bars.forEach((bar, index) => { bar.style.transform = `scaleY(${0.35 + (index % 2) * 0.12})` })
          return undefined
        }
        if (typeof window === 'undefined') return undefined
        const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (reduced) {
          bars.forEach((bar) => { bar.style.transform = 'scaleY(0.55)' })
          return undefined
        }
        let cancelled = false
        let frame = 0
        const tick = () => {
          if (cancelled) return
          const raw = Number(getLevelRef.current ? getLevelRef.current() : 0)
          const level = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0
          const energy = Math.min(1, level * 18)
          const clock = performance.now() / 180
          bars.forEach((bar, index) => {
            const wave = 0.35 + 0.65 * energy * (0.65 + 0.35 * Math.sin(clock + index * 1.7))
            bar.style.transform = `scaleY(${Math.max(0.18, Math.min(1, wave)).toFixed(2)})`
          })
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => {
          cancelled = true
          cancelAnimationFrame(frame)
        }
      }, [active])
      return h('span', { className: 'skydive-voice-level', 'aria-hidden': true },
        [0, 1, 2, 3, 4].map((index) => h('span', {
          key: index,
          ref: (node) => { barsRef.current[index] = node },
        })))
    }

    function SkydiveVoiceDock(props) {
      const hidden = props.useSession((state) => Boolean(state && (state.subagent || state.removed)))
      if (hidden) return null
      return h(SkydiveVoiceBar, props)
    }

    function SkydiveVoiceBar(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT
      const cuaEnabled = useStoreSnapshot(props.subscribeCua, props.getCuaEnabled) === true
      const speech = useStoreSnapshot(props.subscribeSpeech, props.getSpeechSnapshot) || EMPTY_SPEECH
      const running = props.useSession((state) => Boolean(state && state.running)) === true

      const [mode, setMode] = useState(CONTINUOUS)
      const [active, setActive] = useState(false)
      const [phase, setPhase] = useState('idle')
      const [error, setError] = useState('')
      const [lastText, setLastText] = useState('')
      const [readReplies, setReadReplies] = useState(() => readStoredFlag(REPLY_PREF_KEY, true))
      const [endpointMs, setEndpointMs] = useState(() => readStoredEndpoint())
      const [bargeIn, setBargeIn] = useState(() => readStoredFlag(BARGE_IN_PREF_KEY, true))
      const [clipboardImage, setClipboardImage] = useState(null)
      const [clipboardBusy, setClipboardBusy] = useState(false)
      const [screenSharing, setScreenSharing] = useState(false)
      const [screenFps, setScreenFps] = useState(() => readStoredScreenFps())
      const [liveCaptions, setLiveCaptions] = useState(() => readStoredFlag(LIVE_CAPTIONS_PREF_KEY, true))
      const [previewText, setPreviewText] = useState('')

      const activeRef = useRef(false)
      const phaseRef = useRef('idle')
      const runRef = useRef(0)
      const engineRef = useRef(null)
      const singleRef = useRef(null)
      const singleTimerRef = useRef(null)
      const jobsRef = useRef(new Set())
      const jobChainRef = useRef(Promise.resolve())
      const pendingRef = useRef(0)
      const mountedRef = useRef(true)
      const sessionRef = useRef(props.sessionId)
      const propsRef = useRef(props)
      const runningRef = useRef(running)
      const tRef = useRef(t)
      const modeRef = useRef(mode)
      const haltRef = useRef(() => {})
      const finishSingleRef = useRef(null)
      const voiceReadyRef = useRef(false)
      const readRepliesRef = useRef(readReplies)
      const endpointRef = useRef(endpointMs)
      const bargeInRef = useRef(bargeIn)
      const clipboardImageRef = useRef(null)
      const clipboardBusyRef = useRef(false)
      const screenStreamRef = useRef(null)
      const screenVideoRef = useRef(null)
      const screenTimerRef = useRef(null)
      const screenFramesRef = useRef([])
      const screenFpsRef = useRef(screenFps)
      const screenCapturePendingRef = useRef(false)
      const awaitingReplyRef = useRef(null)
      const wasRunningRef = useRef(running)
      const speechRunRef = useRef(0)
      const speechSuspendedRef = useRef(false)
      const primaryRef = useRef(null)
      const liveCaptionsRef = useRef(liveCaptions)
      const previewSeqRef = useRef(0)

      const voiceReady = cuaEnabled && speech.connected && speech.ready
      voiceReadyRef.current = voiceReady
      propsRef.current = props
      runningRef.current = running
      tRef.current = t
      modeRef.current = mode
      readRepliesRef.current = readReplies
      endpointRef.current = endpointMs
      bargeInRef.current = bargeIn
      clipboardImageRef.current = clipboardImage
      liveCaptionsRef.current = liveCaptions
      screenFpsRef.current = screenFps

      function updatePhase(next) {
        phaseRef.current = next
        if (mountedRef.current) setPhase(next)
      }

      function queuePreview(audioBase64, run) {
        if (!liveCaptionsRef.current || runRef.current !== run) return
        const token = ++previewSeqRef.current
        void (async () => {
          try {
            const result = remoteResult(await propsRef.current.transcribe({ audioBase64 }, undefined))
            if (runRef.current !== run || token !== previewSeqRef.current) return
            if (result.ok && result.value && typeof result.value.text === 'string' && mountedRef.current) {
              setPreviewText(result.value.text.trim())
            }
          } catch { /* live captions are optional */ }
        })()
      }

      function endReplySpeechTurn() {
        if (!speechSuspendedRef.current) return
        speechSuspendedRef.current = false
        const engine = engineRef.current
        if (engine && activeRef.current && modeRef.current === CONTINUOUS && typeof engine.resume === 'function') {
          engine.resume()
          updatePhase('listening')
        } else {
          updatePhase('sent')
        }
      }

      function cancelReplySpeech() {
        speechRunRef.current += 1
        try {
          if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') window.speechSynthesis.cancel()
        } catch { /* ignore */ }
        endReplySpeechTurn()
        if (phaseRef.current === 'speaking') updatePhase(activeRef.current ? 'listening' : 'sent')
      }

      function speakReply(text) {
        if (!readRepliesRef.current) return
        const synth = speechOutput()
        if (!synth) return
        const chunks = splitSpokenText(text)
        if (chunks.length === 0) return
        const token = ++speechRunRef.current
        try { if (typeof synth.cancel === 'function') synth.cancel() } catch { /* ignore */ }
        const engine = engineRef.current
        if (engine && activeRef.current && modeRef.current === CONTINUOUS && typeof engine.pause === 'function') {
          engine.pause()
          speechSuspendedRef.current = true
        }
        updatePhase('speaking')
        let index = 0
        let settled = false
        let watchdog = null
        const finish = () => {
          if (settled) return
          settled = true
          if (watchdog !== null) { clearTimeout(watchdog); watchdog = null }
          if (speechRunRef.current !== token) return
          if (speechSuspendedRef.current) {
            speechSuspendedRef.current = false
            const current = engineRef.current
            if (current && activeRef.current && modeRef.current === CONTINUOUS && typeof current.resume === 'function') {
              current.resume()
              updatePhase('listening')
            } else {
              updatePhase('sent')
            }
          } else {
            updatePhase(activeRef.current && modeRef.current === CONTINUOUS ? 'listening' : 'sent')
          }
        }
        const next = () => {
          if (speechRunRef.current !== token) return
          if (index >= chunks.length) { finish(); return }
          let utterance
          try { utterance = new window.SpeechSynthesisUtterance(chunks[index]) } catch { finish(); return }
          index += 1
          utterance.lang = speechLanguage(text)
          utterance.rate = 1.05
          utterance.onend = next
          utterance.onerror = next
          if (watchdog !== null) clearTimeout(watchdog)
          watchdog = setTimeout(() => { try { synth.cancel() } catch { /* ignore */ } finish() }, 30000)
          try { synth.speak(utterance) } catch { finish() }
        }
        try { if (typeof synth.resume === 'function') synth.resume() } catch { /* ignore */ }
        next()
      }

      function haltCapture() {
        runRef.current += 1
        activeRef.current = false
        previewSeqRef.current += 1
        if (mountedRef.current) setPreviewText('')
        awaitingReplyRef.current = null
        cancelReplySpeech()
        pendingRef.current = 0
        for (const controller of jobsRef.current) {
          try { controller.abort() } catch { /* ignore */ }
        }
        jobsRef.current.clear()
        jobChainRef.current = Promise.resolve()
        if (singleTimerRef.current !== null) {
          clearTimeout(singleTimerRef.current)
          singleTimerRef.current = null
        }
        const continuous = engineRef.current
        engineRef.current = null
        if (continuous) void continuous.dispose()
        const single = singleRef.current
        singleRef.current = null
        if (single) void single.dispose()
      }

      haltRef.current = haltCapture

      function stopAll() {
        haltCapture()
        if (mountedRef.current) {
          setActive(false)
          updatePhase('idle')
        }
      }

      useEffect(() => {
        mountedRef.current = true
        return () => {
          mountedRef.current = false
          haltRef.current()
          stopScreenStream()
        }
      }, [])

      useEffect(() => {
        if (sessionRef.current === props.sessionId) return
        sessionRef.current = props.sessionId
        haltRef.current()
        setActive(false)
        updatePhase('idle')
        setError('')
        setLastText('')
        setPreviewText('')
        clipboardImageRef.current = null
        setClipboardImage(null)
        stopScreenStream()
      }, [props.sessionId])

      useEffect(() => {
        if (voiceReady) return
        if (!activeRef.current && jobsRef.current.size === 0) return
        haltCapture()
        setActive(false)
        updatePhase('idle')
      }, [voiceReady])

      useEffect(() => {
        if (typeof props.refreshSpeech === 'function') void props.refreshSpeech()
        const onFocus = () => {
          if (!activeRef.current && typeof props.refreshSpeech === 'function') void props.refreshSpeech()
        }
        if (typeof window !== 'undefined') {
          window.addEventListener('focus', onFocus)
          return () => window.removeEventListener('focus', onFocus)
        }
        return undefined
      }, [props.refreshSpeech])

      useEffect(() => {
        const was = wasRunningRef.current
        wasRunningRef.current = running
        if (!was || running) return
        const pending = awaitingReplyRef.current
        awaitingReplyRef.current = null
        if (pending && pending.sessionId === propsRef.current.sessionId && readRepliesRef.current) {
          void deliverReply(pending)
        }
      }, [running])

      async function deliverReply(pending) {
        if (typeof propsRef.current.waitReply !== 'function') return
        const controller = new AbortController()
        jobsRef.current.add(controller)
        try {
          let afterSeq = pending.afterSeq
          for (let attempt = 0; attempt < 2; attempt += 1) {
            const result = remoteResult(await propsRef.current.waitReply({
              sessionId: pending.sessionId,
              afterSeq,
              timeoutMs: 1000,
              maxMessages: 8,
            }, controller.signal))
            if (!result.ok) return
            const value = result.value
            const text = lastAssistantText(value && value.output && value.output.records)
            if (text) {
              if (pending.sessionId === propsRef.current.sessionId && readRepliesRef.current) speakReply(text)
              return
            }
            if (!value || value.reason !== 'timeout') return
            if (value.state && typeof value.state.cursor === 'number') afterSeq = Math.max(afterSeq, value.state.cursor)
          }
        } catch { /* reply reading is optional */ }
        finally { jobsRef.current.delete(controller) }
      }

      function beginRun() {
        runRef.current += 1
        const run = runRef.current
        activeRef.current = true
        pendingRef.current = 0
        jobChainRef.current = Promise.resolve()
        if (singleTimerRef.current !== null) {
          clearTimeout(singleTimerRef.current)
          singleTimerRef.current = null
        }
        if (mountedRef.current) {
          setActive(true)
          setError('')
          setLastText('')
        }
        updatePhase('requesting')
        return run
      }

      async function runOne(audioBase64, run) {
        if (runRef.current !== run) return { ok: false, cancelled: true }
        setError('')
        updatePhase('transcribing')
        const controller = new AbortController()
        jobsRef.current.add(controller)
        try {
          let speechResult
          try {
            speechResult = await propsRef.current.transcribe({ audioBase64 }, controller.signal)
          } catch (failure) {
            if (runRef.current !== run || controller.signal.aborted) return { ok: false, cancelled: true }
            if (mountedRef.current) setError(speechFailureText(tRef.current, failure))
            return { ok: false }
          }
          if (runRef.current !== run) return { ok: false, cancelled: true }
          const speech = remoteResult(speechResult)
          if (!speech.ok) {
            if (mountedRef.current) setError(speechFailureText(tRef.current, speech.error))
            return { ok: false }
          }
          const transcript = speech.value && typeof speech.value.text === 'string' ? speech.value.text.trim() : ''
          if (transcript === '') return { ok: true, empty: true }
          if (isStopPhrase(transcript)) {
            if (mountedRef.current) setLastText(transcript)
            let cancelResult
            try {
              cancelResult = await propsRef.current.cancelSession({ sessionId: propsRef.current.sessionId })
            } catch (failure) {
              if (runRef.current !== run) return { ok: false, cancelled: true }
              if (mountedRef.current) setError(tRef.current('bar.error.stop', { message: errorMessage(failure) }))
              return { ok: false }
            }
            if (runRef.current !== run) return { ok: false, cancelled: true }
            const cancelled = remoteResult(cancelResult)
            if (!cancelled.ok) {
              if (mountedRef.current) setError(tRef.current('bar.error.stop', { message: errorMessage(cancelled.error) }))
              return { ok: false }
            }
            return { ok: true, stopped: true }
          }
          if (mountedRef.current) setLastText(transcript)
          if (mountedRef.current) setPreviewText('')
          updatePhase('sending')
          const screenFrames = screenStreamRef.current ? screenFramesRef.current.slice(-SCREEN_SAMPLE_LIMIT) : []
          let promptText = `${tRef.current('prompt.prefix')} ${transcript}\n\n${tRef.current('prompt.footer')}`
          if (screenFrames.length > 0) promptText += `\n\n${tRef.current('prompt.screenNote', { count: screenFrames.length })}`
          const attachedImage = clipboardImageRef.current
          const promptContent = voicePromptContent(promptText, attachedImage, screenFrames)
          const request = {
            requestId: makeRequestId(),
            sessionId: propsRef.current.sessionId,
            mode: runningRef.current ? 'steer' : 'queue',
            content: promptContent,
          }
          const timeZone = currentTimeZone()
          if (timeZone) request.clientTimeZone = timeZone
          let replyBaseline = -1
          if (readRepliesRef.current && speechOutput() !== null && typeof propsRef.current.sessionState === 'function') {
            try {
              const stateResult = remoteResult(await propsRef.current.sessionState({ sessionId: request.sessionId }, controller.signal))
              if (stateResult.ok && stateResult.value && typeof stateResult.value.cursor === 'number') replyBaseline = stateResult.value.cursor
            } catch { /* reply read-aloud is optional */ }
          }
          let promptResult
          try {
            promptResult = await propsRef.current.promptSession(request, controller.signal)
          } catch (failure) {
            if (runRef.current !== run || controller.signal.aborted) return { ok: false, cancelled: true }
            if (mountedRef.current) setError(tRef.current('bar.error.prompt', { message: errorMessage(failure) }))
            return { ok: false }
          }
          if (runRef.current !== run) return { ok: false, cancelled: true }
          const prompt = remoteResult(promptResult)
          if (!prompt.ok) {
            if (mountedRef.current) setError(tRef.current('bar.error.prompt', { message: errorMessage(prompt.error) }))
            return { ok: false }
          }
          if (replyBaseline >= 0 && readRepliesRef.current && speechOutput() !== null) {
            awaitingReplyRef.current = { afterSeq: replyBaseline, sessionId: request.sessionId }
          }
          if (attachedImage && clipboardImageRef.current === attachedImage) {
            clipboardImageRef.current = null
            if (mountedRef.current) setClipboardImage(null)
          }
          return { ok: true, sent: true }
        } finally {
          jobsRef.current.delete(controller)
        }
      }

      function enqueue(audioBase64, run) {
        if (runRef.current !== run) return
        pendingRef.current += 1
        jobChainRef.current = jobChainRef.current.then(async () => {
          if (runRef.current !== run) return
          await runOne(audioBase64, run)
        }).catch(() => {}).finally(() => {
          if (runRef.current === run) {
            pendingRef.current = Math.max(0, pendingRef.current - 1)
            if (activeRef.current && pendingRef.current === 0) updatePhase('listening')
          }
        })
      }

      function handleCaptureError(code, run) {
        if (runRef.current !== run) return
        haltCapture()
        if (mountedRef.current) {
          setActive(false)
          updatePhase('idle')
          setError(tRef.current(micErrorKey(code)))
        }
      }

      async function startContinuous() {
        if (activeRef.current) return
        const run = beginRun()
        const engine = new ContinuousCapture({
          onSegment: (audioBase64) => enqueue(audioBase64, run),
          onError: (code) => handleCaptureError(code, run),
          silenceEndMs: endpointRef.current,
          onBargeIn: () => { if (bargeInRef.current && phaseRef.current === 'speaking') cancelReplySpeech() },
          onPreview: (audioBase64) => queuePreview(audioBase64, run),
          onSpeechStart: () => { if (mountedRef.current) setPreviewText('') },
        })
        engineRef.current = engine
        try {
          await engine.start()
          if (runRef.current !== run || engineRef.current !== engine) {
            void engine.dispose()
            return
          }
          updatePhase('listening')
        } catch (failure) {
          if (runRef.current !== run) {
            void engine.dispose()
            return
          }
          if (engineRef.current === engine) engineRef.current = null
          activeRef.current = false
          if (mountedRef.current) {
            setActive(false)
            updatePhase('idle')
            setError(tRef.current(micErrorKey(micFailureCode(failure))))
          }
          void engine.dispose()
        }
      }

      async function startSingle() {
        if (activeRef.current) return
        const run = beginRun()
        const engine = new SingleCapture()
        singleRef.current = engine
        try {
          await engine.start()
          if (runRef.current !== run || singleRef.current !== engine) {
            void engine.dispose()
            return
          }
          updatePhase('recording')
          singleTimerRef.current = setTimeout(() => {
            singleTimerRef.current = null
            if (runRef.current === run && typeof finishSingleRef.current === 'function') void finishSingleRef.current()
          }, MAX_RECORD_MS)
        } catch (failure) {
          if (runRef.current !== run) {
            void engine.dispose()
            return
          }
          if (singleRef.current === engine) singleRef.current = null
          activeRef.current = false
          if (mountedRef.current) {
            setActive(false)
            updatePhase('idle')
            setError(tRef.current(micErrorKey(micFailureCode(failure))))
          }
          void engine.dispose()
        }
      }

      async function finishSingle() {
        const engine = singleRef.current
        if (!engine) return
        singleRef.current = null
        if (singleTimerRef.current !== null) {
          clearTimeout(singleTimerRef.current)
          singleTimerRef.current = null
        }
        activeRef.current = false
        if (mountedRef.current) {
          setActive(false)
          setError('')
          updatePhase('transcribing')
        }
        const run = runRef.current
        let audio
        try {
          audio = await engine.stop()
        } catch (failure) {
          if (runRef.current !== run) return
          if (mountedRef.current) {
            setError(tRef.current(micErrorKey(micFailureCode(failure))))
            updatePhase('idle')
          }
          return
        }
        if (runRef.current !== run) return
        const outcome = await runOne(audio, run)
        if (runRef.current !== run || !mountedRef.current) return
        if (outcome.cancelled) { updatePhase('idle'); return }
        if (outcome.empty) { setError(tRef.current('bar.emptyTranscript')); updatePhase('idle'); return }
        if (outcome.stopped) { updatePhase('stopped'); return }
        if (outcome.ok) { updatePhase('sent'); return }
        updatePhase('idle')
      }
      finishSingleRef.current = finishSingle

      async function stopTask() {
        setError('')
        try {
          const result = remoteResult(await propsRef.current.cancelSession({ sessionId: propsRef.current.sessionId }))
          if (!result.ok && mountedRef.current) setError(tRef.current('bar.error.stop', { message: errorMessage(result.error) }))
        } catch (failure) {
          if (mountedRef.current) setError(tRef.current('bar.error.stop', { message: errorMessage(failure) }))
        }
      }

      function onPrimary() {
        if (!voiceReadyRef.current) return
        if (activeRef.current) {
          if (phaseRef.current === 'requesting') {
            setError('')
            stopAll()
            return
          }
          if (phaseRef.current === 'speaking') {
            setError('')
            cancelReplySpeech()
            return
          }
          if (modeRef.current === SINGLE) {
            if (phaseRef.current === 'recording') void finishSingleRef.current?.()
            else stopAll()
            return
          }
          setError('')
          stopAll()
          return
        }
        if (phaseRef.current === 'transcribing' || phaseRef.current === 'sending' || phaseRef.current === 'speaking') return
        if (modeRef.current === SINGLE) void startSingle()
        else void startContinuous()
      }

      function chooseMode(next) {
        if (activeRef.current || phaseRef.current === 'transcribing' || phaseRef.current === 'sending') return
        modeRef.current = next
        setMode(next)
        setError('')
      }

      primaryRef.current = onPrimary

      useEffect(() => {
        if (typeof props.registerVoiceControl !== 'function') return undefined
        return props.registerVoiceControl({
          toggle: () => { if (typeof primaryRef.current === 'function') primaryRef.current() },
          isReady: () => voiceReadyRef.current === true,
        })
      }, [])

      function toggleReadReplies() {
        const next = !readRepliesRef.current
        readRepliesRef.current = next
        if (mountedRef.current) setReadReplies(next)
        writeStoredFlag(REPLY_PREF_KEY, next)
        if (!next) cancelReplySpeech()
      }

      function chooseEndpoint(next) {
        if (!ENDPOINT_CHOICES.includes(next)) return
        endpointRef.current = next
        if (mountedRef.current) setEndpointMs(next)
        try {
          if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(ENDPOINT_PREF_KEY, String(next))
        } catch { /* localStorage is optional */ }
        if (engineRef.current) engineRef.current.silenceEndMs = next
      }

      function toggleBargeIn() {
        const next = !bargeInRef.current
        bargeInRef.current = next
        if (mountedRef.current) setBargeIn(next)
        writeStoredFlag(BARGE_IN_PREF_KEY, next)
      }

      function toggleLiveCaptions() {
        const next = !liveCaptionsRef.current
        liveCaptionsRef.current = next
        if (mountedRef.current) setLiveCaptions(next)
        writeStoredFlag(LIVE_CAPTIONS_PREF_KEY, next)
        if (!next && mountedRef.current) setPreviewText('')
      }

      function chooseScreenFps(value) {
        if (!SCREEN_FPS_CHOICES.includes(value)) return
        screenFpsRef.current = value
        if (mountedRef.current) setScreenFps(value)
        try {
          if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(SCREEN_FPS_PREF_KEY, String(value))
        } catch { /* localStorage is optional */ }
        if (screenStreamRef.current) restartScreenTimer()
      }

      function clearClipboardImage() {
        clipboardImageRef.current = null
        if (mountedRef.current) setClipboardImage(null)
      }

      async function attachClipboardImage() {
        if (clipboardBusyRef.current) return
        const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
        if (!clipboard || typeof clipboard.read !== 'function') return
        clipboardBusyRef.current = true
        if (mountedRef.current) setClipboardBusy(true)
        try {
          const items = await clipboard.read()
          for (const item of items) {
            const types = item && Array.isArray(item.types) ? item.types : []
            const type = types.find((value) => typeof value === 'string' && value.startsWith('image/'))
            if (!type) continue
            const blob = await item.getType(type)
            if (!blob || !(blob.size > 0)) continue
            if (blob.size > 6 * 1024 * 1024) {
              if (mountedRef.current) setError(tRef.current('bar.screen.tooLarge'))
              return
            }
            const bytes = new Uint8Array(await blob.arrayBuffer())
            const image = { mediaType: blob.type || type, data: audioBase64(bytes), name: 'deep-dive-screenshot' }
            clipboardImageRef.current = image
            if (mountedRef.current) {
              setClipboardImage(image)
              setError('')
            }
            return
          }
          if (mountedRef.current) setError(tRef.current('bar.screen.empty'))
        } catch (failure) {
          if (mountedRef.current) setError(tRef.current('bar.screen.error', { message: errorMessage(failure) }))
        } finally {
          clipboardBusyRef.current = false
          if (mountedRef.current) setClipboardBusy(false)
        }
      }

      function stopScreenStream() {
        const stream = screenStreamRef.current
        screenStreamRef.current = null
        screenFramesRef.current = []
        screenCapturePendingRef.current = false
        if (screenTimerRef.current !== null) {
          clearInterval(screenTimerRef.current)
          screenTimerRef.current = null
        }
        const video = screenVideoRef.current
        screenVideoRef.current = null
        if (video) {
          video.srcObject = null
          try { video.pause() } catch { /* playback may already be gone */ }
        }
        if (stream && typeof stream.getTracks === 'function') for (const track of stream.getTracks()) track.stop()
        if (mountedRef.current) setScreenSharing(false)
      }

      function recordScreenFrame(frame) {
        if (!screenStreamRef.current) return
        const next = screenFramesRef.current.slice(-(SCREEN_SAMPLE_LIMIT - 1))
        next.push({ ...frame, capturedAt: Date.now() })
        screenFramesRef.current = next
      }

      function captureScreenFrame() {
        if (screenCapturePendingRef.current) return
        const video = screenVideoRef.current
        if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return
        try {
          const width = Math.min(1280, video.videoWidth)
          const height = Math.max(1, Math.round(width * video.videoHeight / video.videoWidth))
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const context = canvas.getContext('2d')
          if (!context) return
          screenCapturePendingRef.current = true
          context.drawImage(video, 0, 0, width, height)
          canvas.toBlob((blob) => {
            if (!blob || !screenStreamRef.current) { screenCapturePendingRef.current = false; return }
            void blob.arrayBuffer().then((buffer) => {
              if (screenStreamRef.current) recordScreenFrame({ mediaType: blob.type || 'image/jpeg', data: audioBase64(new Uint8Array(buffer)), name: 'deep-dive-screen' })
            }, () => { /* a dropped frame is retried by the interval */ }).finally(() => { screenCapturePendingRef.current = false })
          }, 'image/jpeg', 0.72)
        } catch { screenCapturePendingRef.current = false /* retried by the interval */ }
      }

      function desktopScreenCaptureAvailable() {
        return typeof window !== 'undefined' && Boolean(window.dshDesktop) && Boolean(window.dshDesktop.screenCapture)
          && typeof window.dshDesktop.screenCapture.capture === 'function'
      }

      async function pollDesktopScreenCapture() {
        if (screenCapturePendingRef.current || screenStreamRef.current !== 'desktop-capture') return
        screenCapturePendingRef.current = true
        try {
          const result = await window.dshDesktop.screenCapture.capture()
          if (screenStreamRef.current !== 'desktop-capture' || !result || typeof result.data !== 'string') return
          recordScreenFrame({ mediaType: result.mediaType || 'image/png', data: result.data, name: 'deep-dive-screen' })
        } catch {
          /* a failed frame is retried by the interval */
        } finally {
          screenCapturePendingRef.current = false
        }
      }

      function screenFrameIntervalMs() {
        return Math.max(200, Math.round(1000 / screenFpsRef.current))
      }

      function restartScreenTimer() {
        if (screenTimerRef.current !== null) {
          clearInterval(screenTimerRef.current)
          screenTimerRef.current = null
        }
        if (!screenStreamRef.current) return
        if (screenStreamRef.current === 'desktop-capture') {
          void pollDesktopScreenCapture()
          screenTimerRef.current = setInterval(() => { void pollDesktopScreenCapture() }, screenFrameIntervalMs())
        } else {
          captureScreenFrame()
          screenTimerRef.current = setInterval(captureScreenFrame, screenFrameIntervalMs())
        }
      }

      function startDesktopCaptureFallback() {
        if (screenStreamRef.current) return
        screenStreamRef.current = 'desktop-capture'
        setScreenSharing(true)
        restartScreenTimer()
      }

      async function startScreenStream() {
        if (screenStreamRef.current) return
        if (desktopScreenCaptureAvailable()) {
          startDesktopCaptureFallback()
          return
        }
        if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
          if (mountedRef.current) setError(tRef.current('bar.live.unavailable'))
          return
        }
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
          if (!mountedRef.current || screenStreamRef.current) {
            for (const track of stream.getTracks()) track.stop()
            return
          }
          screenStreamRef.current = stream
          const video = document.createElement('video')
          video.muted = true
          video.playsInline = true
          video.srcObject = stream
          screenVideoRef.current = video
          for (const track of stream.getVideoTracks()) {
            track.addEventListener('ended', () => { if (screenStreamRef.current === stream) stopScreenStream() })
          }
          void video.play().catch(() => { /* frame capture waits for metadata */ })
          setScreenSharing(true)
          restartScreenTimer()
        } catch (failure) {
          if (desktopScreenCaptureAvailable()) {
            startDesktopCaptureFallback()
            return
          }
          if (mountedRef.current) setError(tRef.current('bar.live.error', { message: errorMessage(failure) }))
        }
      }

      function toggleScreenStream() {
        if (screenStreamRef.current) stopScreenStream()
        else void startScreenStream()
      }

      const clipboardReadAvailable = typeof navigator !== 'undefined' && Boolean(navigator.clipboard) && typeof navigator.clipboard.read === 'function'
      const screenShareAvailable = (typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices) && typeof navigator.mediaDevices.getDisplayMedia === 'function')
        || desktopScreenCaptureAvailable()

      const speechRepliesAvailable = speechOutput() !== null
      const busy = phase === 'transcribing' || phase === 'sending' || phase === 'speaking'
      const voiceTone = !cuaEnabled
        ? { text: t('bar.cuaOff'), action: t('bar.cuaAction'), handler: props.openCuaSettings }
        : !speech.connected
          ? { text: t('bar.voiceOff'), action: t('bar.voiceAction'), handler: props.openVoiceSettings }
          : speech.error
            ? { text: t('bar.voiceError', { message: speech.error }), action: t('bar.voiceAction'), handler: props.openVoiceSettings }
            : speech.loading && !speech.ready
              ? { text: t('bar.voiceChecking'), action: null, handler: null }
              : !speech.ready
                ? { text: t('bar.voiceNotReady'), action: t('bar.voiceAction'), handler: props.openVoiceSettings }
                : null

      const brand = h('span', { className: 'skydive-voice-brand' },
        h('span', { className: 'skydive-voice-brand-icon' }, h(SkydiveIcon, { size: 15 })),
        h('span', null, t('bar.label')))

      if (voiceTone) {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'skydive-voice-bar', role: 'region', 'aria-label': t('bar.region') },
            h('div', { className: 'skydive-voice-row' },
              brand,
              h('span', { className: 'skydive-voice-warning' },
                h('span', { className: 'skydive-voice-warning-text' }, voiceTone.text),
                props.canOpenSettings && voiceTone.action
                  ? h('button', {
                    type: 'button',
                    className: 'skydive-button small',
                    onClick: () => {
                      if (typeof voiceTone.handler === 'function') voiceTone.handler()
                    },
                  }, voiceTone.action)
                  : null))))
      }

      let primaryLabel
      if (active) {
        if (phase === 'requesting') primaryLabel = t('bar.cancel')
        else if (phase === 'speaking') primaryLabel = t('bar.stopSpeaking')
        else if (mode === SINGLE) primaryLabel = t('bar.stopRecord')
        else primaryLabel = t('bar.stopListening')
      } else if (busy) {
        primaryLabel = phase === 'transcribing' ? t('bar.status.transcribing')
          : phase === 'speaking' ? t('bar.status.speaking') : t('bar.status.sending')
      } else {
        primaryLabel = mode === SINGLE ? t('bar.record') : t('bar.start')
      }
      const primaryDisabled = !voiceReady || (!active && busy)
      const phaseKeys = {
        idle: 'bar.status.idle',
        requesting: 'bar.status.requesting',
        listening: 'bar.status.listening',
        recording: 'bar.status.recording',
        transcribing: 'bar.status.transcribing',
        sending: 'bar.status.sending',
        sent: 'bar.status.sent',
        stopped: 'bar.status.stopped',
        speaking: 'bar.status.speaking',
      }
      const statusText = t(phaseKeys[phase] || 'bar.status.idle')
      const modesDisabled = active || busy

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'skydive-voice-bar', role: 'region', 'aria-label': t('bar.region') },
          h('div', { className: 'skydive-voice-row' },
            brand,
            h('div', { className: 'skydive-voice-controls' },
              h('button', {
                type: 'button',
                className: 'skydive-button small primary',
                disabled: primaryDisabled,
                onClick: onPrimary,
              }, primaryLabel),
              h('div', { className: 'skydive-voice-mode', role: 'group', 'aria-label': t('bar.mode') },
                h('button', {
                  type: 'button',
                  className: 'skydive-button',
                  'aria-pressed': mode === CONTINUOUS,
                  disabled: modesDisabled,
                  onClick: () => chooseMode(CONTINUOUS),
                }, t('bar.mode.continuous')),
                h('button', {
                  type: 'button',
                  className: 'skydive-button',
                  'aria-pressed': mode === SINGLE,
                  disabled: modesDisabled,
                  onClick: () => chooseMode(SINGLE),
                }, t('bar.mode.single'))),
              speechRepliesAvailable
                ? h('button', {
                  type: 'button',
                  className: 'skydive-button',
                  'aria-pressed': readReplies,
                  'aria-label': t('bar.reply.hint'),
                  title: t('bar.reply.hint'),
                  onClick: toggleReadReplies,
                }, readReplies ? t('bar.reply.on') : t('bar.reply.off'))
                : null,
              clipboardReadAvailable
                ? h('button', {
                  type: 'button',
                  className: 'skydive-button',
                  'aria-pressed': Boolean(clipboardImage),
                  'aria-label': clipboardImage ? t('bar.screen.clear') : t('bar.screen.hint'),
                  title: clipboardImage ? t('bar.screen.clear') : t('bar.screen.hint'),
                  disabled: clipboardBusy,
                  onClick: () => {
                    if (clipboardImageRef.current) clearClipboardImage()
                    else void attachClipboardImage()
                  },
                }, clipboardBusy ? t('bar.screen.busy') : clipboardImage ? t('bar.screen.attached') : t('bar.screen.attach'))
                : null,
              screenShareAvailable
                ? h('button', {
                  type: 'button',
                  className: 'skydive-button',
                  'aria-pressed': screenSharing,
                  'aria-label': screenSharing ? t('bar.live.stop') : t('bar.live.hint'),
                  title: screenSharing ? t('bar.live.on') : t('bar.live.hint'),
                  onClick: toggleScreenStream,
                }, screenSharing ? t('bar.live.stop') : t('bar.live.start'))
                : null,
              running
                ? h('button', {
                  type: 'button',
                  className: 'skydive-button',
                  onClick: () => { void stopTask() },
                }, t('bar.stopTask'))
                : null),
            active ? h(LevelBars, { active, getLevel: () => {
              if (engineRef.current && typeof engineRef.current.level === 'function') return engineRef.current.level()
              if (singleRef.current && typeof singleRef.current.level === 'function') return singleRef.current.level()
              return 0
            } }) : null,
            h('span', { className: 'skydive-voice-status', 'aria-live': 'polite' }, statusText)),
          error
            ? h('div', { className: 'skydive-voice-error', role: 'alert' }, error)
            : previewText
              ? h('div', { className: 'skydive-voice-last', 'aria-live': 'polite', title: previewText }, t('bar.preview', { text: previewText }))
              : lastText
                ? h('div', { className: 'skydive-voice-last', title: lastText }, t('bar.last', { text: lastText }))
                : null,
          h('details', { className: 'skydive-voice-options' },
            h('summary', null, t('bar.options')),
            h('div', { className: 'skydive-voice-options-row' },
              h('label', null,
                t('bar.options.endpoint'), ' ',
                h('select', {
                  value: String(endpointMs),
                  onChange: (event) => chooseEndpoint(Number(event.target.value)),
                }, ENDPOINT_CHOICES.map((ms) => h('option', { key: ms, value: String(ms) }, t('bar.options.endpoint.ms', { ms }))))),
              h('label', null,
                h('input', {
                  type: 'checkbox',
                  checked: bargeIn,
                  onChange: toggleBargeIn,
                }), ' ', t('bar.options.bargeIn')),
              h('label', null,
                h('input', {
                  type: 'checkbox',
                  checked: liveCaptions,
                  onChange: toggleLiveCaptions,
                }), ' ', t('bar.options.liveCaptions')),
              h('label', null,
                t('bar.options.screenFps'), ' ',
                h('select', {
                  value: String(screenFps),
                  onChange: (event) => chooseScreenFps(Number(event.target.value)),
                }, SCREEN_FPS_CHOICES.map((fps) => h('option', { key: fps, value: String(fps) }, t('bar.options.screenFps.value', { fps })))))))))
    }

    function StatusRow({ tone, title, body, actions }) {
      return h('div', { className: 'skydive-status', 'data-tone': tone },
        h('span', { className: 'skydive-status-dot', 'aria-hidden': true }),
        h('div', { className: 'skydive-status-main' },
          h('div', { className: 'skydive-status-title' }, title),
          h('div', { className: 'skydive-status-body' }, body),
          actions ? h('div', { className: 'skydive-status-actions' }, actions) : null))
    }

    function SkydiveSetupPanel(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT
      const cuaEnabled = useStoreSnapshot(props.subscribeCua, props.getCuaEnabled) === true
      const speech = useStoreSnapshot(props.subscribeSpeech, props.getSpeechSnapshot) || EMPTY_SPEECH
      const [localError, setLocalError] = useState('')

      useEffect(() => {
        if (typeof props.refreshSpeech === 'function') void props.refreshSpeech()
      }, [props.refreshSpeech])

      const catalog = speech.catalog
      const provider = catalog && Array.isArray(catalog.providers)
        ? catalog.providers.find((item) => item.id === catalog.selection?.providerId)
        : undefined
      const speechTone = !speech.connected
        ? 'warn'
        : speech.error
          ? 'error'
          : speech.loading && !speech.ready
            ? 'checking'
            : speech.ready ? 'ok' : 'warn'
      const speechText = !speech.connected
        ? t('setup.voice.off')
        : speech.error
          ? t('setup.voice.error', { message: speech.error })
          : speech.loading && !speech.ready
            ? t('setup.voice.checking')
            : speech.ready
              ? t('setup.voice.ready', { provider: (provider && provider.name) || 'Voice Input' })
              : t('setup.voice.notReady')

      const cuaActions = props.canOpenSettings
        ? [h('button', {
          key: 'cua-settings',
          type: 'button',
          className: 'skydive-button small',
          onClick: () => { if (typeof props.openCuaSettings === 'function') props.openCuaSettings() },
        }, t('setup.cua.action'))]
        : null
      const voiceActions = []
      if (props.canOpenSettings) {
        voiceActions.push(h('button', {
          key: 'voice-settings',
          type: 'button',
          className: 'skydive-button small',
          onClick: () => { if (typeof props.openVoiceSettings === 'function') props.openVoiceSettings() },
        }, t('setup.voice.action')))
      }
      if (typeof props.refreshSpeech === 'function') {
        voiceActions.push(h('button', {
          key: 'voice-refresh',
          type: 'button',
          className: 'skydive-button small',
          onClick: () => { void props.refreshSpeech() },
        }, t('setup.voice.retry')))
      }

      function startNew() {
        setLocalError('')
        try {
          if (typeof props.newSkydiveSession === 'function') props.newSkydiveSession()
        } catch (failure) {
          setLocalError(t('setup.start.failed', { message: errorMessage(failure) }))
        }
      }

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'skydive-page' },
          h('header', { className: 'skydive-head' },
            h('div', { className: 'skydive-title-group' },
              h('span', { className: 'skydive-title-icon' }, h(SkydiveIcon, { size: 24 })),
              h('h1', null, t('page.title'))),
            h('div', { className: 'skydive-subtitle' }, t('page.subtitle'))),
          h('div', { className: 'skydive-body' },
            h('section', { className: 'skydive-card' },
              h('h2', null, t('setup.ready.title')),
              h('div', { className: 'skydive-status-list' },
                h(StatusRow, {
                  tone: cuaEnabled ? 'ok' : 'warn',
                  title: t('setup.cua.title'),
                  body: cuaEnabled ? t('setup.cua.ready') : t('setup.cua.off'),
                  actions: cuaActions,
                }),
                h(StatusRow, {
                  tone: speechTone,
                  title: t('setup.voice.title'),
                  body: speechText,
                  actions: voiceActions,
                }))),
            h('div', { className: 'skydive-grid' },
              h('section', { className: 'skydive-card' },
                h('h2', null, t('setup.start.title')),
                h('p', null, t('setup.start.body')),
                h('div', { className: 'skydive-actions' },
                  h('button', {
                    type: 'button',
                    className: 'skydive-button primary',
                    onClick: startNew,
                  }, t('setup.start.button'))),
                h('p', { className: 'skydive-note' }, t('setup.start.hint')),
                localError ? h('p', { className: 'skydive-error', role: 'alert' }, localError) : null),
              h('section', { className: 'skydive-card' },
                h('h2', null, t('setup.steps.title')),
                h('ul', { className: 'skydive-steps' },
                  h('li', null, t('setup.steps.modes')),
                  h('li', null, t('setup.steps.stop')),
                  h('li', null, t('setup.steps.keep')),
                  h('li', null, t('setup.steps.reply')),
                  h('li', null, t('setup.steps.hotkey')),
                  h('li', null, t('setup.steps.screenshot')))),
            h('section', { className: 'skydive-card' },
              h('h2', null, t('setup.limits.title')),
              h('ul', { className: 'skydive-steps' },
                h('li', null, t('setup.limits.video')),
                h('li', null, t('setup.limits.permissions')),
                h('li', null, t('setup.limits.cloud')),
                h('li', null, t('setup.limits.model'))))))))
    }

    const __test = {
      ContinuousCapture,
      normalizeSpeech,
      isStopPhrase,
      spokenText,
      splitSpokenText,
      assistantTextFromRecord,
      lastAssistantText,
      promptContentWithImage,
      voicePromptContent,
      speechLanguage,
    }

    return {
      __test,
      inject: ['slots', 'locale', 'remote', 'remote.session', 'configForms', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'skydive-voice: locale')
        const t = ctx.locale.bind(NS)

        const speechStore = createSnapshotStore({
          connected: false,
          loading: false,
          ready: false,
          catalog: null,
          error: null,
        })
        let speechApi = null
        let speechToken = 0

        async function refreshSpeech() {
          const api = speechApi
          const token = ++speechToken
          if (!api) {
            speechStore.set({ connected: false, loading: false, ready: false, catalog: null, error: null })
            return
          }
          speechStore.set((state) => ({ ...state, connected: true, loading: true, error: null }))
          try {
            const raw = await api.catalog()
            if (token !== speechToken) return
            const result = remoteResult(raw)
            if (!result.ok) {
              speechStore.set({ connected: true, loading: false, ready: false, catalog: null, error: errorMessage(result.error) })
              return
            }
            const catalog = result.value
            if (!catalog || !Array.isArray(catalog.providers)) {
              speechStore.set({ connected: true, loading: false, ready: false, catalog: null, error: 'No speech provider is registered.' })
              return
            }
            const provider = catalog.providers.find((item) => item.id === catalog.selection?.providerId)
            const phase = provider && provider.preparation ? provider.preparation.phase : undefined
            const ready = phase === 'ready' || phase === 'standby' || phase === 'waking'
            speechStore.set({ connected: true, loading: false, ready, catalog, error: null })
          } catch (failure) {
            if (token !== speechToken) return
            speechStore.set({ connected: true, loading: false, ready: false, catalog: null, error: errorMessage(failure) })
          }
        }

        ctx.inject(['remote.speech'], (scope) => {
          scope.effect(() => {
            const api = scope.remote.speech
            speechApi = api
            void refreshSpeech()
            return () => {
              if (speechApi === api) {
                speechApi = null
                speechToken += 1
                speechStore.set({ connected: false, loading: false, ready: false, catalog: null, error: null })
              }
            }
          }, 'skydive-voice: speech service')
        })

        let cuaForm = null
        try { cuaForm = ctx.configForms.get('ui-cua') || null } catch { cuaForm = null }
        const subscribeCua = (listener) => {
          if (!cuaForm) return () => {}
          try { return cuaForm.subscribe(listener) } catch { return () => {} }
        }
        const getCuaEnabled = () => {
          if (!cuaForm) return false
          try { return cuaForm.getSnapshot()?.value?.enabled === true } catch { return false }
        }
        const canOpenSettings = Boolean(ctx.get('pluginNavigation'))
        const openCuaSettings = () => {
          const nav = ctx.get('pluginNavigation')
          if (nav && typeof nav.openItem === 'function') nav.openItem('ui-cua')
        }
        const openVoiceSettings = () => {
          const nav = ctx.get('pluginNavigation')
          if (nav && typeof nav.openBundle === 'function') nav.openBundle(VOICE_BUNDLE)
        }
        const newSkydiveSession = () => {
          ctx.uiWorkspace.startSession(undefined, { agentPreset: PRESET_ID })
        }
        const promptSession = (request, signal) => ctx.remote.session.prompt(request, signal)
        const cancelSession = (request) => ctx.remote.session.cancel(request)
        const sessionState = (request, signal) => ctx.remote.session.state(request, signal)
        const waitReply = (request, signal) => ctx.remote.session.wait(request, signal)
        const transcribe = async (request, signal) => {
          const api = speechApi
          if (!api) throw micFailure('unavailable')
          return await api.transcribe(request, signal)
        }
        let voiceControl = null
        const registerVoiceControl = (handler) => {
          voiceControl = handler
          return () => { if (voiceControl === handler) voiceControl = null }
        }

        const commonFace = {
          subscribeCua,
          getCuaEnabled,
          subscribeSpeech: speechStore.subscribe,
          getSpeechSnapshot: speechStore.getSnapshot,
          refreshSpeech,
          canOpenSettings,
          openCuaSettings,
          openVoiceSettings,
        }
        const setupFace = { ...commonFace, newSkydiveSession }
        const voiceFace = { ...commonFace, transcribe, promptSession, cancelSession, sessionState, waitReply, registerVoiceControl }

        const shortcutBinding = { code: 'Space', modifiers: ['alt', 'shift'] }
        ctx.inject(['shortcuts'], (scope) => {
          scope.effect(() => scope.shortcuts.register({
            id: 'deep-dive.toggle-listening',
            label: () => t('shortcut.toggle'),
            aliases: ['Deep Dive', 'voice', '语音'],
            defaults: {
              'desktop:macos': shortcutBinding,
              'desktop:windows': shortcutBinding,
              'desktop:linux': shortcutBinding,
            },
            regions: ['page', 'editable', 'terminal'],
            modals: [],
            resolve: () => {
              if (!voiceControl) return { status: 'blocked', reason: t('shortcut.unavailable') }
              if (typeof voiceControl.isReady === 'function' && !voiceControl.isReady()) return { status: 'blocked', reason: t('shortcut.notReady') }
              const handler = voiceControl
              return { status: 'handled', run() { handler.toggle() } }
            },
          }), 'skydive-voice: shortcut')
        })

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          label: () => t('panel'),
        }, SkydiveIcon))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, (props) => h(SkydiveSetupPanel, { ...props, ...setupFace })))

        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: PANEL_ID,
          order: 30,
          locale: NS,
        }, (props) => h(SkydiveVoiceDock, { ...props, ...voiceFace })))
      },
    }
  }
})
