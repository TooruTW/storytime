import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import { COLORS } from '../../constants/theme.ts'
import type { Vec3 } from '../../constants/models.ts'
import { aboveScreen } from '../utils/view.ts'
import Block from './Block.tsx'
import Label from './Label.tsx'

const LEAN = -0.45 // 往後靠一點，看得到厚度，字也還是正的

interface DropProps {
  position: Vec3
  delay?: number
  children: React.ReactNode
}
// 出現時從上面掉下來，落地彈一下
export function DropIn({ position: [x, y, z], delay = 0, children }: DropProps) {
  const ref = useRef<Group>(null)
  const move = useRef({ height: 0, speed: 0, wait: delay, started: false })
  useFrame((three, dt) => {
    const m = move.current
    const step = Math.min(dt, 0.033)
    if ((m.wait -= step) > 0) return
    if (!m.started) {
      m.started = true
      m.height = aboveScreen(ref.current!, three)
      ref.current!.visible = true
    }
    m.speed -= 38 * step
    m.height += m.speed * step
    if (m.height < 0) {
      m.height = 0
      m.speed = m.speed < -2 ? -m.speed * 0.32 : 0
    }
    ref.current!.position.y = y + m.height
  })
  return <group ref={ref} position={[x, y, z]} visible={false}>{children}</group>
}

// 立著的木牌
export function Sign({ text, note, position, w, h = 0.95, size = 0.5, color = COLORS.wood }: { text: string; note?: string; position: Vec3; w: number; h?: number; size?: number; color?: string }) {
  return (
    <group position={position} rotation-x={LEAN}>
      <Block size={[w, h, 0.22]} position-y={h / 2} color={color} />
      <Label text={text} size={size} position={[0, h / 2 - (note ? 0.14 : 0), 0.13]} />
      {note && <Label text={note} size={0.23} position={[0, h - 0.2, 0.13]} />}
    </group>
  )
}

// 印著一個字的方塊積木
export function LetterBlock({ text, position, size = 1, color, turn = 0 }: { text: string; position: Vec3; size?: number; color: string; turn?: number }) {
  return (
    <group position={position} rotation={[LEAN, 0, turn]}>
      <Block size={[size, size, size]} position-y={size / 2} radius={0.12 * size} color={color} />
      <Block size={[size * 0.8, size * 0.8, 0.06]} position={[0, size / 2, size / 2]} color={COLORS.paper} />
      {text && <Label text={text} size={size * 0.6} position={[0, size / 2, size / 2 + 0.05]} />}
    </group>
  )
}
