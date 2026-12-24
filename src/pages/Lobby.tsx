import type { LobbyState, Role } from '../../types.ts'
import type { Send } from '../hooks/useGame.ts'

const ROLES: { role: Role; name: string; desc: string }[] = [
  { role: 'teller', name: '🎭 說書人', desc: '用玩具和圖形演出答案' },
  { role: 'listener', name: '🔍 聽故事的人', desc: '看表演，從卡片裡猜答案' },
]

function hint(other: LobbyState['other']) {
  if (!other) return '把房號告訴朋友，等他加入'
  if (!other.online) return '對方斷線了，等他回來，或讓別人用房號加入'
  return other.ready ? '對方準備好了' : '對方在房間裡，還沒按準備'
}

interface Props {
  state: LobbyState
  send: Send
  leave: () => void
}

export default function Lobby({ state, send, leave }: Props) {
  return (
    <main id="lobby" className="center">
      <p>房號</p>
      <h1 id="lobbyCode">{state.code}</h1>
      <p>{hint(state.other)}</p>
      <div className="row" id="roles">
        {ROLES.map(({ role, name, desc }) => {
          const mine = state.role === role
          const theirs = state.other?.role === role
          return (
            <button key={role} data-role={role} disabled={theirs} aria-pressed={mine} onClick={() => send({ type: 'role', role })}>
              <b>{name}</b>
              <span>{desc}</span>
              <em>{mine ? '你（再按一次取消）' : theirs ? '對方選了' : ''}</em>
            </button>
          )
        })}
      </div>
      <button id="ready" className="primary" disabled={!state.role} onClick={() => send({ type: 'ready' })}>
        {!state.role ? '先選一個角色' : state.ready ? '已準備，按一下取消' : '準備好了'}
      </button>
      <button className="link" onClick={leave}>離開房間</button>
    </main>
  )
}
