import { useLayoutEffect } from 'react'

// 載入動畫本身寫在 index.html，才能在 React 載好之前就出現。
// 這個元件只管開關：畫面上有它就顯示，沒有就淡出
export default function Loading() {
  useLayoutEffect(() => {
    const el = document.getElementById('loading')!
    el.classList.remove('done')
    return () => el.classList.add('done')
  }, [])
  return null
}
