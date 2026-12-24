import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, Object3D, type InstancedMesh } from 'three'
import { COLORS } from '../../constants/theme.ts'

const COUNT = 120
const PALETTE = [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.green].map((c) => new Color(c))
const dummy = new Object3D()

// 猜對時灑下來的彩色積木
export default function Confetti() {
  const mesh = useRef<InstancedMesh>(null)
  const bits = useMemo(() => Array.from({ length: COUNT }, () => ({ x: Math.random() * 16 - 8, y: 6 + Math.random() * 9, z: Math.random() * 9 - 4.5, fall: 4 + Math.random() * 3, spin: Math.random() * 6 })), [])
  useFrame((_, dt) => {
    bits.forEach((b, i) => {
      b.y = Math.max(0.06, b.y - b.fall * dt)
      if (b.y > 0.06) b.spin += dt * 5
      dummy.position.set(b.x, b.y, b.z)
      dummy.rotation.set(b.y > 0.06 ? b.spin : 0, b.spin, 0)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
      mesh.current!.setColorAt(i, PALETTE[i % PALETTE.length])
    })
    mesh.current!.instanceMatrix.needsUpdate = true
    if (mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} castShadow frustumCulled={false} raycast={() => null}>
      <boxGeometry args={[0.2, 0.08, 0.13]} />
      <meshStandardMaterial />
    </instancedMesh>
  )
}
