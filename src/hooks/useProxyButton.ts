import { useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'

interface Options {
  id?: string
  label: string
  x: number // 畫面座標，見 utils/view.ts
  y: number
  disabled?: boolean
  pressed?: boolean
  onPress: () => void
  onKey?: (key: string) => boolean // 有處理就回 true
}

// 3D 物件沒辦法用 Tab 選，報讀軟體也讀不到，
// 所以每個能按的東西都配一個看不見的 <button>，放在同樣的位置。回傳它有沒有被鍵盤選到。
export function useProxyButton(options: Options): boolean {
  const { size, camera } = useThree()
  const latest = useRef(options)
  const button = useRef<HTMLButtonElement>(null)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    const el = document.createElement('button')
    button.current = el
    el.className = 'hidden'
    el.onclick = () => latest.current.onPress()
    el.onfocus = () => setFocused(el.matches(':focus-visible'))
    el.onblur = () => setFocused(false)
    el.onkeydown = (e) => latest.current.onKey?.(e.key) && e.preventDefault()
    document.getElementById('keys')!.append(el)
    return () => el.remove()
  }, [])

  useEffect(() => {
    latest.current = options
    const el = button.current!
    el.id = options.id ?? ''
    el.textContent = options.label
    el.disabled = Boolean(options.disabled)
    el.ariaPressed = options.pressed === undefined ? null : String(options.pressed)
    el.style.left = `${size.width / 2 + options.x * camera.zoom}px`
    el.style.top = `${size.height / 2 - options.y * camera.zoom}px`
  })

  return focused
}
