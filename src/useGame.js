import { useEffect, useRef, useState } from 'react'

// 用 sessionStorage：每個分頁各自一個身分，重新整理會回到原本的位子
const loadSeat = () => JSON.parse(sessionStorage.getItem('seat') || 'null')
const clamp = (n, max) => Math.min(max, Math.max(0, n))
const moveMessage = (i, { x, y, r, f, held }) => ({ type: 'move', i, x, y, r, f, held })

// 負責跟 server 的 WebSocket 連線。
// state：undefined＝連線中、null＝還沒進房間、其他＝server 給的最新遊戲狀態
export function useGame() {
  const [state, setState] = useState(undefined)
  const [toast, setToast] = useState('')
  const latest = useRef(undefined) // WebSocket 的 callback 要讀到最新的 state，不能讀到舊的
  const socket = useRef(null)
  const toastTimer = useRef(0)

  function update(next) {
    latest.current = next
    setState(next)
  }

  function send(data) {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(data))
  }

  function notify(text, ms) {
    clearTimeout(toastTimer.current)
    setToast(text)
    if (ms) toastTimer.current = setTimeout(() => setToast(''), ms)
  }

  // 說書人改玩具：自己的畫面先動，再告訴 server
  function moveToy(i, patch) {
    const s = latest.current
    if (s?.role !== 'teller' || s.phase !== 'act' || !s.toys[i]) return
    const toy = { ...s.toys[i], ...patch }
    toy.x = clamp(toy.x, 1000)
    toy.y = clamp(toy.y, 600)
    toy.r %= 360
    update({ ...s, toys: s.toys.with(i, toy) })
    send(moveMessage(i, toy))
  }

  useEffect(() => {
    let stopped = false
    let retry
    let resync = false

    function receiveState(next) {
      const prev = latest.current
      // 桌面以說書人自己的畫面為準，不被路上較舊的狀態拉回去；重連後補送斷線期間的變動
      const sameAct = next.phase === 'act' && prev?.phase === 'act' && prev.q === next.q
      if (sameAct && next.role === 'teller') {
        next.toys = next.toys.map((toy, i) => ({ ...prev.toys[i], t: toy.t }))
        if (resync) next.toys.forEach((toy, i) => send(moveMessage(i, toy)))
      }
      resync = false
      if (prev?.other?.online && next.other && !next.other.online) notify('對方斷線了，等他回來', 4000)
      update({ ...next, endsAt: performance.now() + (next.left || 0) })
    }

    function receive(m) {
      if (m.type === 'state') receiveState(m)
      if (m.type === 'error') notify(m.msg, 3000)
      if (m.type === 'joined') {
        sessionStorage.setItem('seat', JSON.stringify({ code: m.code, token: m.token }))
        resync = true
        notify('')
      }
      if (m.type === 'gone') {
        sessionStorage.removeItem('seat')
        update(null)
        if (m.msg) notify(m.msg, 3000)
      }
      if (m.type === 'move' && latest.current?.toys) {
        const { i, ...toy } = m
        update({ ...latest.current, toys: latest.current.toys.with(i, toy) })
      }
    }

    function connect() {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
      socket.current = ws
      ws.onopen = () => {
        if (stopped) return
        notify('')
        const seat = loadSeat()
        if (seat) send({ type: 'rejoin', ...seat })
        else update(null)
      }
      ws.onmessage = (e) => !stopped && receive(JSON.parse(e.data))
      ws.onclose = (e) => {
        if (stopped) return
        if (e.code === 4000) return notify('這個位子已經在別的分頁打開')
        notify('連線中斷，重新連線中…')
        retry = setTimeout(connect, 1000)
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(retry)
      socket.current.close()
    }
  }, [])

  return { state, toast, send, moveToy }
}
