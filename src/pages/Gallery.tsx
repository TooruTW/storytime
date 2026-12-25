import { TOYS } from '../../constants/toys.ts'
import Button from '../components/Button.tsx'
import { GridToy } from '../components/ToyGrid.tsx'
import { place } from '../utils/view.ts'

// 玩具箱：排出所有玩具，點一個就放大看（Viewer）
export default function Gallery({ onView, onClose }: { onView: (t: number) => void; onClose: () => void }) {
  return (
    <>
      <Button id="closeGallery" text="✕" label="回首頁" x={7.2} y={3.75} w={0.95} h={0.6} size={0.36} onPress={onClose} />
      {TOYS.map((name, t) => {
        const x = -6.75 + (t % 10) * 1.5
        const y = 1.55 - Math.floor(t / 10) * 2.45
        const [, , z] = place(x, y)
        return <GridToy key={name} t={t} x={x} z={z} at={{ x, y: y + 0.4 }} scale={1.1} onPress={() => onView(t)} />
      })}
    </>
  )
}
