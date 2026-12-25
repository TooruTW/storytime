import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { networkInterfaces } from 'node:os'
import { randomInt, randomUUID } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'
import type { ViteDevServer } from 'vite'
import { act, createRoom, moveToy, tick, toLobby, view, type Incoming, type Player, type Room } from './game.ts'
import type { ServerMessage } from '../types.ts'

interface Seated extends Player {
  ws: Socket | null
  token: string
}
interface ServerRoom extends Room<Seated> {
  emptySince?: number | null
}
// 每條連線多記兩件事：坐在哪個位子、有沒有回應 ping
class Socket extends WebSocket {
  seat: { room: ServerRoom; player: Seated } | null = null
  alive = true
}

const PORT = Number(process.env.PORT) || 3000
const EMPTY_ROOM_MS = 5 * 60_000
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css' }

// pnpm dev：Vite 即時編譯 React，改檔案畫面馬上更新
// pnpm start：送出 vite build 做好的 dist/，啟動時全部讀進來，清單外的網址一律 404
const DIST = new URL('../dist/', import.meta.url)
let vite: ViteDevServer | undefined
const files = new Map<string, { body: Buffer; type: string }>()
if (process.argv.includes('--dev')) {
  vite = await (await import('vite')).createServer({ server: { middlewareMode: true } })
} else {
  for (const f of await readdir(DIST, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue
    const path = join(f.parentPath, f.name)
    const url = '/' + relative(fileURLToPath(DIST), path).replaceAll('\\', '/')
    files.set(url === '/index.html' ? '/' : url, { body: await readFile(path), type: TYPES[f.name.split('.').pop()!] })
  }
}

const http = createServer((req, res) => {
  if (vite) return vite.middlewares(req, res)
  const url = req.url!.split('?')[0]
  const file = files.get(url)
  if (!file) return res.writeHead(404).end('Not found')
  // /assets/ 的檔名帶有內容代碼，內容變了檔名就會變，可以放心讓瀏覽器一直存著
  const cache = url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
  res.writeHead(200, { 'content-type': `${file.type}; charset=utf-8`, 'cache-control': cache }).end(file.body)
})

// ponytail: 房間只存在記憶體，伺服器重開就消失；要保留戰績時再接資料庫。
const rooms = new Map<string, ServerRoom>()
const send = (ws: Socket | null, data: ServerMessage) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(data))
const fail = (ws: Socket, msg: string) => send(ws, { type: 'error', msg })
const broadcast = (room: ServerRoom) => room.players.forEach((p) => send(p.ws, view(room, p, Date.now())))

function newCode() {
  let code: string
  do code = String(randomInt(1000, 10000))
  while (rooms.has(code))
  return code
}

function enter(ws: Socket, m: Incoming) {
  let room = rooms.get(String(m.code))
  let player: Seated | undefined
  if (m.type === 'create') {
    if (rooms.size >= 500) return fail(ws, '房間太多了，請稍後再試')
    room = createRoom<Seated>(newCode())
    rooms.set(room.code, room)
  }
  if (!room) return send(ws, { type: 'gone', msg: '找不到這個房間' })
  if (m.type === 'rejoin') {
    player = room.players.find((p) => p.token === m.token)
    if (!player) return send(ws, { type: 'gone', msg: '你已經不在這個房間了' })
  } else {
    // 有人斷線時，新加入的人直接接他的位子
    player = room.players.length < 2 ? { role: null, ready: false, ws: null, token: '' } : room.players.find((p) => !p.ws)
    if (!player) return fail(ws, '這個房間已經滿了')
    if (!room.players.includes(player)) room.players.push(player)
    player.token = randomUUID()
  }
  const old = player.ws
  player.ws = ws
  ws.seat = { room, player }
  if (old && old !== ws) {
    old.seat = null
    old.close(4000, 'replaced')
  }
  send(ws, { type: 'joined', code: room.code, token: player.token })
  broadcast(room)
}

function leave(ws: Socket) {
  const { room, player } = ws.seat!
  ws.seat = null
  room.players = room.players.filter((p) => p !== player)
  toLobby(room)
  if (!room.players.length) rooms.delete(room.code)
  else broadcast(room)
  send(ws, { type: 'gone' })
}

const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096, WebSocket: Socket })
wss.on('connection', (ws) => {
  ws.on('pong', () => (ws.alive = true))
  ws.on('error', () => {})
  ws.on('message', (raw) => {
    // 一則壞訊息不能拖垮所有房間
    try {
      handle(ws, JSON.parse(String(raw)))
    } catch (e) {
      console.error('忽略壞訊息：', e)
    }
  })
  ws.on('close', () => {
    if (!ws.seat) return
    const { room, player } = ws.seat
    player.ws = null
    if (room.phase === 'lobby') player.ready = false
    if (player.role === 'teller') room.toys.forEach((o) => (o.held = false))
    broadcast(room)
  })
})

function handle(ws: Socket, m: Incoming) {
  if (!m || typeof m !== 'object') return
  if (!ws.seat) return m.type === 'create' || m.type === 'join' || m.type === 'rejoin' ? enter(ws, m) : undefined
  const { room, player } = ws.seat
  if (m.type === 'leave') return leave(ws)
  if (m.type === 'move') {
    const moved = moveToy(room, player, m)
    if (moved) room.players.forEach((p) => p !== player && send(p.ws, moved))
    return
  }
  act(room, player, m, Date.now())
  broadcast(room)
}

setInterval(() => {
  const now = Date.now()
  for (const room of rooms.values()) {
    if (tick(room, now)) broadcast(room)
    if (room.players.some((p) => p.ws)) room.emptySince = null
    else if (now - (room.emptySince ??= now) > EMPTY_ROOM_MS) rooms.delete(room.code)
  }
}, 200)

// 拔網路線不會觸發 close，用 ping 找出死掉的連線
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate()
    ws.alive = false
    ws.ping()
  }
}, 10_000)

const quit = (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `連接埠 ${PORT} 已被占用，先關掉另一個，或設定 PORT 換一個` : e)
  process.exit(1)
}
http.on('error', quit)
wss.on('error', quit)
http.listen(PORT, () => {
  console.log(`這台電腦：http://localhost:${PORT}`)
  for (const n of Object.values(networkInterfaces()).flat())
    if (n?.family === 'IPv4' && !n.internal) console.log(`同一個 Wi-Fi：http://${n.address}:${PORT}`)
})
