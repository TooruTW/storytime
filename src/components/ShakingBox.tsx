import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import type { Vec3 } from '../../constants/models.ts'
import { COLORS } from '../../constants/theme.ts'
import Block from './Block.tsx'

export function ToyBox() {
  return (
    <>
      <Block size={[3.4, 1.7, 2.2]} position-y={0.85} color={COLORS.wood} />
      <Block size={[3.7, 0.4, 2.5]} position-y={1.85} color={COLORS.red} />
      <Block size={[0.6, 0.6, 0.16]} position={[0, 1.55, 1.22]} color={COLORS.yellow} />
    </>
  )
}

// 動來動去的玩具箱。gone 變成 true 就往上飛出畫面
export default function ShakingBox({ position, gone }: { position: Vec3; gone?: boolean }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    const box = ref.current!
    if (gone) {
      box.position.y += 45 * Math.min(dt, 0.033)
      box.visible = box.position.y < 25
      return
    }
    const t = clock.elapsedTime
    const burst = Math.max(0, Math.sin(t * 2.2))
    box.rotation.z = Math.sin(t * 26) * 0.05 * burst
    box.position.y = Math.abs(Math.sin(t * 13)) * 0.16 * burst
  })
  return (
    <group position={position}>
      <group ref={ref}>
        <ToyBox />
      </group>
    </group>
  )
}
