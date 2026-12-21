// do_sync requires synchronous actions. A separate thread owns Python's
// asynchronous pipes so that neither a private file descriptor nor polling
// is needed. Only one request may be outstanding for a given interpreter.
import { Worker, workerData, parentPort } from 'node:worker_threads'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

export function startDriver() {
  if (!process.env.MORTAL_S42) throw new Error('Set MORTAL_S42 to the local Mortal-S42 checkout')
  const state = new Int32Array(new SharedArrayBuffer(4096))
  const thread = new Worker(new URL(import.meta.url), { workerData: { state } })
  function request(event) {
    Atomics.store(state, 0, 0)
    thread.postMessage(event)
    if (Atomics.wait(state, 0, 0, 120000) === 'timed-out') throw new Error('Mortal-S42 timed out')
    const length = Atomics.load(state, 0)
    const answer = JSON.parse(Buffer.from(state.buffer, 4, length).toString())
    if (answer.error) throw new Error(answer.error)
    return answer
  }
  return {
    request,
    close() {
      thread.postMessage(null)
    },
  }
}

if (workerData?.state) {
  const { state } = workerData
  const script = fileURLToPath(new URL('./s42.py', import.meta.url))
  const child = spawn(process.env.PYTHON ?? 'python3', ['-I', script, process.env.MORTAL_S42], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: {
      ...process.env,
      OMP_NUM_THREADS: '1',
      VECLIB_MAXIMUM_THREADS: '1',
      OPENBLAS_NUM_THREADS: '1',
      RAYON_NUM_THREADS: '1',
    },
  })
  let stopped,
    pending = false
  function send(line) {
    const message = Buffer.from(line)
    if (message.length > state.byteLength - 4) return fail('Oversize Mortal-S42 response')
    message.copy(Buffer.from(state.buffer), 4)
    pending = false
    Atomics.store(state, 0, message.length)
    Atomics.notify(state, 0)
  }
  function fail(error) {
    stopped = JSON.stringify({ error })
    if (pending) send(stopped)
  }
  child.on('error', err => fail(err.message))
  child.on('exit', code => fail('Mortal-S42 exited with code ' + code))
  child.stdin.on('error', err => fail(err.message))
  createInterface({ input: child.stdout }).on('line', send)
  parentPort.on('message', event => {
    if (!event) {
      child.stdin.end()
      parentPort.close()
      return
    }
    pending = true
    if (stopped) send(stopped)
    else child.stdin.write(JSON.stringify(event) + '\n')
  })
}
