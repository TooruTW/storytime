import type { ThreeEvent } from '@react-three/fiber'
import { useMemo } from 'react'
import { CatmullRomCurve3, Vector3 } from 'three'
import { COLORS } from '../../constants/theme.ts'
import type { NewShape } from '../../types.ts'
import { toLocal } from '../utils/table.ts'

const THICK = 0.09

function Stick({ x1, z1, x2, z2 }: { x1: number; z1: number; x2: number; z2: number }) {
  return (
    <mesh position={[(x1 + x2) / 2, 0.05, (z1 + z2) / 2]} rotation-y={-Math.atan2(z2 - z1, x2 - x1)} castShadow>
      <boxGeometry args={[Math.hypot(x2 - x1, z2 - z1) + THICK, THICK, THICK]} />
      <meshStandardMaterial color={COLORS.blue} />
    </mesh>
  )
}

function Ellipse({ x, z, rx, rz }: { x: number; z: number; rx: number; rz: number }) {
  const path = useMemo(() => {
    const points = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2
      return new Vector3(x + Math.cos(a) * rx, 0.05, z + Math.sin(a) * rz)
    })
    return new CatmullRomCurve3(points, true)
  }, [x, z, rx, rz])
  return (
    <mesh castShadow>
      <tubeGeometry args={[path, 72, THICK / 2, 8, true]} />
      <meshStandardMaterial color={COLORS.blue} />
    </mesh>
  )
}

// 畫在桌上的線、箭頭、方塊、圓形，做成立體的木條
export default function ShapeMesh({ shape, onErase }: { shape: NewShape; onErase?: () => void }) {
  const a = toLocal(shape.x1, shape.y1)
  const b = toLocal(shape.x2, shape.y2)
  const corner = { x1: a.x, z1: a.z, x2: b.x, z2: b.z }
  const x = (a.x + b.x) / 2
  const z = (a.z + b.z) / 2
  const w = Math.abs(b.x - a.x)
  const d = Math.abs(b.z - a.z)
  const straight = shape.kind === 'line' || shape.kind === 'arrow'
  const angle = -Math.atan2(b.z - a.z, b.x - a.x)

  return (
    <group onPointerDown={(e: ThreeEvent<PointerEvent>) => { if (onErase) { e.stopPropagation(); onErase() } }}>
      {straight && <Stick {...corner} />}
      {shape.kind === 'arrow' && (
        <group position={[b.x, 0.06, b.z]} rotation-y={angle}>
          <mesh rotation-z={-Math.PI / 2} scale={[1, 1, 0.9]} castShadow>
            <coneGeometry args={[0.2, 0.42, 24]} />
            <meshStandardMaterial color={COLORS.blue} />
          </mesh>
        </group>
      )}
      {shape.kind === 'rect' && (
        <>
          <Stick {...corner} z2={a.z} />
          <Stick {...corner} z1={b.z} />
          <Stick {...corner} x2={a.x} />
          <Stick {...corner} x1={b.x} />
        </>
      )}
      {shape.kind === 'circle' && <Ellipse x={x} z={z} rx={w / 2} rz={d / 2} />}
      {/* 看不見的點擊範圍，細線才擦得到 */}
      {onErase && (
        <mesh position={[x, 0.1, z]} rotation-y={straight ? angle : 0}>
          <boxGeometry args={straight ? [Math.hypot(w, d) + 0.3, 0.1, 0.4] : [w + 0.2, 0.1, d + 0.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}
