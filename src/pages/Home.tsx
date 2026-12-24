import { useState, type FormEvent } from 'react'
import type { Send } from '../hooks/useGame.ts'

export default function Home({ send }: { send: Send }) {
  const [code, setCode] = useState('')

  function join(e: FormEvent) {
    e.preventDefault()
    send({ type: 'join', code })
  }

  return (
    <main id="home" className="center">
      <h1>玩具劇場</h1>
      <p>一個人用玩具演，不能說話。另一個人猜他在演什麼。</p>
      <button id="create" className="primary" onClick={() => send({ type: 'create' })}>開新房間</button>
      <form id="join" onSubmit={join}>
        <label htmlFor="code">朋友給你的房號</label>
        <div className="row">
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            autoComplete="off"
            required
            placeholder="4 個數字"
          />
          <button>加入</button>
        </div>
      </form>
    </main>
  )
}
