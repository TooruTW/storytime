import { useEffect, useState } from 'react'
import { COLORS } from '../../constants/theme.ts'
import { isMuted, setMuted } from '../utils/sound.ts'
import Button from './Button.tsx'

// 右上角：音效開關和離開
export default function Corner({ leave, confirm }: { leave?: () => void; confirm?: boolean }) {
  const [quiet, setQuiet] = useState(isMuted)
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), 3000)
    return () => clearTimeout(timer)
  }, [asking])

  function toggle() {
    setMuted(!quiet)
    setQuiet(!quiet)
  }
  return (
    <>
      <Button id="mute" text={quiet ? '靜音' : '音效'} x={leave ? 6.05 : 7.2} y={3.75} w={0.95} h={0.45} size={0.22} onPress={toggle} />
      {leave && <Button id="leave" text={asking ? '確定？' : '離開'} x={7.2} y={3.75} w={0.95} h={0.45} size={0.22} color={asking ? COLORS.red : COLORS.white} textColor={asking ? COLORS.white : COLORS.ink} onPress={() => (confirm && !asking ? setAsking(true) : leave())} />}
    </>
  )
}
