import { createLocalMatch } from './match.js'

let match
self.onmessage = ({ data }) => {
  if (data.method === 'start') {
    self.postMessage({ ready: true })
    match = createLocalMatch(data.options,
      state => {
        if (state.phase === 'finished' && match.replay) {
          const replay = match.replay()
          if (replay) self.postMessage({ replay: { ...replay, lineup: state.record.lineup },
            id: state.record.id, date: state.record.date })
        }
        self.postMessage({ state })
      },
      checkpoint => { if (checkpoint) self.postMessage({ checkpoint }) })
    match.start()
  } else if (data.method === 'act') match?.act(data.id)
  else if (data.method === 'presented') match?.presented(data.seq)
  else if (data.method === 'snapshot') self.postMessage({ snapshot: match?.replay?.() ?? null })
  else if (data.method === 'suspend') {
    match?.dispose()
    self.postMessage({ suspended: true })
  }
  else if (data.method === 'setSpeed') match?.setSpeed(data.ms)
}
