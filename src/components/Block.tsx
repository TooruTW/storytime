import type { ThreeElements } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Vec3 } from '../../constants/models.ts'

type Props = Omit<ThreeElements['mesh'], 'args'> & { size: Vec3; color: string; radius?: number }

// 圓角積木，按鈕、卡片、桌面都用它
export default function Block({ size: [w, h, d], color, radius = 0.1, children, ...props }: Props) {
  const geometry = useMemo(() => new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, h / 2.01, d / 2.01)), [w, h, d, radius])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} castShadow receiveShadow {...props}>
      <meshStandardMaterial color={color} roughness={0.55} />
      {children}
    </mesh>
  )
}
