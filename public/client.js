import { TOYS } from '/toys.js'

const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const NS = 'http://www.w3.org/2000/svg'
const stage = $('#stage')
let ws
let S = null // 伺服器給的最新狀態
let endsAt = 0
let selected = null // 聽故事的人點選的卡
let draft = [] // 說書人選的玩具
let swapOut = null
let mode = 'move'
let active = 0 // 最後碰過的玩具
let drag = null
let resync = false
let cardsKey, boxKey

// ---- 連線 ----
// 用 sessionStorage：每個分頁各自一個身分，重新整理會回到原本的位子
const seat = () => JSON.parse(sessionStorage.getItem('seat') || 'null')
const send = (data) => ws.readyState === 1 && ws.send(JSON.stringify(data))

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`)
  ws.onopen = () => {
    toast('')
    if (seat()) send({ type: 'rejoin', ...seat() })
    else show('home')
  }
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.type === 'joined') {
      sessionStorage.setItem('seat', JSON.stringify({ code: m.code, token: m.token }))
      resync = true
      toast('')
    }
    if (m.type === 'error') toast(m.msg, 3000)
    if (m.type === 'gone') {
      sessionStorage.removeItem('seat')
      S = null
      show('home')
      if (m.msg) toast(m.msg, 3000)
    }
    if (m.type === 'move' && S?.toys) {
      S.toys[m.i] = m
      drawToys()
    }
    if (m.type === 'state') update(m)
  }
  ws.onclose = (e) => {
    if (e.code === 4000) return toast('這個位子已經在別的分頁打開')
    toast('連線中斷，重新連線中…')
    setTimeout(connect, 1000)
  }
}

let toastTimer
function toast(text, ms) {
  clearTimeout(toastTimer)
  $('#toast').textContent = text
  if (ms) toastTimer = setTimeout(() => ($('#toast').textContent = ''), ms)
}
const show = (id) => $$('main').forEach((el) => (el.hidden = el.id !== id))

// ---- 畫面 ----
function update(next) {
  const newQuestion = S?.q !== next.q || S?.phase !== next.phase
  if (newQuestion) {
    selected = swapOut = drag = null
    active = 0
    if (next.phase === 'pick') {
      draft = next.draft
      mode = 'move'
    }
  }
  // 桌面以說書人自己的畫面為準，不被路上較舊的狀態拉回去；重連後補送斷線期間的變動
  if (!newQuestion && next.phase === 'act' && next.role === 'teller') {
    next.toys = next.toys.map((o, i) => ({ ...S.toys[i], t: o.t }))
    if (resync) next.toys.forEach((o, i) => send({ type: 'move', i, x: o.x, y: o.y, r: o.r, f: o.f, held: o.held }))
  }
  resync = false
  if (S?.other?.online && next.other && !next.other.online) toast('對方斷線了，等他回來', 4000)
  S = next
  endsAt = performance.now() + (S.left || 0)
  clock()
  if (S.phase === 'lobby') lobby()
  else if (S.phase === 'result') result()
  else game()
}

function lobby() {
  show('lobby')
  $('#lobbyCode').textContent = S.code
  $('#lobbyHint').textContent = !S.other
    ? '把房號告訴朋友，等他加入'
    : !S.other.online ? '對方斷線了，等他回來，或讓別人用房號加入'
    : S.other.ready ? '對方準備好了' : '對方在房間裡，還沒按準備'
  for (const b of $$('#roles button')) {
    const mine = S.role === b.dataset.role
    const theirs = S.other?.role === b.dataset.role
    b.disabled = theirs
    b.setAttribute('aria-pressed', mine)
    b.querySelector('em').textContent = mine ? '你（再按一次取消）' : theirs ? '對方選了' : ''
  }
  $('#ready').disabled = !S.role
  $('#ready').textContent = !S.role ? '先選一個角色' : S.ready ? '已準備，按一下取消' : '準備好了'
}

function game() {
  show('game')
  const teller = S.role === 'teller'
  const acting = S.phase === 'act'
  const text = S.cards[S.answer]?.text
  const last = S.history.at(-1)
  $('#gameCode').textContent = S.code
  $('#question').textContent = `第 ${S.q} / 3 題（${['具體情境', '轉個彎', '抽象概念'][S.q - 1]}）`
  $('#lives').textContent = `猜錯 ${S.wrong} / 3`
  $('#brief').textContent =
    S.phase === 'reveal' ? `${last.ok ? '猜對了！' : '這題沒猜中。'}答案是「${text}」`
    : teller ? `${S.phase === 'pick' ? '選 5 個玩具來演' : '不說話，演出'}「${text}」`
    : S.phase === 'pick' ? '說書人正在挑玩具，先看看有哪些卡片'
    : S.swapping ? '等說書人換玩具，可以繼續猜' : '他在演哪一張？'

  const remain = S.cards.filter((c) => c.state === 'in').length
  $('#cardsTitle').textContent = `剩 ${remain} 張卡`
  if (S.cards[selected]?.state !== 'in' || S.hidden.includes(selected)) selected = null
  // 內容沒變就不重建，否則按到一半的卡片會被換掉，點擊和焦點都會不見
  const key = JSON.stringify([S.cards, S.hidden, S.answer, selected, teller, acting])
  $('#cards').classList.toggle('teller', teller)
  if (key !== cardsKey) $('#cards').replaceChildren(...S.cards.map((c) => {
    const b = document.createElement('button')
    const covered = S.hidden.includes(c.id)
    b.textContent = covered && !teller ? '遮住了' : c.text
    b.className = c.state === 'answer' || c.id === S.answer ? 'answer' : c.state === 'wrong' ? 'wrong' : covered ? 'covered' : ''
    b.disabled = teller || !acting || c.state !== 'in' || covered
    b.setAttribute('aria-pressed', selected === c.id)
    b.onclick = () => {
      selected = c.id
      game()
      $('#cards [aria-pressed=true]').focus()
    }
    return b
  }))
  cardsKey = key
  $('#guess').hidden = teller
  $('#guess').disabled = !acting || selected === null

  $('#draw').hidden = !teller
  $$('#draw button').forEach((b) => (b.disabled = !acting))
  $$('#draw [data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode))
  $('#tools').hidden = teller
  $$('#tools button').forEach((b) => {
    const name = b.dataset.tool
    b.disabled = !acting || !S.tools[name] || (name === 'hide' && remain < 5)
  })
  stage.setAttribute('class', !teller || !acting ? 'watch' : mode === 'move' ? '' : mode === 'erase' ? 'erase' : 'draw')
  drawBox(teller)
  $('#shapes').replaceChildren(...S.shapes.map(shapeEl))
  drawToys()
}

function result() {
  show('result')
  $('#score').textContent = `${S.score} 張`
  const right = S.history.filter((h) => h.ok).length
  $('#verdict').textContent = `三題猜對 ${right} 題，滿分是剩 7 張`
  $('#history').replaceChildren(...S.history.map((h) => {
    const li = document.createElement('li')
    li.textContent = `${h.text}：${h.ok ? (h.wrong ? `錯 ${h.wrong} 次後猜對` : '一次就猜對') : '沒猜中'}`
    return li
  }))
}

// ---- 玩具箱 ----
function drawBox(teller) {
  const picking = teller && S.phase === 'pick'
  const swapping = teller && S.phase === 'act' && S.swapping
  const box = $('#box')
  box.hidden = !picking && !swapping
  const key = JSON.stringify([picking, swapping, draft, swapOut, S.toys.map((o) => o.t)])
  if (box.hidden || key === boxKey) return
  boxKey = key
  const button = (t, pressed, disabled, onclick) => {
    const b = document.createElement('button')
    b.className = 'toybtn'
    b.dataset.toy = t
    b.innerHTML = `<i>${TOYS[t].icon}</i>${TOYS[t].name}`
    b.setAttribute('aria-pressed', pressed)
    b.disabled = disabled
    b.onclick = () => {
      onclick()
      drawBox(teller)
      box.querySelector(`[data-toy="${t}"]`)?.focus()
    }
    return b
  }
  const title = (text) => Object.assign(document.createElement('h2'), { textContent: text })
  const kinds = document.createElement('div')
  kinds.className = 'kinds'
  for (const [kind, toys] of Map.groupBy(TOYS.keys(), (t) => TOYS[t].kind)) {
    const div = document.createElement('div')
    div.append(title(kind), ...toys.map((t) => {
      if (picking) return button(t, draft.includes(t), draft.length === 5 && !draft.includes(t), () => {
        draft = draft.includes(t) ? draft.filter((x) => x !== t) : [...draft, t]
        send({ type: 'pick', toys: draft })
      })
      return button(t, false, swapOut === null || S.toys.some((o) => o.t === t), () => send({ type: 'swap', i: swapOut, toy: t }))
    }))
    kinds.append(div)
  }
  if (picking) {
    const done = Object.assign(document.createElement('button'), { className: 'primary', id: 'pickDone', textContent: `選好了（${draft.length} / 5）`, disabled: draft.length !== 5 })
    done.onclick = () => send({ type: 'pick', toys: draft, done: true })
    box.replaceChildren(kinds, done)
  } else {
    const hand = document.createElement('div')
    hand.append(...S.toys.map((o, i) => button(o.t, swapOut === i, false, () => (swapOut = i))))
    const keep = Object.assign(document.createElement('button'), { id: 'keep', textContent: '不換了，繼續演' })
    keep.onclick = () => send({ type: 'swap', cancel: true })
    box.replaceChildren(keep, title('先選要拿走的玩具'), hand, title('再選要換上的玩具'), kinds)
  }
}

// ---- 桌面 ----
function svg(tag, attrs) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  return el
}

function shapeEl({ id, kind, x1, y1, x2, y2 }) {
  const w = Math.abs(x2 - x1)
  const h = Math.abs(y2 - y1)
  const el =
    kind === 'rect' ? svg('rect', { x: Math.min(x1, x2), y: Math.min(y1, y2), width: w, height: h, rx: 4 })
    : kind === 'circle' ? svg('ellipse', { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx: w / 2, ry: h / 2 })
    : svg('line', { x1, y1, x2, y2, ...(kind === 'arrow' && { 'marker-end': 'url(#head)' }) })
  el.addEventListener('pointerdown', () => mode === 'erase' && send({ type: 'erase', id }))
  return el
}

function drawToys() {
  const layer = $('#toys')
  while (layer.children.length > S.toys.length) layer.lastChild.remove()
  while (layer.children.length < S.toys.length) {
    const i = layer.children.length
    const g = svg('g', { class: 'toy', tabindex: 0 })
    g.append(svg('circle', { class: 'ring', r: 68 }), svg('g', { class: 'turn' }), svg('text', { class: 'name', y: 86 }))
    g.querySelector('.turn').append(svg('text', { class: 'icon' }))
    g.addEventListener('pointerdown', (e) => grab(e, i))
    g.addEventListener('focus', () => { active = i; drawToys() })
    g.addEventListener('wheel', (e) => { e.preventDefault(); active = i; change(i, { r: S.toys[i].r + Math.sign(e.deltaY) * 15 }) }, { passive: false })
    g.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]
      if (!step) return
      e.preventDefault()
      change(i, { x: S.toys[i].x + step[0], y: S.toys[i].y + step[1] })
    })
    layer.append(g)
  }
  S.toys.forEach((o, i) => {
    const g = layer.children[i]
    const mine = S.role === 'teller' && S.phase === 'act'
    g.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${o.held ? 1.2 : 1})`)
    g.setAttribute('class', mine && i === active ? 'toy on' : 'toy')
    g.setAttribute('aria-label', TOYS[o.t].name)
    g.querySelector('.turn').setAttribute('transform', `rotate(${o.r}) scale(${o.f ? -1 : 1} 1)`)
    g.querySelector('.icon').textContent = TOYS[o.t].icon
    g.querySelector('.name').textContent = TOYS[o.t].name
  })
}

function change(i, patch) {
  const o = S.toys[i]
  if (S.role !== 'teller' || S.phase !== 'act' || !o) return
  Object.assign(o, patch)
  o.x = Math.min(1000, Math.max(0, o.x))
  o.y = Math.min(600, Math.max(0, o.y))
  o.r %= 360
  drawToys()
  send({ type: 'move', i, x: o.x, y: o.y, r: o.r, f: o.f, held: o.held })
}

const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(stage.getScreenCTM().inverse())

function grab(e, i) {
  if (mode !== 'move' || S.phase !== 'act') return
  const p = point(e)
  active = i
  drag = { toy: true, i, dx: S.toys[i].x - p.x, dy: S.toys[i].y - p.y }
  stage.setPointerCapture(e.pointerId)
  change(i, { held: true })
}
stage.addEventListener('pointerdown', (e) => {
  if (['move', 'erase'].includes(mode) || S.phase !== 'act' || S.role !== 'teller') return
  const p = point(e)
  drag = { shape: { kind: mode, x1: p.x, y1: p.y, x2: p.x, y2: p.y } }
  stage.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove', (e) => {
  if (!drag) return
  const p = point(e)
  if (drag.toy) return change(drag.i, { x: p.x + drag.dx, y: p.y + drag.dy })
  Object.assign(drag.shape, { x2: p.x, y2: p.y })
  $('#preview').replaceChildren(shapeEl(drag.shape))
})
function drop() {
  const d = drag
  drag = null
  $('#preview').replaceChildren()
  if (d?.toy) change(d.i, { held: false })
  if (d?.shape && Math.hypot(d.shape.x2 - d.shape.x1, d.shape.y2 - d.shape.y1) > 10) send({ type: 'shape', ...d.shape })
}
stage.addEventListener('pointerup', drop)
stage.addEventListener('pointercancel', drop)

// ---- 按鈕 ----
$('#create').onclick = () => send({ type: 'create' })
$('#join').onsubmit = (e) => {
  e.preventDefault()
  send({ type: 'join', code: $('#code').value })
}
$$('#roles button').forEach((b) => (b.onclick = () => send({ type: 'role', role: b.dataset.role })))
$('#ready').onclick = () => send({ type: 'ready' })
$$('.leave').forEach((b) => (b.onclick = () => (S.phase === 'lobby' || confirm('離開後這一輪會結束，確定嗎？')) && send({ type: 'leave' })))
$('#guess').onclick = () => send({ type: 'guess', id: selected })
$$('#tools button').forEach((b) => (b.onclick = () => send({ type: 'tool', name: b.dataset.tool })))
$$('#draw [data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; game() }))
$$('#draw [data-turn]').forEach((b) => (b.onclick = () => {
  const o = S.toys[active]
  change(active, b.dataset.turn === 'flip' ? { f: !o.f } : { r: o.r + Number(b.dataset.turn) })
}))
$('#clear').onclick = () => send({ type: 'erase', id: 'all' })
$('#again').onclick = () => send({ type: 'again', swap: false })
$('#againSwap').onclick = () => send({ type: 'again', swap: true })

function clock() {
  if (!S?.left) return
  const s = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000))
  $('#clock').textContent = `${s} 秒`
  $('#clock').classList.toggle('low', s <= 10)
}
setInterval(clock, 200)

connect()
