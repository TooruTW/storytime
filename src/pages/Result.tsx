import type { Answered } from '../../types.ts'
import type { PlayingState, Send } from '../hooks/useGame.ts'

function describe({ ok, wrong }: Answered) {
  if (!ok) return '沒猜中'
  return wrong ? `錯 ${wrong} 次後猜對` : '一次就猜對'
}

interface Props {
  state: PlayingState
  send: Send
  leave: () => void
}

export default function Result({ state, send, leave }: Props) {
  const right = state.history.filter((h) => h.ok).length
  return (
    <main id="result" className="center">
      <p>這一輪剩下</p>
      <h1>{state.score} 張</h1>
      <p>三題猜對 {right} 題，滿分是剩 7 張</p>
      <ol id="history">
        {state.history.map((h) => <li key={h.text}>{h.text}：{describe(h)}</li>)}
      </ol>
      <div className="row">
        <button id="againSwap" className="primary" onClick={() => send({ type: 'again', swap: true })}>交換角色再玩</button>
        <button onClick={() => send({ type: 'again', swap: false })}>角色不變再玩</button>
      </div>
      <button className="link" onClick={leave}>離開房間</button>
    </main>
  )
}
