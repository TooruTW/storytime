import { useState } from 'react'
import type { Card } from '../../types.ts'
import type { PlayingState, Send } from '../hooks/useGame.ts'

interface Props {
  state: PlayingState
  remain: number
  send: Send
}

export default function Cards({ state, remain, send }: Props) {
  const [picked, setPicked] = useState<number | null>(null)
  const { cards, hidden, answer } = state
  const teller = state.role === 'teller'
  const acting = state.phase === 'act'
  const canGuess = (card: Card) => card.state === 'in' && !hidden.includes(card.id)
  // 選到的卡被刪掉或遮住，就當作沒選
  const selected = picked !== null && canGuess(cards[picked]) ? picked : null

  function look(card: Card) {
    if (card.id === answer) return 'answer'
    if (card.state === 'wrong') return 'wrong'
    return hidden.includes(card.id) ? 'covered' : ''
  }

  return (
    <aside>
      <h2 id="cardsTitle">{`剩 ${remain} 張卡`}</h2>
      <div id="cards" className={teller ? 'teller' : ''}>
        {cards.map((card) => (
          <button
            key={card.id}
            className={look(card)}
            disabled={teller || !acting || !canGuess(card)}
            aria-pressed={selected === card.id}
            onClick={() => setPicked(card.id)}
          >
            {hidden.includes(card.id) && !teller ? '遮住了' : card.text}
          </button>
        ))}
      </div>
      {!teller && (
        <button id="guess" className="primary" disabled={!acting || selected === null} onClick={() => selected !== null && send({ type: 'guess', id: selected })}>
          就是這張
        </button>
      )}
    </aside>
  )
}
