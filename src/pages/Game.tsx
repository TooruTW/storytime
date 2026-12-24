import { useEffect, useState } from 'react'
import Stage, { type Mode } from '../components/Stage.tsx'
import Cards from '../components/Cards.tsx'
import { PickBox, SwapBox } from '../components/ToyBox.tsx'
import type { ToolName } from '../../types.ts'
import type { MoveToy, PlayingState, Send } from '../hooks/useGame.ts'

const LEVELS = ['具體情境', '轉個彎', '抽象概念']
const MODES: [Mode, string][] = [
  ['move', '✋ 拿玩具'],
  ['line', '╱ 直線'],
  ['arrow', '➚ 箭頭'],
  ['rect', '▭ 方塊'],
  ['circle', '◯ 圓形'],
  ['erase', '擦掉圖形'],
]
const TOOLS: [ToolName, string, string][] = [
  ['hide', '🙈 遮牌', '遮住 2 張錯的'],
  ['time', '⏰ 加時', '多 30 秒'],
  ['swap', '🎁 換玩具', '說書人可換 1 個'],
]

function headline({ phase, role, cards, answer, history, swapping }: PlayingState) {
  const text = answer === null ? '' : cards[answer].text // 猜的人在公布前沒有 answer
  if (phase === 'reveal') return `${history.at(-1)?.ok ? '猜對了！' : '這題沒猜中。'}答案是「${text}」`
  if (role === 'teller') return `${phase === 'pick' ? '選 5 個玩具來演' : '不說話，演出'}「${text}」`
  if (phase === 'pick') return '說書人正在挑玩具，先看看有哪些卡片'
  return swapping ? '等說書人換玩具，可以繼續猜' : '他在演哪一張？'
}

function Clock({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 200)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return <span id="clock" role="timer" className={seconds <= 10 ? 'low' : ''}>{seconds} 秒</span>
}

interface Props {
  state: PlayingState
  send: Send
  moveToy: MoveToy
  leave: () => void
}

export default function Game({ state, send, moveToy, leave }: Props) {
  const [mode, setMode] = useState<Mode>('move')
  const [active, setActive] = useState(0) // 最後碰過的玩具，左轉、右轉、翻面都作用在它身上
  const teller = state.role === 'teller'
  const acting = state.phase === 'act'
  const remain = state.cards.filter((c) => c.state === 'in').length
  const toy = state.toys[active]

  return (
    <main id="game">
      <header>
        <span>房號 <b>{state.code}</b></span>
        <span id="question">{`第 ${state.q} / 3 題（${LEVELS[state.q - 1]}）`}</span>
        <span>猜錯 {state.wrong} / 3</span>
        <Clock endsAt={state.endsAt} />
        <button className="link" onClick={leave}>離開</button>
      </header>
      <p id="brief">{headline(state)}</p>

      <section id="table">
        <Stage state={state} mode={mode} active={active} setActive={setActive} moveToy={moveToy} send={send} />
        {teller && state.phase === 'pick' && <PickBox state={state} send={send} />}
        {teller && acting && state.swapping && <SwapBox state={state} send={send} />}
      </section>

      <Cards state={state} remain={remain} send={send} />

      <footer>
        {teller ? (
          <div className="row">
            {MODES.map(([name, label]) => (
              <button key={name} data-mode={name} disabled={!acting} aria-pressed={mode === name} onClick={() => setMode(name)}>{label}</button>
            ))}
            <button disabled={!acting} onClick={() => send({ type: 'erase', id: 'all' })}>全部擦掉</button>
            <span className="gap" />
            <button data-turn="-30" disabled={!acting} onClick={() => moveToy(active, { r: toy.r - 30 })}>↺ 左轉</button>
            <button data-turn="30" disabled={!acting} onClick={() => moveToy(active, { r: toy.r + 30 })}>↻ 右轉</button>
            <button data-turn="flip" disabled={!acting} onClick={() => moveToy(active, { f: !toy.f })}>⇄ 翻面</button>
          </div>
        ) : (
          <div id="tools" className="row">
            {TOOLS.map(([name, label, desc]) => (
              <button
                key={name}
                data-tool={name}
                disabled={!acting || !state.tools[name] || (name === 'hide' && remain < 5)}
                onClick={() => send({ type: 'tool', name })}
              >
                {label}<small>{desc}</small>
              </button>
            ))}
          </div>
        )}
      </footer>
    </main>
  )
}
