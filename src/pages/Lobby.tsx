import type { LobbyState, Role } from '../../types.ts'
import { COLORS } from '../../constants/theme.ts'
import Button from '../components/Button.tsx'
import Corner from '../components/Corner.tsx'
import Label from '../components/Label.tsx'
import { DropIn, LetterBlock } from '../components/Sign.tsx'
import ToyModel from '../components/ToyModel.tsx'
import type { Send } from '../hooks/useGame.ts'
import { place } from '../utils/view.ts'

const PALETTE = [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.green]
const ROLES: { role: Role; name: string; desc: string; mark: string; toys: number[] }[] = [
  { role: 'teller', name: '說書人', desc: '用玩具演出答案，不能說話', mark: '🤫', toys: [2, 9, 0] },
  { role: 'listener', name: '聽故事的人', desc: '看表演，猜答案', mark: '🤔', toys: [7, 10, 13] },
]

export function lobbyHint({ other }: LobbyState) {
  if (!other) return '把房號告訴朋友，等他加入'
  if (!other.online) return '對方斷線了，等他回來，或讓別人用房號加入'
  return other.ready ? '對方準備好了' : '對方在房間裡，還沒按準備'
}

export default function Lobby({ state, send, leave }: { state: LobbyState; send: Send; leave: () => void }) {
  return (
    <>
      <Corner leave={leave} />
      {[...state.code].map((n, i) => (
        <DropIn key={i} position={place(-1.95 + i * 1.3, 2.5)} delay={i * 0.1}>
          <LetterBlock text={n} size={1.1} position={[0, 0, 0]} color={PALETTE[i]} />
        </DropIn>
      ))}
      {state.other && <Label flat text={!state.other.online ? '對方斷線了' : state.other.ready ? '對方準備好了' : '對方來了'} size={0.32} position={place(0, 2)} />}
      {ROLES.map(({ role, name, desc, mark, toys }, i) => {
        const mine = state.role === role
        const theirs = state.other?.role === role
        return (
          <Button
            key={role}
            id={role}
            text={name}
            note={mine ? '你' : theirs ? '對方' : mark}
            label={`${name}，${mine ? '你，再按一次取消' : theirs ? '對方選了' : desc}`}
            x={i ? 3 : -3}
            y={-0.65}
            w={5.2}
            h={3.1}
            size={0.46}
            noteSize={mine || theirs ? 0.3 : 0.5}
            disabled={theirs}
            pressed={mine}
            onPress={() => send({ type: 'role', role })}
          >
            {toys.map((t, n) => (
              <group key={t} position={[(n - 1) * 1.45, 0, 0]} scale={1.05}>
                <ToyModel t={t} />
              </group>
            ))}
          </Button>
        )
      })}
      <Button
        id="ready"
        text="準備"
        label={!state.role ? '準備，先選一個角色' : state.ready ? '等對方準備' : '準備'}
        x={0}
        y={-3.6}
        w={5}
        size={0.44}
        color={COLORS.red}
        textColor={COLORS.white}
        disabled={!state.role}
        pressed={state.ready}
        onPress={() => send({ type: 'ready' })}
      />
    </>
  )
}
