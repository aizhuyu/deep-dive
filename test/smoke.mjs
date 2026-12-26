/** Browser-free render smoke test for the Deep Dive Voice client module. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function createReactShim() {
  const Fragment = Symbol('Fragment')
  return {
    Fragment,
    createElement(type, props, ...children) {
      const next = { ...(props || {}) }
      if (children.length === 1) next.children = children[0]
      else if (children.length > 1) next.children = children
      return { type, props: next }
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useRef(initial) {
      return { current: initial }
    },
    useEffect() {},
  }
}

function makeContext({ cuaEnabled }) {
  const events = []
  let dictionaries = null
  const state = { cuaEnabled }
  const registrations = []
  let shortcuts = null
  const navigation = { openItem: (id) => events.push(['openItem', id]), openBundle: (id) => events.push(['openBundle', id]) }
  const catalog = {
    selection: { providerId: 'deepseek-asr', language: 'auto', mode: 'auto' },
    providers: [{ id: 'deepseek-asr', name: 'DeepSeek ASR', location: 'cloud', preparation: { phase: 'ready' } }],
  }
  const speechApi = {
    catalog: async () => ({ ok: true, value: catalog }),
    transcribe: async () => ({ ok: true, value: { text: '打开 Safari', audioSeconds: 1, inferenceSeconds: 0.2 } }),
  }
  const remote = {
    session: {
      prompt: async () => ({ ok: true, value: { accepted: true } }),
      cancel: async () => ({ ok: true, value: { accepted: true } }),
    },
    speech: speechApi,
  }
  const cuaForm = {
    getSnapshot: () => ({ status: 'ready', value: { enabled: state.cuaEnabled, blockSystemInput: true } }),
    subscribe: () => () => {},
  }
  const ctx = {
    effect: (fn) => { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    inject: (names, callback) => {
      if (names.includes('remote.speech')) {
        callback({
          remote: { speech: speechApi },
          effect: (fn) => { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
        })
      }
      if (names.includes('shortcuts')) {
        callback({
          effect: (fn) => { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
          shortcuts: { register: (command) => { shortcuts = command; return () => {} } },
        })
      }
      return { dispose: async () => {} }
    },
    get: (name) => (name === 'pluginNavigation' ? navigation : undefined),
    locale: {
      register: (namespace, entries) => { dictionaries = entries; return () => {} },
      bind: () => (key, vars) => {
        let text = (dictionaries && dictionaries.en[key]) || key
        if (vars) for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
        return text
      },
    },
    slots: {
      inject: (_slot, callback) => { callback(); return { dispose: async () => {} } },
      register: (options, component) => { registrations.push({ options, component }); return () => {} },
    },
    configForms: { get: (namespace) => (namespace === 'ui-cua' ? cuaForm : undefined) },
    remote,
    uiWorkspace: { startSession: (...args) => events.push(['startSession', ...args]) },
  }
  return { ctx, state, registrations, events, getShortcut: () => shortcuts, getT: () => ctx.locale.bind() }
}

function tag(type) {
  if (typeof type === 'string') return type
  return type && type.name ? type.name : 'component'
}

function textOf(element) {
  if (element === null || element === undefined || typeof element === 'boolean') return ''
  if (typeof element === 'string' || typeof element === 'number') return String(element)
  if (Array.isArray(element)) return element.map(textOf).join('')
  if (typeof element !== 'object') return ''
  return textOf(element.props ? element.props.children : undefined)
}

const loaded = { value: null }
vm.runInNewContext(source, {
  window: { __ModuleLoader__: { load: (registration) => { loaded.value = registration } } },
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  performance,
  crypto: globalThis.crypto,
  navigator: { mediaDevices: {} },
  btoa: (value) => Buffer.from(value, 'binary').toString('base64'),
})
assert.ok(loaded.value && typeof loaded.value.factory === 'function')

const React = createReactShim()
const plugin = loaded.value.factory((name) => {
  assert.equal(name, 'react')
  return React
})
assert.deepEqual([...plugin.inject], ['slots', 'locale', 'remote', 'remote.session', 'configForms', 'uiWorkspace'])

const { isStopPhrase, spokenText, splitSpokenText, assistantTextFromRecord, lastAssistantText, promptContentWithImage, voicePromptContent, speechLanguage, ContinuousCapture } = plugin.__test
assert.equal(isStopPhrase('停'), true)
assert.equal(isStopPhrase('请停一下'), true)
assert.equal(isStopPhrase('停一下好吗'), true)
assert.equal(isStopPhrase('please stop'), true)
assert.equal(isStopPhrase('stop please'), true)
assert.equal(isStopPhrase('停止按钮在哪里'), false)
assert.equal(isStopPhrase('打开设置'), false)
assert.equal(isStopPhrase(''), false)
let bargeEvents = 0
const bargeCapture = new ContinuousCapture({ onBargeIn: () => { bargeEvents += 1 } })
bargeCapture.analyser = { getFloatTimeDomainData(samples) { samples.fill(0.2) } }
bargeCapture.samples = new Float32Array(16)
bargeCapture.paused = true
for (let i = 0; i < 4; i += 1) bargeCapture.tick()
assert.equal(bargeEvents, 1)
bargeCapture.disposed = true
assert.equal(new ContinuousCapture({ silenceEndMs: 350 }).silenceEndMs, 350)
assert.ok(!spokenText('说明\n\x60\x60\x60js\nconsole.log(1)\n\x60\x60\x60\n打开 Safari').includes('console.log'))
assert.ok(spokenText('**你好**').includes('你好'))
assert.deepEqual(JSON.parse(JSON.stringify(splitSpokenText('第一句。第二句！Third?'))), ['第一句。', '第二句！', 'Third?'])
assert.equal(speechLanguage('请打开设置'), 'zh-CN')
assert.equal(promptContentWithImage('hello', null).length, 1)
const imageContent = promptContentWithImage('look', { mediaType: 'image/png', data: 'AAAA', name: 'shot.png' })
assert.equal(imageContent.length, 2)
assert.equal(imageContent[1].type, 'image')
assert.equal(imageContent[1].mediaType, 'image/png')
const assembled = voicePromptContent('look', null, { mediaType: 'image/png', data: 'BBBB', name: 'live-screen.png' })
assert.equal(assembled.length, 2)
assert.equal(assembled[1].data, 'BBBB')
const multi = voicePromptContent('look', null, [
  { mediaType: 'image/png', data: 'B1', name: 'deep-dive-screen' },
  { mediaType: 'image/jpeg', data: 'B2', name: 'deep-dive-screen' },
])
assert.equal(multi.length, 3)
assert.equal(JSON.stringify(multi.slice(1).map((part) => part.data)), JSON.stringify(['B1', 'B2']))
assert.equal(assistantTextFromRecord({
  type: 'assistant/message', seq: 4, data: { message: { content: [
    { type: 'reasoning', text: 'thinking' }, { type: 'text', text: '最终回复' },
  ] } },
}), '最终回复')
assert.equal(lastAssistantText([
  { type: 'event', event: { type: 'assistant/message', seq: 7, data: { message: { content: [{ type: 'text', text: '新的' }] } } } },
  { type: 'event', event: { type: 'assistant/message', seq: 5, data: { message: { content: [{ type: 'text', text: '旧的' }] } } } },
]), '新的')

const { ctx, state, registrations, events, getShortcut } = makeContext({ cuaEnabled: true })
plugin.apply(ctx)
await new Promise((resolve) => setTimeout(resolve, 0))

const registry = new Map(registrations.map((entry) => [entry.options.name, entry]))
const sidebar = registry.get('sidebar.panellist')
const main = registry.get('main')
const dock = registry.get('conversation.input.dock')
assert.ok(sidebar && main && dock)
assert.equal(sidebar.options.id, 'skydive-voice')
assert.equal(main.options.key, 'skydive-voice')
assert.equal(dock.options.id, 'skydive-voice')
assert.equal(sidebar.options.label(), 'Deep Dive')

const shortcut = getShortcut()
assert.ok(shortcut)
assert.equal(shortcut.id, 'deep-dive.toggle-listening')
assert.deepEqual(JSON.parse(JSON.stringify(shortcut.defaults['desktop:macos'])), { code: 'Space', modifiers: ['alt', 'shift'] })
assert.equal(shortcut.resolve().status, 'blocked')

const sidebarElement = sidebar.component({ size: 18 })
assert.equal(sidebarElement.type, 'svg')

const t = (key, vars) => {
  let text = key
  // dictionaries are captured by the ctx.locale mock inside apply
  // (recreate through the bound translator would require access to the closure)
  return text
}

// The bound translator is not exposed, so render with the real English strings
// that Components use only where the test asserts visible text.
const english = {
  'bar.label': 'Deep Dive voice', 'bar.start': 'Start listening', 'bar.status.idle': 'Ready for a voice command',
  'bar.mode.continuous': 'Hands-free', 'bar.mode.single': 'Single', 'bar.region': 'Deep Dive voice control',
  'bar.stopTask': 'Stop task', 'bar.last': 'Last: {text}', 'bar.cuaOff': 'Computer Use is off.',
  'bar.cuaAction': 'Open settings', 'setup.ready.title': 'Before you start', 'setup.start.title': 'Start a voice session',
}
const tt = (key, vars) => {
  let text = english[key] || key
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
  return text
}

const mainWrapper = main.component({ t: tt })
assert.equal(tag(mainWrapper.type), 'SkydiveSetupPanel')
const setupElement = mainWrapper.type(mainWrapper.props)
assert.equal(setupElement.type, React.Fragment)
assert.ok(textOf(setupElement).includes('Before you start'))

const sessionState = { running: false, subagent: null, removed: false }
const useSession = (selector) => selector(sessionState)
const dockWrapper = dock.component({ t: tt, sessionId: 's1', useSession })
assert.equal(tag(dockWrapper.type), 'SkydiveVoiceDock')
assert.equal(typeof dockWrapper.props.waitReply, 'function')
assert.equal(typeof dockWrapper.props.sessionState, 'function')
assert.equal(typeof dockWrapper.props.registerVoiceControl, 'function')
let shortcutToggles = 0
const disposeVoiceControl = dockWrapper.props.registerVoiceControl({
  toggle: () => { shortcutToggles += 1 },
  isReady: () => true,
})
assert.equal(shortcut.resolve().status, 'handled')
shortcut.resolve().run()
assert.equal(shortcutToggles, 1)
disposeVoiceControl()
assert.equal(shortcut.resolve().status, 'blocked')
const dockElement = dockWrapper.type(dockWrapper.props)
assert.equal(tag(dockElement.type), 'SkydiveVoiceBar')
const barElement = dockElement.type(dockElement.props)
assert.ok(barElement.type === React.Fragment)
assert.ok(textOf(barElement).includes('Ready for a voice command'))
assert.ok(textOf(barElement).includes('Start listening'))

const hiddenDock = dock.component({
  t: tt,
  sessionId: 's1',
  useSession: (selector) => selector({ running: false, subagent: { parentSessionId: 'p', childSessionId: 's1' }, removed: false }),
})
assert.equal(hiddenDock.type(hiddenDock.props), null)

state.cuaEnabled = false
const warningBar = dockElement.type(dockElement.props)
assert.ok(textOf(warningBar).includes('Computer Use is off.'))
assert.ok(textOf(warningBar).includes('Open settings'))

state.cuaEnabled = true
const setupProps = mainWrapper.props
setupProps.newSkydiveSession()
const start = events.find((entry) => entry[0] === 'startSession')
assert.ok(start)
assert.equal(start[1], undefined)
assert.equal(start[2].agentPreset, 'skydive')

console.log('Deep Dive Voice client smoke test passed')
