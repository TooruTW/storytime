// 遊戲規則。不碰網路，時間由外面傳進來，方便測試。
import { randomInt } from 'node:crypto'
import { drawCards, shuffle, type Level } from './deck.ts'
import { FACING, TOYS } from '../constants/toys.ts'
import type { Answered, Card, GameState, MoveMessage, Role, Shape, ShapeKind, ToolName, Toy } from '../types.ts'

export interface Player {
  role: Role | null
  ready: boolean
  ws?: unknown // 有值就是在線上；規則不需要知道它是什麼
}
export interface Room<P extends Player = Player> {
  code: string
  players: P[]
  phase: GameState['phase']
  deadline: number | null
  q: number
  cards: Card[]
  answer: number
  wrong: number
  crossed: number[]
  draft: number[]
  toys: Toy[]
  shapes: Shape[]
  nextShape: number
  swapping: boolean
  tools: Record<ToolName, boolean>
  history: Answered[]
}

// 瀏覽器傳來的東西不能信，所以每個欄位都是 unknown，檢查過才能用
export type Incoming = Record<string, unknown>

export const PICK_MS = 30_000
export const ACT_MS = 120_000
export const REVEAL_MS = 6_000
const QUESTIONS = 3
const START_CARDS = 10
const HAND = 5
const MAX_WRONG = 3
const SHAPES: unknown[] = ['line', 'arrow', 'rect', 'circle']
const MAX_SHAPES = 2000 // 不是遊戲規則，只防壞掉的連線把記憶體塞爆

export const createRoom = <P extends Player>(code: string): Room<P> => ({
  code,
  players: [],
  phase: 'lobby',
  deadline: null,
  q: 0,
  cards: [],
  answer: 0,
  wrong: 0,
  crossed: [],
  draft: [],
  toys: [],
  shapes: [],
  nextShape: 1,
  swapping: false,
  tools: { hint: true, time: true, swap: true },
  history: [],
})

const live = (room: Room) => room.cards.filter((c) => c.state === 'in')
const isNumber = (n: unknown): n is number => Number.isFinite(n)
const isToy = (t: unknown): t is number => isNumber(t) && Number.isInteger(t) && t >= 0 && t < TOYS.length
const isTool = (name: unknown): name is ToolName => name === 'hint' || name === 'time' || name === 'swap'
const toyAt = (room: Room, i: unknown): Toy | undefined => (isNumber(i) ? room.toys[i] : undefined)
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n))

function startRound(room: Room, now: number) {
  room.q = 0
  room.history = []
  room.tools = { hint: true, time: true, swap: true }
  nextQuestion(room, now)
}

function nextQuestion(room: Room, now: number) {
  // 張數延續上一題剩下的，內容依題號重抽，越後面越抽象
  const count = room.q ? live(room).length : START_CARDS
  room.q++
  room.cards = drawCards(room.q as Level, count).map((text, id) => ({ id, text, state: 'in' }))
  room.answer = randomInt(count)
  room.wrong = 0
  room.crossed = []
  room.draft = []
  room.toys = []
  room.shapes = []
  room.nextShape = 1
  room.swapping = false
  room.phase = 'pick'
  room.deadline = now + PICK_MS
}

function startAct(room: Room, now: number) {
  const rest = shuffle(TOYS.keys()).filter((t) => !room.draft.includes(t))
  room.toys = [...room.draft, ...rest].slice(0, HAND).map((t, i) => ({ t, x: 180 + i * 160, y: 500, r: FACING[t], f: false, held: false }))
  room.phase = 'act'
  room.deadline = now + ACT_MS
}

function endQuestion(room: Room, ok: boolean, now: number) {
  const card = room.cards[room.answer]
  card.state = 'answer'
  room.history.push({ text: card.text, ok, wrong: room.wrong })
  room.swapping = false
  room.phase = 'reveal'
  room.deadline = now + REVEAL_MS
}

export function tick(room: Room, now: number): boolean {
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

export function toLobby(room: Room, swapRoles = false) {
  room.phase = 'lobby'
  room.deadline = null
  for (const p of room.players) {
    p.ready = false
    if (swapRoles && p.role) p.role = p.role === 'teller' ? 'listener' : 'teller'
  }
}

// key = `階段:角色:動作`，沒列在這裡的組合一律忽略。
const actions: Record<string, (room: Room, m: Incoming, now: number) => void> = {
  'pick:teller:pick'(room, m, now) {
    if (!Array.isArray(m.toys) || m.toys.length > HAND || !m.toys.every(isToy)) return
    room.draft = [...new Set(m.toys)]
    if (m.done && room.draft.length === HAND) startAct(room, now)
  },
  'act:teller:shape'(room, m) {
    const pts = [m.x1, m.y1, m.x2, m.y2]
    if (!SHAPES.includes(m.kind) || !pts.every(isNumber) || room.shapes.length >= MAX_SHAPES) return
    const [x1, y1, x2, y2] = pts.map((n, i) => clamp(n, i % 2 ? 600 : 1000))
    room.shapes.push({ id: room.nextShape++, kind: m.kind as ShapeKind, x1, y1, x2, y2 })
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
    toy.r = FACING[m.toy]
    room.swapping = false
  },
  'act:listener:guess'(room, m, now) {
    const card = live(room).find((c) => c.id === m.id && !room.crossed.includes(c.id))
    if (!card) return
    if (card.id === room.answer) return endQuestion(room, true, now)
    card.state = 'wrong'
    room.wrong++
    if (room.wrong >= MAX_WRONG || live(room).length - room.crossed.length === 1) endQuestion(room, false, now)
  },
  'act:listener:tool'(room, m, now) {
    if (!isTool(m.name) || !room.tools[m.name]) return
    if (m.name === 'hint') {
      // 少於 5 張時提示反而降低猜中機會，不給用
      if (live(room).length < 5) return
      room.crossed = shuffle(live(room).filter((c) => c.id !== room.answer)).slice(0, 2).map((c) => c.id)
    }
    if (m.name === 'time') room.deadline! += 30_000
    if (m.name === 'swap') room.swapping = true
    room.tools[m.name] = false
  },
}

export function act(room: Room, player: Player, m: Incoming, now: number) {
  if (room.phase === 'lobby') {
    if (m.type === 'role' && (m.role === 'teller' || m.role === 'listener') && !room.players.some((p) => p !== player && p.role === m.role)) {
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
export function moveToy(room: Room, player: Player, m: Incoming): MoveMessage | null {
  if (room.phase !== 'act' || player.role !== 'teller') return null
  const toy = toyAt(room, m.i)
  if (!toy || !isNumber(m.i) || !isNumber(m.x) || !isNumber(m.y) || !isNumber(m.r)) return null
  Object.assign(toy, { x: clamp(m.x, 1000), y: clamp(m.y, 600), r: m.r % 360, f: Boolean(m.f), held: Boolean(m.held) })
  return { type: 'move', i: m.i, ...toy }
}

// 每個玩家看到的狀態。答案只給說書人，公布後才給另一個人。
export function view(room: Room, player: Player, now: number): GameState {
  const other = room.players.find((p) => p !== player)
  const base = {
    type: 'state' as const,
    code: room.code,
    role: player.role,
    ready: player.ready,
    other: other && { role: other.role, ready: other.ready, online: Boolean(other.ws) },
  }
  if (room.phase === 'lobby') return { ...base, phase: room.phase }
  const teller = player.role === 'teller'
  return {
    ...base,
    phase: room.phase,
    q: room.q,
    wrong: room.wrong,
    left: room.deadline && room.deadline - now,
    cards: room.cards,
    crossed: room.crossed,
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
