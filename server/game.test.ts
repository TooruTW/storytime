import test from 'node:test'
import assert from 'node:assert/strict'
import { DECK, drawCards, type Level } from './deck.ts'
import { MODELS } from '../constants/models.ts'
import { TOYS } from '../constants/toys.ts'
import { ACT_MS, PICK_MS, REVEAL_MS, act, createRoom, moveToy, tick, view, type Player, type Room } from './game.ts'
import type { RoundState, ToolName } from '../types.ts'

interface Game {
  room: Room
  t: Player
  l: Player
}

function start(): Game {
  const room = createRoom('1234')
  const [t, l] = ['teller', 'listener'].map((role) => {
    const p: Player = { role: null, ready: false }
    room.players.push(p)
    act(room, p, { type: 'role', role }, 0)
    return p
  })
  act(room, t, { type: 'ready' }, 0)
  act(room, l, { type: 'ready' }, 0)
  return { room, t, l }
}
const see = (room: Room, p: Player) => view(room, p, 0) as RoundState
const left = (room: Room) => room.cards.filter((c) => c.state === 'in')
const pick = ({ room, t }: Game) => act(room, t, { type: 'pick', toys: [0, 1, 2, 3, 4], done: true }, 0)
const wrong = ({ room, l }: Game) => act(room, l, { type: 'guess', id: left(room).find((c) => c.id !== room.answer && !room.crossed.includes(c.id))!.id }, 0)
const right = ({ room, l }: Game) => act(room, l, { type: 'guess', id: room.answer }, 0)
const next = ({ room }: Game) => tick(room, room.deadline!)

test('題庫夠大、不重複，每次抽 10 張不同的', () => {
  assert.equal(TOYS.length, 30)
  assert.ok(TOYS.every((name) => MODELS[name]?.length))
  assert.ok(DECK[1].length > 400 && DECK[2].length >= 60 && DECK[3].length >= 60)
  for (const level of [1, 2, 3] as Level[]) {
    assert.equal(new Set(DECK[level]).size, DECK[level].length)
    for (let i = 0; i < 200; i++) {
      const cards = drawCards(level, 10)
      assert.equal(new Set(cards).size, 10)
      assert.ok(cards.every((c) => DECK[level].includes(c)))
    }
  }
})

test('卡片數 10 → 7 → 6 → 5，第 3 題後結算', () => {
  const g = start()
  assert.equal(left(g.room).length, 10)
  pick(g); wrong(g); wrong(g); right(g)
  assert.equal(left(g.room).length, 7)
  next(g)
  assert.equal(left(g.room).length, 7)
  assert.ok(g.room.cards.every((c) => DECK[2].includes(c.text)))
  pick(g); right(g)
  assert.equal(left(g.room).length, 6)
  next(g); pick(g); right(g); next(g)
  assert.equal(g.room.phase, 'result')
  assert.equal(see(g.room, g.l).score, 5)
  act(g.room, g.l, { type: 'again', swap: true }, 0)
  assert.equal(g.l.role, 'teller')
  assert.equal(g.room.phase, 'lobby')
})

test('連錯兩題，第 3 題剩 2 張，再錯一次就失敗', () => {
  const g = start()
  for (const n of [6, 2]) {
    pick(g); wrong(g); wrong(g); wrong(g)
    assert.equal(g.room.phase, 'reveal')
    assert.equal(left(g.room).length, n)
    next(g)
  }
  pick(g); wrong(g)
  assert.equal(g.room.phase, 'reveal')
  assert.equal(g.room.history[2].ok, false)
})

test('時間到：沒選滿自動補滿，表演超時算錯', () => {
  const { room, t } = start()
  act(room, t, { type: 'pick', toys: [7] }, 0)
  assert.equal(tick(room, PICK_MS - 1), false)
  tick(room, PICK_MS)
  assert.equal(room.toys[0].t, 7)
  assert.equal(new Set(room.toys.map((o) => o.t)).size, 5)
  tick(room, PICK_MS + ACT_MS)
  assert.equal(room.phase, 'reveal')
  assert.equal(room.history[0].ok, false)
  tick(room, PICK_MS + ACT_MS + REVEAL_MS)
  assert.equal(room.q, 2)
})

test('道具：提示不影響分數，每輪一次', () => {
  const g = start()
  pick(g)
  const tool = (name: ToolName) => act(g.room, g.l, { type: 'tool', name }, 0)
  tool('hint')
  assert.equal(g.room.crossed.length, 2)
  assert.ok(!g.room.crossed.includes(g.room.answer))
  const before = g.room.deadline!
  tool('time'); tool('time')
  assert.equal(g.room.deadline, before + 30_000)
  tool('swap')
  act(g.room, g.t, { type: 'swap', i: 0, toy: 1 }, 0) // 已在桌上，不能換
  assert.equal(g.room.toys[0].t, 0)
  act(g.room, g.t, { type: 'swap', i: 0, toy: 9 }, 0)
  assert.equal(g.room.swapping, false)
  assert.equal(g.room.toys[0].t, 9)
  assert.equal(g.room.toys[0].r, 90) // 龍一開始面對右邊
  right(g)
  assert.equal(left(g.room).length, 9)
})

test('答案不會送給聽故事的人，也不能越權或亂傳', () => {
  const g = start()
  assert.equal(see(g.room, g.l).answer, null)
  pick(g)
  assert.equal(see(g.room, g.l).answer, null)
  assert.equal(see(g.room, g.t).answer, g.room.answer)
  act(g.room, g.t, { type: 'guess', id: g.room.answer }, 0)
  act(g.room, g.l, { type: 'shape', kind: 'line', x1: 0, y1: 0, x2: 9, y2: 9 }, 0)
  act(g.room, g.t, { type: 'shape', kind: 'pen', x1: 0, y1: 0, x2: 9, y2: 9 }, 0)
  assert.equal(g.room.phase, 'act')
  assert.equal(g.room.shapes.length, 0)
  assert.equal(moveToy(g.room, g.l, { i: 0, x: 1, y: 1, r: 0 }), null)
  assert.equal(moveToy(g.room, g.t, { i: 'length', x: 1, y: 1, r: 0 }), null)
  assert.equal(moveToy(g.room, g.t, { i: 0, x: 9999, y: 1, r: 0 })?.x, 1000)
})
