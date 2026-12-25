import { useLayoutEffect } from 'react'

// 載入動畫寫在 index.html，才能在 React 載好之前就出現，而且一開始就是顯示的。
// 這個元件跟著畫面一起出現時把動畫關掉；畫面還在載入（Suspense）就不會執行到這裡
export default function HideLoading() {
  useLayoutEffect(() => {
    const el = document.getElementById('loading')!
    el.classList.add('done')
    return () => el.classList.remove('done')
  }, [])
  return null
}
