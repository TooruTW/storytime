import { Canvas, useThree } from '@react-three/fiber'
import { useLayoutEffect, type ReactNode } from 'react'
import { CAMERA, VIEW } from '../utils/view.ts'

// 視窗不管多大，都剛好放得下 16 × 9 的畫面
function FitCamera() {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    camera.zoom = Math.min(size.width / VIEW.width, size.height / VIEW.height)
    camera.updateProjectionMatrix()
  }, [camera, size])
  return null
}

// overlay：疊在別的畫面上，背景透明、沒有地板
export default function World({ children, overlay }: { children: ReactNode; overlay?: boolean }) {
  return (
    // 點 3D 畫面時不要搶走房號輸入框的焦點
    <Canvas onMouseDown={(e) => e.preventDefault()} orthographic flat shadows="percentage" dpr={[1, 2]} camera={{ position: CAMERA, near: 1, far: 80 }} fallback="這個瀏覽器不支援 3D 畫面（WebGL）">
      {!overlay && <color attach="background" args={['#ffffff']} />}
      <ambientLight intensity={1.75} />
      <directionalLight
        position={[-6, 16, 5]}
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.015}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      {/* 地板跟背景一樣白，只看得到影子 */}
      {!overlay && (
        <mesh rotation-x={-Math.PI / 2} receiveShadow raycast={() => null}>
          <planeGeometry args={[80, 80]} />
          <shadowMaterial opacity={0.16} />
        </mesh>
      )}
      <FitCamera />
      {children}
    </Canvas>
  )
}
