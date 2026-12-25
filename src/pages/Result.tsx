import type { Answered } from '../../types.ts'
import { COLORS } from '../../constants/theme.ts'
import Button from '../components/Button.tsx'
import Confetti from '../components/Confetti.tsx'
import Corner from '../components/Corner.tsx'
import Label from '../components/Label.tsx'
import { DropIn, LetterBlock, Sign } from '../components/Sign.tsx'
import Toy from '../components/Toy.tsx'
import type { PlayingState, Send } from '../hooks/useGame.ts'
import { place } from '../utils/view.ts'

function describe({ ok, wrong }: Answered) {
  if (!ok) return '沒猜中'
  return wrong ? `錯 ${wrong} 次後猜對` : '一次就猜對'
}
// ✕ 是猜錯一次，○ 是猜對。一次都沒猜就時間到是 －
const marks = ({ ok, wrong }: Answered) => '✕'.repeat(wrong) + (ok ? '○' : '') || '－'
export const summary = ({ score, history }: PlayingState) =>
  `剩下 ${score} 張，三題猜對 ${history.filter((h) => h.ok).length} 題。${history.map((h) => `${h.text}：${describe(h)}`).join('。')}`

export default function Result({ state, send, leave }: { state: PlayingState; send: Send; leave: () => void }) {
  const right = state.history.filter((h) => h.ok).length
  return (
    <>
      <Corner leave={leave} />
      {right === 3 && <Confetti />}
      <DropIn position={place(-0.6, 1.75)}>
        <LetterBlock text={String(state.score)} size={2} position={[0, 0, 0]} color={COLORS.red} />
      </DropIn>
      <Label flat text="/ 7" size={0.7} position={place(1.35, 2.2)} />
      {state.history.map((h, i) => (
        <DropIn key={i} position={place(-5 + i * 5, -0.75)} delay={0.3 + i * 0.25}>
          <Sign text={h.text} note={marks(h)} position={[0, 0, 0]} w={4.7} h={1.35} size={Math.min(0.5, 4.2 / h.text.length)} color={h.ok ? COLORS.yellow : COLORS.grey} />
        </DropIn>
      ))}
      {state.toys.map(({ t }, i) => {
        const [x, , z] = place(-4 + i * 2, -2.1)
        return <Toy key={t} t={t} x={x} z={z} hop={right >= 2} lying={right === 0} delay={0.8 + i * 0.1} />
      })}
      <Button id="againSwap" text="換角色" label="交換角色再玩" x={-2.6} y={-3.65} w={4.6} size={0.42} color={COLORS.red} textColor={COLORS.white} onPress={() => send({ type: 'again', swap: true })} />
      <Button id="again" text="再玩一次" label="角色不變再玩" x={2.6} y={-3.65} w={4.6} size={0.42} onPress={() => send({ type: 'again', swap: false })} />
    </>
  )
}
