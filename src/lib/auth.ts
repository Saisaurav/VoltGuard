// Sign-out for the Firebase-backed pages (portal and fleet dashboard).
// The legacy pages load window.VGFire; if a React page calls this first, the helper loads it.
type VGFireApi = { signOut: () => Promise<void> }

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`Could not load ${src}`))
    document.head.appendChild(s)
  })
}

export async function signOutCurrentUser() {
  const w = window as unknown as { VGFire?: VGFireApi }
  if (!w.VGFire) {
    await loadScript('/_legacy/site/assets/firebase-config.js')
    await loadScript('/_legacy/site/assets/vg-firebase.js')
  }
  await w.VGFire!.signOut()
}
