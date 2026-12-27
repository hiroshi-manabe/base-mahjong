import test from 'node:test'
import assert from 'node:assert/strict'
import { validAnnouncements } from '../src/games/announcement-policy.js'
import { validateGame } from '../scripts/game-files.mjs'

const sample = { anchor:'seat',durationMs:700,motion:'shrink' }
const manifest = announcements => ({
  id:'practice', title:'試験卓', formatVersion:1,
  players:['a','b','c','d'].map(id=>({id,name:id})),
  table:{ announcements },
  extensions:[{id:'mark',apiVersion:1,target:'table.phase',mode:'augment',module:'./mark.js'}],
})

test('only riichi can move its announcement ahead of the public discard', () => {
  for (const order of ['beforeDiscard','afterDiscard'])
    validateGame(manifest({riichi:{...sample,order}}))
  for (const [key,order] of [['call','beforeDiscard'],['win','afterDiscard'],['riichi',true],['riichi','now']])
    assert.throws(()=>validateGame(manifest({[key]:{...sample,order}})),/announcements/)
})

test('authors can independently configure an announcement, preserving defaults elsewhere', () => {
  for (const key of ['riichi','call','win']) {
    assert.doesNotThrow(()=>validateGame(manifest({[key]:sample})))
    assert.ok(validAnnouncements({[key]:{anchor:'center',durationMs:200}}))
    assert.ok(validAnnouncements({[key]:{...sample,durationMs:2000,motion:'stamp'}}))
  }
})

test('unknown cues, arbitrary fields, invalid positions and unbounded delays are rejected', () => {
  for (const invalid of [null, [], {draw:sample}, {call:[]}, ...[
    {durationMs:199},{durationMs:2001},{durationMs:400.1},{durationMs:'450'},{durationMs:NaN},
    {durationMs:Infinity},{anchor:'rack'},{motion:'spin'},{foo:true},{motion:null}
  ].map(overrides=>({win:{...sample,...overrides}}))]) {
    assert.throws(()=>validateGame(manifest(invalid)), /table\.announcements/)
  }
  const bad = manifest({win:sample})
  bad.extensions[0].mode = 'replace'
  assert.throws(()=>validateGame(bad), /target, mode/)
})
