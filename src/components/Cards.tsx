import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import { MathUtils, type Group } from 'three'
import type { Card } from '../../types.ts'
import { COLORS } from '../../constants/theme.ts'
import type { PlayingState, Send } from '../hooks/useGame.ts'
import { useProxyButton } from '../hooks/useProxyButton.ts'
import { play } from '../utils/sound.ts'
import { DEPTH, FACE_CAMERA, place } from '../utils/view.ts'
import Block from './Block.tsx'
import Button from './Button.tsx'
import Label from './Label.tsx'

const W = 1.98
const D = 0.9 / DEPTH
const spot = (i: number) => ({ x: 4.5 + (i % 2) * 2.12, y: 2.2 - Math.floor(i / 2) * 1.1 })

interface CardProps {
  card: Card
  answer: boolean // 說書人看得到，或已經公布
  covered: boolean
  teller: boolean
  revealed: boolean
  selected: boolean
  disabled: boolean
  onPress: () => void
}

function CardMesh({ card, answer, covered, teller, revealed, selected, disabled, onPress }: CardProps) {
  const ref = useRef<Group>(null)
  const wait = useRef(card.id * 0.06) // 一張一張發出來
  const [hover, setHover] = useState(false)
  const { x, y } = spot(card.id)
  const faceDown = covered && !teller

  function press() {
    if (disabled) return
    play('pick')
    onPress()
  }
  const label = faceDown ? '遮住了' : card.text
  const focused = useProxyButton({ id: `card-${card.id}`, label, x, y, disabled, pressed: selected, onPress: press })

  useFrame((_, frame) => {
    const dt = Math.min(frame, 0.033)
    if ((wait.current -= dt) > 0) return
    const show = answer && revealed
    const height = selected ? 0.32 : !disabled && (hover || focused) ? 0.18 : 0.08
    // 猜錯的卡翻個身飛出畫面；公布答案時，答案卡飛到桌子上方
    const [gx, gy, gz] = card.state === 'wrong' ? [x + 9, 3, 0] : show ? place(-2.4, 0.2, 4) : place(x, y, height).with(2, -y / DEPTH) as [number, number, number]
    const g = ref.current!
    const speed = card.state === 'wrong' ? 3.5 : 10
    g.position.set(MathUtils.damp(g.position.x, gx, speed, dt), MathUtils.damp(g.position.y, gy, speed, dt), MathUtils.damp(g.position.z, gz, speed, dt))
    g.rotation.x = MathUtils.damp(g.rotation.x, show ? FACE_CAMERA : 0, 8, dt)
    g.rotation.z = MathUtils.damp(g.rotation.z, card.state === 'wrong' ? -7 : faceDown ? Math.PI : 0, card.state === 'wrong' ? 3 : 9, dt)
    // 平躺時字有拉長，正對鏡頭後要縮回來
    const big = show ? 2.4 : 1
    g.scale.set(MathUtils.damp(g.scale.x, big, 8, dt), 1, MathUtils.damp(g.scale.z, show ? big * DEPTH : 1, 8, dt))
    g.visible = g.position.x < x + 8.5
  })

  const color = answer ? COLORS.yellow : covered ? COLORS.grey : selected ? '#ffe08a' : COLORS.paper
  return (
    <group
      ref={ref}
      position={[x, 0.1, 12]}
      onClick={(e) => { e.stopPropagation(); press() }}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true) }}
      onPointerOut={() => setHover(false)}
    >
      <Block size={[W, 0.1, D]} color={color} radius={0.05} />
      <Block size={[W + 0.07, 0.09, D + 0.07]} position-y={-0.04} color={selected ? COLORS.blue : COLORS.red} radius={0.04} />
      <Label flat text={card.text} wrap={6} size={0.28} position={[0, 0.06, 0]} />
      <group rotation-z={Math.PI}>
        <Label flat text="？" size={0.5} color={COLORS.white} position={[0, 0.1, 0]} />
      </group>
    </group>
  )
}

export default function Cards({ state, remain, send }: { state: PlayingState; remain: number; send: Send }) {
  const [picked, setPicked] = useState<number | null>(null)
  const { cards, hidden, answer } = state
  const teller = state.role === 'teller'
  const acting = state.phase === 'act'
  const canGuess = (card: Card) => card.state === 'in' && !hidden.includes(card.id)
  // 選到的卡被刪掉或遮住，就當作沒選
  const selected = picked !== null && canGuess(cards[picked]) ? picked : null

  return (
    <>
      <Label flat text={`剩 ${remain} 張`} size={0.42} position={place(4.35, 3.75)} />
      {/* 三條命：猜錯一次就熄掉一顆 */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={place(3.85 + i * 0.46, 3.12, i < 3 - state.wrong ? 0.18 : 0.02)} scale={i < 3 - state.wrong ? 1 : [1, 0.2, 1]} castShadow>
          <sphereGeometry args={[0.18, 24, 16]} />
          <meshStandardMaterial color={i < 3 - state.wrong ? COLORS.red : COLORS.grey} roughness={0.4} />
        </mesh>
      ))}
      {cards.map((card) => (
        <CardMesh
          key={card.id}
          card={card}
          answer={card.id === answer}
          covered={hidden.includes(card.id)}
          teller={teller}
          revealed={state.phase === 'reveal'}
          selected={selected === card.id}
          disabled={teller || !acting || !canGuess(card)}
          onPress={() => setPicked(card.id)}
        />
      ))}
      {!teller && (
        <Button id="guess" text={selected === null ? '先選一張卡' : '就是這張！'} x={5.55} y={-3.75} w={4} size={0.4} color={COLORS.red} textColor={COLORS.white} disabled={!acting || selected === null} onPress={() => selected !== null && send({ type: 'guess', id: selected })} />
      )}
    </>
  )
}
