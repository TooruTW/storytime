import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { MathUtils, type Group } from 'three'
import { COLORS } from '../../constants/theme.ts'
import type { Vec3 } from '../../constants/models.ts'
import { play } from '../utils/sound.ts'
import Label from './Label.tsx'

// 桌上的鬧鐘，剩 10 秒開始變紅發抖
export default function Clock({ endsAt, position }: { endsAt: number; position: Vec3 }) {
  const ref = useRef<Group>(null)
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 200)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000))
  const low = seconds <= 10
  useEffect(() => {
    if (seconds > 0 && seconds <= 5) play('tick')
  }, [seconds])
  useFrame(({ clock }, dt) => {
    const shake = low && seconds > 0 ? Math.sin(clock.elapsedTime * 40) * 0.06 : 0
    ref.current!.rotation.z = MathUtils.damp(ref.current!.rotation.z, shake, 30, dt)
  })

  const color = low ? COLORS.red : COLORS.blue
  return (
    <group position={position} rotation-x={-0.45}>
      <group ref={ref}>
        <mesh position-y={0.62} rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.3, 48]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0, 0.62, 0.16]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.5, 0.5, 0.04, 48]} />
          <meshStandardMaterial color={COLORS.paper} />
        </mesh>
        {[-0.34, 0.34].map((x) => (
          <mesh key={x} position={[x, 1.2, 0]} castShadow>
            <sphereGeometry args={[0.17, 24, 16]} />
            <meshStandardMaterial color={COLORS.yellow} />
          </mesh>
        ))}
        <Label text={String(seconds)} size={seconds > 99 ? 0.42 : 0.52} color={low ? COLORS.red : COLORS.ink} position={[0, 0.62, 0.2]} />
      </group>
    </group>
  )
}
