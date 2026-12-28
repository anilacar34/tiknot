// Really starts a packaged Tiknot: the window has to load, a note has to
// be saved, and it has to still be there after a restart.
//   node build/smoke.mjs <path to the program>
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const program = path.resolve(process.argv[2])
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiknot-smoke-'))
const debugPort = 47721
let output = ''
let step = 'starting'

// On GitHub this shows the reason on the build's summary page.
process.on('uncaughtException', (err) => {
  const text = `${step}: ${err.message}\n${output.split('\n').filter((l) => l && !l.startsWith('File exists')).slice(-15).join('\n')}`
  console.log(process.env.GITHUB_ACTIONS ? `::error::${text.replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}` : text)
  process.exit(1)
})

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

async function waitFor(what, check) {
  for (const end = Date.now() + 90_000; Date.now() < end; await sleep(500)) {
    const value = await check().catch(() => null)
    if (value) return value
  }
  throw new Error(`timed out waiting for ${what}`)
}

/** Runs an expression in the app's own window. */
function evaluate(page, expression) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(page.webSocketDebuggerUrl)
    socket.onopen = () =>
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }))
    socket.onmessage = ({ data }) => {
      socket.close()
      resolve(JSON.parse(data).result?.result?.value)
    }
    socket.onerror = () => reject(new Error('cannot reach the window'))
  })
}

async function run(name, action) {
  step = name
  const args = [`--remote-debugging-port=${debugPort}`]
  // Build machines have no sandbox helper set up for a program that is not installed.
  if (process.platform === 'linux') args.push('--no-sandbox')
  const child = spawn(program, args, {
    // Its own data folder, and its own place for the start-at-login entry.
    env: { ...process.env, TIKNOT_DATA: path.join(dir, 'data'), XDG_CONFIG_HOME: path.join(dir, 'config') },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  })
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => { output += data; process.stderr.write(data) })
  const exited = new Promise((done) => child.once('exit', done))
  try {
    const page = await waitFor('the window', async () => {
      const pages = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
      return pages.find((p) => p.type === 'page' && p.url.endsWith('/renderer/index.html'))
    })
    await action(page)
  } finally {
    if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
    else process.kill(-child.pid, 'SIGTERM')
    await Promise.race([exited, sleep(10_000)])
    // The next start has to find it really gone, or it would hand over to it and quit.
    for (let i = 0; i < 40 && (await fetch(`http://127.0.0.1:${debugPort}/json/version`).catch(() => null)); i++) await sleep(500)
    if (process.platform !== 'win32') try { process.kill(-child.pid, 'SIGKILL') } catch { /* already gone */ }
    await sleep(1000)
  }
}

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
await run('first start', async (page) => {
  await waitFor('the interface', () => evaluate(page, `document.querySelectorAll('#app button').length > 3`))
  const shown = await evaluate(page, `api.info().then((i) => i.version)`)
  if (shown !== version) throw new Error(`version is ${shown}, expected ${version}`)
  const id = await evaluate(page, `(async () => {
    const [ws] = await api.workspaces()
    return api.create({ ws: ws.id, title: 'smoke-test', desc: '', due: null, body: 'kept', kind: 'task' })
  })()`)
  if (!id) throw new Error('saving failed')
})
await run('second start', async (page) => {
  await waitFor('the note in the list', () => evaluate(page, `document.body.innerText.includes('smoke-test')`))
  const body = await evaluate(page, `api.list().then((notes) => api.body(notes.find((n) => n.title === 'smoke-test').id))`)
  if (!JSON.stringify(body)?.includes('kept')) throw new Error(`not kept: ${JSON.stringify(body)}`)
})
fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
console.log('OK: the window opened, the note was saved and is still there after a restart')
process.exit(0)
