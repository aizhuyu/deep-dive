# Deep Dive

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

Deep Dive is a voice-first Computer Use plugin for DeepSeek Harness. It adds a **Deep Dive** panel in the Web sidebar and a **Deep Dive voice** bar above the message composer. The browser captures speech, the profile's existing Voice Input stack turns each utterance into text, and the transcript is sent to the current Session as a normal user command. The agent then uses the built-in Computer Use stack to look at and operate apps. A lean `skydive` agent preset is installed as well.

This is an original DSH integration inspired by [OpenAI Skydive](https://openai.com/index/meet-skydive/); it is not affiliated with OpenAI. It is **transcript-driven Computer Use**, not OpenAI's continuous desktop-video or raw audio-token stream. No OpenAI or [Freefall](https://github.com/walidboulanouar/freefall) code is included.

![Deep Dive setup panel](docs/screenshot.png)

![Deep Dive voice bar above the message composer](docs/voice-bar.png)

## Highlights

- **Voice-first Computer Use.** Speak a command; the built-in Voice Input transcription becomes a normal Session message and the agent looks at and operates your desktop with Computer Use.
- **Deep Dive panel** in the Web sidebar checks Computer Use and Voice Input readiness and starts a Session with the Deep Dive preset.
- **Deep Dive voice bar** above the message composer: hands-free continuous listening, single-shot recording, and one-click stop.
- **Lean Deep Dive preset** for voice-operator sessions.
- **Uses the existing DSH seams**: Voice Input, Session prompt/cancel, and Computer Use. No new host service, model tool, or audio store.

## Install from npm

Package: [@pandzay/deep-dive](https://www.npmjs.com/package/@pandzay/deep-dive)

Or install the bundle from a shell:

```sh
dsh plugin --profile desktop add @pandzay/deep-dive
dsh plugin --profile web add @pandzay/deep-dive
```

In DeepSeek Harness, open **Plugins** → **+ 添加插件** → **安装第三方插件** and enter `@pandzay/deep-dive`.

## Install from GitHub

In DeepSeek Harness, open **Plugins** → **+ 添加插件** → **安装第三方插件** and enter the Git repository address:

```text
https://github.com/aizhuyu/deep-dive
```

Or install the bundle from a shell:

```sh
dsh plugin --profile desktop add github:aizhuyu/deep-dive
dsh plugin --profile web add github:aizhuyu/deep-dive
```

Then enable **Deep Dive** on the Plugins page. The bundle ships plain JavaScript and needs no build step.

For the **Discover** tab: enable **Custom plugin indexes** on the Plugins page, add the index URL below, then find **Deep Dive** there.

## Plugin index

This repository publishes a format-1 DSH plugin index at:

- GitHub Pages: `https://aizhuyu.github.io/deep-dive/index.json`
- Raw fallback: `https://raw.githubusercontent.com/aizhuyu/deep-dive/main/index.json`

In DeepSeek Harness, open **Plugins → Discover → Add index source** and paste either URL. The index lists v0.2.0 from npm: `@pandzay/deep-dive@0.2.0` (registry: `https://registry.npmjs.org`). The GitHub install below remains available.

DSH has no official third-party plugin marketplace in this version: plugin indexes are self-hosted. This repository's index is the discovery path, alongside the GitHub topic `dsh-plugin`.

## Community listings

This repository is listed in the community [DSH Plugin](https://dsh-plugin.org/zh/plugins/aizhuyu/deep-dive) directory and in [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) (PR #24807). Listings are community-maintained and are not affiliated with DeepSeek.

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

## Requirements

- DeepSeek Harness `0.3.0-rc.2` in the Desktop/Web profile.
- The **Voice Input** bundle enabled, with a ready speech provider. The current profile already selects `@deepseek-ai/dsh-experimental-voice-input-bundle`.
- The built-in **Computer Use** switch turned on for this profile, with its helper granted the operating-system permissions it asks for. On macOS these are Accessibility and Screen Recording. The Deep Dive panel reports the switch state and opens the Computer Use settings page; it never turns Computer Use on by itself.
- For screenshot observation, the selected model route must declare image input. Without that, CUA can still use accessibility trees.
- Keep the DSH window open and the target conversation visible while listening. Voice capture belongs to that conversation; navigating away, closing the page, or disabling the relevant plugins stops it. There is no global hotkey or separate menu-bar app.

## Use

1. Open **Deep Dive** in the Web sidebar (the sidebar may be collapsed to icons). The page shows Computer Use and Voice Input readiness and has buttons to open their settings.
2. Click **New Deep Dive session** to start a session with the `skydive` preset, or use any ordinary conversation. Every ordinary conversation has the **Deep Dive voice** bar above its composer.
3. Choose a mode:
   - **Hands-free** keeps listening. Each utterance is transcribed and sent after a short pause (**Start listening** / 开始聆听).
   - **Single** records one utterance (**Record** / 录音). Click **Stop and send** / 停止并发送 when finished.
4. Speak a command. The transcript becomes a user message prefixed with a short Deep Dive instruction, so the agent knows to use Computer Use when needed.
5. The **Stop listening** button ends capture. It does not cancel an agent turn that was already sent. Use **Stop task**, the chat's own stop control, or say `stop` / `停` to cancel the current turn. Recognized stop phrases include `停`, `停止`, `暂停`, `stop`, `cancel`, `abort`, `wait`, and a few close variants.
6. While the agent is running, a new voice command is sent as a steering instruction. When idle, it is queued as a normal prompt.
7. If the agent asks a question, answer with another command. The Deep Dive preset asks questions in plain replies instead of pausing on a question tool, so a voice reply can continue the flow.

The voice bar is hidden in subagent and removed conversations. The sidebar setup page is always available.

## How it works

- **Capture.** Browser `getUserMedia` gives one microphone stream per voice session. MediaRecorder produces the audio; Web Audio measures levels; an `OfflineAudioContext` resamples to the 16 kHz mono PCM16 WAV the existing speech Remote accepts. The bar shows the level without React state updates for every audio frame.
- **Turn detection.** Hands-free mode polls the analyser every 60 ms using a 1024-sample RMS window. Two loud frames start an utterance; 650 ms of quiet ends it. A segment is cut after 20 s, and an empty recording is rotated after 8 s so leading silence stays small. Recordings never exceed the speech provider's intake budget in normal use.
- **Transcription.** The client calls the existing `remote.speech.transcribe` method. It uses the same provider selection, preparation state, sign-in state, and privacy terms as the built-in Voice Input mic. The plugin adds no Host transcription service and stores no audio.
- **Dispatch.** The client calls the existing `remote.session.prompt` method with a generated request id and a text content block. The transcript is therefore a durable `user/message` in the Session log, participates in replay/fork/resume, and is visible to the agent exactly like typed input. Cancellation uses `remote.session.cancel`. There are no new Host routes, model-visible tools, or side conversations.
- **Deep Dive preset.** `cordis.patch.yml` inserts `preset-skydive` with a persona that tells the agent to operate the computer with `cua_run_code`, verify results, keep replies short, and ask before destructive actions. It uses only the persona, time context, and compaction plugins; Computer Use's own tools and guidance come from the profile's existing CUA provider. The preset is optional but keeps prompts lean.
- **UI.** The sidebar icon, setup page, and full-width conversation input-dock bar are Client slot occupants. The bar uses only React from the page module table and follows the host's theme tokens and locale service. The sidebar panel checks Computer Use through the existing `configForms` preference and Voice Input through the speech Remote; it does not grant either.

The following are deliberately **not** used: a continuous screen-video encoder, a raw audio-token stream, a new agent loop, a custom speech provider, or a Host in-memory analyzer.

## Limits and safety

- This is turn-based, transcript-driven Computer Use. Speech recognition finishes, then the agent runs, then Computer Use observes and acts. Latency is the sum of those steps and the selected model; it does not reproduce OpenAI Skydive's streaming video/audio-token architecture.
- Voice capture depends on the DSH page staying open. Chromium may throttle background pages; keep the window visible and unminimized. Do not rely on this while the app is closed.
- Computer Use defaults may block system mouse/keyboard input while allowing background accessibility actions. If an app needs the physical pointer or keyboard, change the policy in Computer Use settings and expect a prompt. The Deep Dive feature never changes that policy itself.
- The first Computer Use action in a Session can ask for application access; that consent UI remains in force.
- The model may mis-hear a command. The agent is told to ask before destructive or irreversible actions, but you remain responsible for what runs. Stop words are matched after transcription; they are not instantaneous and can themselves be mis-transcribed.
- Audio is sent to whichever speech provider Voice Input currently selects; that provider may be a cloud service. Transcripts become Session messages and are retained under the profile's Session-log settings. This plugin keeps no separate transcript or audio store.
- The bar is a convenience layer, not a security boundary. It uses the owner's existing Session and Computer Use permissions.
- Visual styling, focus behavior, and screen-reader traversal should still be checked in the live app. The voice feature has no configurable VAD thresholds yet.

## Verification

In the development profile the bundle row `include:skydive-voice` and the `preset-skydive` row are active. The Client slots `sidebar.panellist` and `conversation.input.dock` contain the `skydive-voice` occupant, and a browser-free render smoke test covers the setup page, sidebar icon, normal bar, microphone prerequisites warning, subagent hiding, and new-session action. The live window was observed showing the Deep Dive sidebar entry and the voice bar in its idle and listening states. A microphone recording, provider transcription, and an actual Computer Use action still require the user's microphone, speech provider, and OS grants; those are the main verification limits of this bundle.

Run the smoke test from the source directory:

```sh
node test/smoke.mjs
```

## Prior art

- [OpenAI Skydive](https://openai.com/index/meet-skydive/) — a new ChatGPT computer-use interface for macOS that combines live screen context, voice input, and rapid actions. This bundle borrows the interaction idea, not the implementation.
- [Freefall](https://github.com/walidboulanouar/freefall) — an open-source voice-and-screen desktop agent that works with several model providers and defaults to background accessibility actions. Its existence confirms the utility of the "speak a command, watch the computer act" pattern; DSH's own Voice Input and Computer Use packages were used here instead of its runtime.

## Files

- `index.js` — Host anchor; adds no service or tool.
- `client.js` — browser capture, turn detection, speech dispatch, voice bar, setup page, locale.
- `cordis.patch.yml` — Host row and `preset-skydive` declaration.
- `locale/en.json`, `locale/zh.json` — plugin title and description metadata.
- `icon.svg` — original microphone-and-cursor artwork.
- `test/smoke.mjs` — browser-free render test.

## 中文概要

这是给 DeepSeek Harness 做的 **Skydive 式语音控制电脑**插件，不是之前的运行时拓扑原型；那个插件已从 profile 移除。

- 侧边栏新增 **Deep Dive** 入口，面板会检查 Computer Use 与语音输入是否就绪，并可直接 **新建 Deep Dive 会话**。每个普通会话的消息输入框上方还有 **Deep Dive 语音** 条。
- 先要在“插件”里开启 **Computer Use** 并按其引导授予 macOS 辅助功能和屏幕录制权限；否则 Deep Dive 会提示并阻止语音控制。语音识别使用现有的 Voice Input 服务。
- 语音条有“连续聆听”（说完停顿即发送）和“单次”（录一段后“停止并发送”）两种模式。说“停”或点击“停止任务”可中止当前任务；智能体运行时的新语音会作为插队指令发送。
- 语音会先转成文本，再作为普通用户消息写入会话；随后由 Computer Use 看屏幕、点应用。它不是 30 FPS 视频推流或音频 Token 流，也还不能在 DSH 窗口关闭或离开会话后继续收音；没有全局快捷键或独立菜单栏应用。
- 插件提供精简的 `skydive` 智能体预设：角色提示词要求“立即查看、操作并验证”，没有 shell、文件工具或提问工具，以减少语音场景下的提示开销和阻塞。
- 音频按 Voice Input 中选择的识别服务处理，可能是云端；转写文本会进入会话日志，插件本身不保存音频。
