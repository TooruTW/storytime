// 遊戲規則。不碰網路，時間由外面傳進來，方便測試。
import { randomInt } from 'node:crypto'
import { drawCards, shuffle } from './deck.js'
import { TOYS } from './public/toys.js'

export const PICK_MS = 30_000
export const ACT_MS = 120_000
export const REVEAL_MS = 6_000
const QUESTIONS = 3
const START_CARDS = 10
const HAND = 5
const MAX_WRONG = 3
const SHAPES = ['line', 'arrow', 'rect', 'circle']
const MAX_SHAPES = 2000 // 不是遊戲規則，只防壞掉的連線把記憶體塞爆

export const createRoom = (code) => ({ code, players: [], phase: 'lobby' })

const live = (room) => room.cards.filter((c) => c.state === 'in')
const isToy = (t) => Number.isInteger(t) && t >= 0 && t < TOYS.length
const toyAt = (room, i) => (Number.isInteger(i) ? room.toys[i] : undefined)
const clamp = (n, max) => Math.min(max, Math.max(0, n))

function startRound(room, now) {
  room.cards = null
  room.q = 0
  room.history = []
  room.tools = { hide: true, time: true, swap: true }
  nextQuestion(room, now)
}

function nextQuestion(room, now) {
  // 張數延續上一題剩下的，內容依題號重抽，越後面越抽象
  const count = room.cards ? live(room).length : START_CARDS
  room.q++
  room.cards = drawCards(room.q, count).map((text, id) => ({ id, text, state: 'in' }))
  room.answer = randomInt(count)
  room.wrong = 0
  room.hidden = []
  room.draft = []
  room.toys = []
  room.shapes = []
  room.nextShape = 1
  room.swapping = false
  room.phase = 'pick'
  room.deadline = now + PICK_MS
}

function startAct(room, now) {
  const rest = shuffle(TOYS.keys()).filter((t) => !room.draft.includes(t))
  room.toys = [...room.draft, ...rest].slice(0, HAND).map((t, i) => ({ t, x: 180 + i * 160, y: 500, r: 0, f: false, held: false }))
  room.phase = 'act'
  room.deadline = now + ACT_MS
}

function endQuestion(room, ok, now) {
  const card = room.cards[room.answer]
  card.state = 'answer'
  room.history.push({ text: card.text, ok, wrong: room.wrong })
  room.swapping = false
  room.phase = 'reveal'
  room.deadline = now + REVEAL_MS
}

export function tick(room, now) {
  if (!room.deadline || now < room.deadline) return false
  if (room.phase === 'pick') startAct(room, now)
  else if (room.phase === 'act') endQuestion(room, false, now)
  else if (room.phase === 'reveal') {
    if (room.q < QUESTIONS) nextQuestion(room, now)
    else {
      room.phase = 'result'
      room.deadline = null
    }
  }
  return true
}

export function toLobby(room, swapRoles = false) {
  room.phase = 'lobby'
  room.deadline = null
  for (const p of room.players) {
    p.ready = false
    if (swapRoles && p.role) p.role = p.role === 'teller' ? 'listener' : 'teller'
  }
}

// key = `階段:角色:動作`，沒列在這裡的組合一律忽略。
const actions = {
  'pick:teller:pick'(room, m, now) {
    if (!Array.isArray(m.toys) || m.toys.length > HAND || !m.toys.every(isToy)) return
    room.draft = [...new Set(m.toys)]
    if (m.done && room.draft.length === HAND) startAct(room, now)
  },
  'act:teller:shape'(room, m) {
    const pts = [m.x1, m.y1, m.x2, m.y2]
    if (!SHAPES.includes(m.kind) || !pts.every(Number.isFinite) || room.shapes.length >= MAX_SHAPES) return
    const [x1, y1, x2, y2] = pts.map((n, i) => clamp(n, i % 2 ? 600 : 1000))
    room.shapes.push({ id: room.nextShape++, kind: m.kind, x1, y1, x2, y2 })
  },
  'act:teller:erase'(room, m) {
    room.shapes = m.id === 'all' ? [] : room.shapes.filter((s) => s.id !== m.id)
  },
  'act:teller:swap'(room, m) {
    const used = room.toys.some((o) => o.t === m.toy)
    if (m.cancel) room.swapping = false
    const toy = toyAt(room, m.i)
    if (!room.swapping || !isToy(m.toy) || used || !toy) return
    toy.t = m.toy
    room.swapping = false
  },
  'act:listener:guess'(room, m, now) {
    const card = live(room).find((c) => c.id === m.id && !room.hidden.includes(c.id))
    if (!card) return
    if (card.id === room.answer) return endQuestion(room, true, now)
    card.state = 'wrong'
    room.wrong++
    if (room.wrong >= MAX_WRONG || live(room).length - room.hidden.length === 1) endQuestion(room, false, now)
  },
  'act:listener:tool'(room, m, now) {
    if (!Object.hasOwn(room.tools, m.name) || !room.tools[m.name]) return
    if (m.name === 'hide') {
      // 少於 5 張時遮牌反而降低猜中機會，不給用
      if (live(room).length < 5) return
      room.hidden = shuffle(live(room).filter((c) => c.id !== room.answer)).slice(0, 2).map((c) => c.id)
    }
    if (m.name === 'time') room.deadline += 30_000
    if (m.name === 'swap') room.swapping = true
    room.tools[m.name] = false
  },
}

export function act(room, player, m, now) {
  if (room.phase === 'lobby') {
    if (m.type === 'role' && ['teller', 'listener'].includes(m.role) && !room.players.some((p) => p !== player && p.role === m.role)) {
      player.role = player.role === m.role ? null : m.role // 再點一次就放掉，兩人才能互換
      player.ready = false
    }
    if (m.type === 'ready' && player.role) player.ready = !player.ready
    if (room.players.length === 2 && room.players.every((p) => p.ready)) startRound(room, now)
  } else if (room.phase === 'result') {
    if (m.type === 'again') toLobby(room, Boolean(m.swap))
  } else {
    const key = `${room.phase}:${player.role}:${m.type}`
    if (Object.hasOwn(actions, key)) actions[key](room, m, now)
  }
}

// 拖曳很頻繁，獨立處理，只轉發這一個玩具。
export function moveToy(room, player, m) {
  if (room.phase !== 'act' || player.role !== 'teller') return null
  const toy = toyAt(room, m.i)
  if (!toy || ![m.x, m.y, m.r].every(Number.isFinite)) return null
  Object.assign(toy, { x: clamp(m.x, 1000), y: clamp(m.y, 600), r: m.r % 360, f: Boolean(m.f), held: Boolean(m.held) })
  return { type: 'move', i: m.i, ...toy }
}

// 每個玩家看到的狀態。答案只給說書人，公布後才給另一個人。
export function view(room, player, now) {
  const other = room.players.find((p) => p !== player)
  const base = {
    type: 'state',
    code: room.code,
    phase: room.phase,
    role: player.role,
    ready: player.ready,
    other: other && { role: other.role, ready: other.ready, online: Boolean(other.ws) },
  }
  if (room.phase === 'lobby') return base
  const teller = player.role === 'teller'
  return {
    ...base,
    q: room.q,
    wrong: room.wrong,
    left: room.deadline && room.deadline - now,
    cards: room.cards,
    hidden: room.hidden,
    answer: teller || !['pick', 'act'].includes(room.phase) ? room.answer : null,
    draft: teller ? room.draft : [],
    toys: room.toys,
    shapes: room.shapes,
    tools: room.tools,
    swapping: room.swapping,
    history: room.history,
    score: live(room).length,
  }
}
