// randomUUID is restricted to secure contexts. Match the worker's fallback
// when playing from an HTTP server on the local network.
function replayId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
}

// Keep private walls out of the statistical archive, live view, and other
// works' libraries. One transaction also enforces retention across tabs.
export function replayLibrary(prefix, limit=30) {
  const memory = new Map()
  let ready, pending=Promise.resolve()
  function retained(rows, remove) {
    let practice = 0, free = 0
    return rows.sort((a,b)=>b.date-a.date).filter(row=>{
      // Explicit saves, including imports and bookmarks, never expire.
      if (!row.auto) return true
      const count = row.record.scenario ? ++practice : ++free
      if (count <= limit) return true
      remove?.(row.id)
      return false
    })
  }
  function connect() {
    if (!ready) ready = new Promise((resolve,reject)=>{
      const request = indexedDB.open(prefix+'replays',1)
      request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'id'})
      request.onsuccess=()=>resolve(request.result)
      request.onerror=request.onblocked=()=>reject(Error('Storage unavailable'))
    })
    return ready
  }
  async function transaction(change) {
    const db = await connect()
    return new Promise((resolve,reject)=>{
      const tx = db.transaction('records',change?'readwrite':'readonly')
      const store = tx.objectStore('records')
      if (change?.remove) store.delete(change.remove)
      if (change?.row) store.put(change.row)
      const query = store.getAll()
      query.onsuccess=()=>{
        if (change?.row) retained(query.result, id=>store.delete(id))
      }
      tx.oncomplete=()=>resolve(query.result)
      tx.onabort=()=>reject(tx.error)
    })
  }
  return {
    save(record,{id=replayId(),date=Date.now(),auto=false}={}) {
      const row={id,date,auto,record}
      pending=pending.then(async()=>{
        try {
          await transaction({row})
          memory.delete(id)
          return true
        } catch {
          memory.set(id,row)
          retained([...memory.values()],key=>memory.delete(key))
          return false
        }
      })
      return pending
    },
    remove(id) {
      pending=pending.then(()=>{
        const local = memory.delete(id)
        return transaction({remove:id}).then(()=>true,()=>local)
      })
      return pending
    },
    async read() {
      await pending
      let rows=[], temporary=false
      try { rows=await transaction() } catch { temporary=true }
      const data = rows.filter(r=>!memory.has(r.id)).concat([...memory.values()])
      // A quota failure can leave both persistent and temporary entries.
      return {rows:retained(data),temporary:temporary || !!memory.size}
    },
  }
}
