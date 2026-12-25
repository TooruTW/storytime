import { useState } from 'react'
import { TOYS } from '../../constants/toys.ts'
import { COLORS } from '../../constants/theme.ts'
import type { PlayingState, Send } from '../hooks/useGame.ts'
import { useProxyButton } from '../hooks/useProxyButton.ts'
import { play } from '../utils/sound.ts'
import { screenOnTable, TABLE } from '../utils/table.ts'
import Button from './Button.tsx'
import Toy from './Toy.tsx'

const COLUMNS = 10
const spot = (t: number) => ({ x: -4.72 + (t % COLUMNS) * 1.05, z: -2.25 + Math.floor(t / COLUMNS) * 2.1 })

interface GridToyProps {
  t: number
  x: number
  z: number
  at?: { x: number; y: number } // 在畫面上的位置，沒給就當作放在桌上
  scale?: number
  chosen?: boolean
  disabled?: boolean
  onPress: () => void
}
export function GridToy({ t, x, z, at = screenOnTable(x, z, 0.4), scale = 0.74, chosen, disabled, onPress }: GridToyProps) {
  const [hover, setHover] = useState(false)
  function press() {
    if (disabled) return
    play('pick')
    onPress()
  }
  const focused = useProxyButton({ id: `toy-${t}`, label: TOYS[t], ...at, disabled, pressed: chosen, onPress: press })
  const active = !disabled && (hover || focused)
  return (
    <group onClick={(e) => { e.stopPropagation(); press() }} onPointerOver={(e) => { e.stopPropagation(); setHover(true) }} onPointerOut={() => setHover(false)}>
      <Toy t={t} x={x} z={z} scale={disabled ? 0.5 : scale} lift={active ? 0.45 : chosen ? 0.32 : 0} ring={chosen} tilt={active ? 38 : 0} look={active ? 45 : 0} delay={t * 0.015} />
      {/* 不會動的感應範圍：玩具拿起來後離開游標，也不會一直放下又拿起 */}
      <mesh position={[x, 0.68 * scale, z]} scale={scale / 0.74}>
        <boxGeometry args={[0.95, 1, 0.6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

// 每題開始：30 秒內選 5 個
export function PickToys({ state, send }: { state: PlayingState; send: Send }) {
  const [draft, setDraft] = useState(state.draft)
  const full = draft.length === 5

  function toggle(t: number) {
    const next = draft.includes(t) ? draft.filter((x) => x !== t) : [...draft, t]
    setDraft(next)
    send({ type: 'pick', toys: next }) // 先讓 server 知道，時間到才能只補缺的
  }

  return (
    <>
      <group position={TABLE}>
        {TOYS.map((_, t) => <GridToy key={t} t={t} {...spot(t)} chosen={draft.includes(t)} disabled={full && !draft.includes(t)} onPress={() => toggle(t)} />)}
      </group>
      <Button id="pickDone" text={full ? '開演！' : `${draft.length} / 5`} label={full ? '開演' : `選 5 個玩具，已選 ${draft.length} 個`} x={-2.4} y={-3.75} w={5} size={0.4} color={COLORS.red} textColor={COLORS.white} disabled={!full} onPress={() => send({ type: 'pick', toys: draft, done: true })} />
    </>
  )
}

// 對方用了「換玩具」：先點桌上的，再點要換上的
export function SwapToys({ state, send }: { state: PlayingState; send: Send }) {
  const [out, setOut] = useState<number | null>(null) // 要拿走的是桌上第幾個
  const onTable = state.toys.map((toy) => toy.t)

  function press(t: number) {
    const i = onTable.indexOf(t)
    if (i >= 0) setOut(i)
    else if (out !== null) send({ type: 'swap', i: out, toy: t })
  }

  return (
    <>
      <group position={TABLE}>
        {TOYS.map((_, t) => {
          const mine = onTable.includes(t)
          return <GridToy key={t} t={t} {...spot(t)} chosen={out === null ? mine : onTable[out] === t} disabled={out === null && !mine} onPress={() => press(t)} />
        })}
      </group>
      <Button id="keep" text="不換" x={-2.4} y={-3.75} w={5} size={0.4} onPress={() => send({ type: 'swap', cancel: true })} />
    </>
  )
}
