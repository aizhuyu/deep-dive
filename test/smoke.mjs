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
  return { ctx, state, registrations, events, getT: () => ctx.locale.bind() }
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

const { ctx, state, registrations, events } = makeContext({ cuaEnabled: true })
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
