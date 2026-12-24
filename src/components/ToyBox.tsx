import { useState, type ComponentProps } from 'react'
import { TOYS } from '../../constants/toys.ts'
import type { PlayingState, Send } from '../hooks/useGame.ts'

type ButtonProps = ComponentProps<'button'>
interface BoxProps {
  state: PlayingState
  send: Send
}

// 玩具的編號就是它在 TOYS 裡的位置
const KINDS = [...Map.groupBy(TOYS.keys(), (t) => TOYS[t].kind)]

function ToyButton({ t, ...props }: { t: number } & ButtonProps) {
  return (
    <button className="toybtn" data-toy={t} {...props}>
      <i>{TOYS[t].icon}</i>
      {TOYS[t].name}
    </button>
  )
}

function AllToys({ buttonProps }: { buttonProps: (t: number) => ButtonProps }) {
  return (
    <div className="kinds">
      {KINDS.map(([kind, toys]) => (
        <div key={kind}>
          <h2>{kind}</h2>
          {toys.map((t) => <ToyButton key={t} t={t} {...buttonProps(t)} />)}
        </div>
      ))}
    </div>
  )
}

// 每題開始：30 秒內選 5 個
export function PickBox({ state, send }: BoxProps) {
  const [draft, setDraft] = useState(state.draft)
  const full = draft.length === 5

  function toggle(t: number) {
    const next = draft.includes(t) ? draft.filter((x) => x !== t) : [...draft, t]
    setDraft(next)
    send({ type: 'pick', toys: next }) // 先讓 server 知道，時間到才能只補缺的
  }

  return (
    <div id="box">
      <AllToys
        buttonProps={(t) => ({
          'aria-pressed': draft.includes(t),
          disabled: full && !draft.includes(t),
          onClick: () => toggle(t),
        })}
      />
      <button id="pickDone" className="primary" disabled={!full} onClick={() => send({ type: 'pick', toys: draft, done: true })}>
        選好了（{draft.length} / 5）
      </button>
    </div>
  )
}

// 對方用了「換玩具」
export function SwapBox({ state, send }: BoxProps) {
  const [out, setOut] = useState<number | null>(null) // 要拿走的是桌上第幾個
  const onTable = state.toys.map((toy) => toy.t)

  return (
    <div id="box">
      <button id="keep" onClick={() => send({ type: 'swap', cancel: true })}>不換了，繼續演</button>
      <h2>先選要拿走的玩具</h2>
      <div>
        {onTable.map((t, i) => <ToyButton key={t} t={t} aria-pressed={out === i} onClick={() => setOut(i)} />)}
      </div>
      <h2>再選要換上的玩具</h2>
      <AllToys
        buttonProps={(t) => ({
          disabled: out === null || onTable.includes(t),
          onClick: () => out !== null && send({ type: 'swap', i: out, toy: t }),
        })}
      />
    </div>
  )
}
