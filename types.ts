// server 和 React 共用的資料形狀

export type Role = 'teller' | 'listener'
export type ShapeKind = 'line' | 'arrow' | 'rect' | 'circle'
export type ToolName = 'hint' | 'time' | 'swap'

export interface Card {
  id: number
  text: string
  state: 'in' | 'wrong' | 'answer'
}

// 桌上的玩具。t 是 TOYS 的編號，r 是面對的方向（見 FACING），f 是有沒有躺下
export interface Toy {
  t: number
  x: number
  y: number
  r: number
  f: boolean
  held: boolean
}

export interface NewShape {
  kind: ShapeKind
  x1: number
  y1: number
  x2: number
  y2: number
}
export interface Shape extends NewShape {
  id: number
}

export interface Answered {
  text: string
  ok: boolean
  wrong: number
}

interface BaseState {
  type: 'state'
  code: string
  role: Role | null
  ready: boolean
  other?: { role: Role | null; ready: boolean; online: boolean }
}
export interface LobbyState extends BaseState {
  phase: 'lobby'
}
export interface RoundState extends BaseState {
  phase: 'pick' | 'act' | 'reveal' | 'result'
  q: number
  wrong: number
  left: number | null
  cards: Card[]
  crossed: number[] // 用「提示」劃掉的錯卡，牌還在場上，只是不能猜
  answer: number | null // 公布前，聽故事的人拿到 null
  draft: number[]
  toys: Toy[]
  shapes: Shape[]
  tools: Record<ToolName, boolean>
  swapping: boolean
  history: Answered[]
  score: number
}
export type GameState = LobbyState | RoundState

export interface MoveMessage extends Toy {
  type: 'move'
  i: number
}

// 瀏覽器 → server
export type ClientMessage =
  | { type: 'create' }
  | { type: 'join'; code: string }
  | { type: 'rejoin'; code: string; token: string }
  | { type: 'leave' }
  | { type: 'role'; role: Role }
  | { type: 'ready' }
  | { type: 'again'; swap: boolean }
  | { type: 'pick'; toys: number[]; done?: boolean }
  | { type: 'swap'; i: number; toy: number }
  | { type: 'swap'; cancel: true }
  | { type: 'erase'; id: number | 'all' }
  | { type: 'guess'; id: number }
  | { type: 'tool'; name: ToolName }
  | ({ type: 'shape' } & NewShape)
  | MoveMessage

// server → 瀏覽器
export type ServerMessage =
  | GameState
  | MoveMessage
  | { type: 'joined'; code: string; token: string }
  | { type: 'error'; msg: string }
  | { type: 'gone'; msg?: string }
