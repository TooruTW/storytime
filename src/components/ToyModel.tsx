import { CapsuleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, MeshStandardMaterial, OctahedronGeometry, Shape, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { MODELS, type Geo } from '../../constants/models.ts'
import { TOYS } from '../../constants/toys.ts'

function crescent() {
  const shape = new Shape()
  shape.absarc(0, 0, 0.5, 0.9, -0.9 + Math.PI * 2, false)
  shape.absarc(0.28, 0, 0.392, -1.49, 1.49, true)
  return new ExtrudeGeometry(shape, { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 32 }).translate(0, 0, -0.05)
}

// 所有玩具共用這幾個形狀，寬高都是 1，再用 scale 調整
export const GEOMETRY: Record<Geo, BufferGeometry> = {
  ball: new SphereGeometry(0.5, 32, 24),
  box: new RoundedBoxGeometry(1, 1, 1, 4, 0.1),
  cyl: new CylinderGeometry(0.5, 0.5, 1, 32),
  bell: new CylinderGeometry(0.27, 0.5, 1, 32),
  cone: new ConeGeometry(0.5, 1, 32),
  ring: new TorusGeometry(0.4, 0.1, 16, 40),
  dome: new SphereGeometry(0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
  gem: new OctahedronGeometry(0.5),
  moon: crescent(),
}
const materials = new Map<string, MeshStandardMaterial>()
function material(color: string) {
  let m = materials.get(color)
  if (!m) materials.set(color, (m = new MeshStandardMaterial({ color, roughness: 0.5, side: DoubleSide })))
  return m
}

const HITBOX = new CapsuleGeometry(0.5, 0.5).translate(0, 0.7, 0)

// t 是 TOYS 的編號
export default function ToyModel({ t }: { t: number }) {
  return (
    <group>
      {MODELS[TOYS[t]].map(([geo, color, position, scale, rotation], i) => (
        <mesh key={i} geometry={GEOMETRY[geo]} material={material(color)} position={position} scale={scale} rotation={rotation} castShadow receiveShadow raycast={() => null} />
      ))}
      {/* 看不見的外殼，細小的玩具（鑰匙、氣球）才好抓 */}
      <mesh geometry={HITBOX}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
