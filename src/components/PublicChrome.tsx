import { useEffect, useRef, useState } from 'react'

export function PublicFooter() {
  return (
    <footer className="site-footer app-public-footer">
      <div className="app-footer-grid">
        <div>
          <a className="app-footer-brand" href="/">VoltGuard</a>
          <p>Non-contact AC voltage detector prototype for field teams.</p>
        </div>
        <div>
          <h2>Explore</h2>
          <a href="/product">Product</a>
          <a href="/applications">Applications</a>
          <a href="/how-it-works">How it works &amp; safety</a>
          <a href="/about">About</a>
        </div>
        <div>
          <h2>Support</h2>
          <a href="/enquire#pricing">Pricing &amp; quotes</a>
          <a href="/enquire#faq">FAQ</a>
          <a href="/enquire#contact">Contact</a>
          <a href="/login">Log in</a>
        </div>
        <div>
          <h2>Legal</h2>
          <a href="/legal/privacy">Privacy policy</a>
          <a href="/legal/terms">Terms &amp; conditions</a>
          <a href="/legal/warranty">Warranty</a>
          <a href="/legal/data">Data &amp; account terms</a>
        </div>
      </div>
      <p className="app-footer-safety">
        <strong>Safety:</strong> VoltGuard is a prototype and warning aid only. It is not a certified voltage tester,
        cannot confirm equipment is de-energised, and does not replace approved isolation and testing procedures.
      </p>
    </footer>
  )
}

export function PublicKitMenu() {
  const [open, setOpen] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        setOpen(false)
        buttonRef.current?.focus()
        return
      }
      const nav = navRef.current
      if (!open || !nav?.contains(document.activeElement)) return
      const items = Array.from(nav.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]'))
      const index = items.indexOf(document.activeElement as HTMLAnchorElement)
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        items[(index + direction + items.length) % items.length]?.focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        items[0]?.focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        items[items.length - 1]?.focus()
      }
    }
    const closeOnFocusLeave = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node) || !navRef.current?.contains(event.relatedTarget)) setOpen(false)
    }
    const nav = navRef.current
    document.addEventListener('click', closeOnOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    nav?.addEventListener('focusout', closeOnFocusLeave)
    return () => {
      document.removeEventListener('click', closeOnOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
      nav?.removeEventListener('focusout', closeOnFocusLeave)
    }
  }, [open])

  return (
    <div className="vgk" id="appKitNav" ref={navRef}>
      <div className={`vgk-menu${open ? ' open' : ''}`} id="appKitMenu" role="menu" aria-label="I work as">
        <p className="vgk-head" role="presentation">I work as…</p>
        <a role="menuitem" href="/product/#kit-standard">Household / home use<small>Standard Kit</small></a>
        <a role="menuitem" href="/product/#kit-standard">Rural / village<small>Standard Kit</small></a>
        <a role="menuitem" href="/product/#kit-premium">Forest guard / department<small>Premium Kit</small></a>
        <a role="menuitem" href="/product/#kit-premium">Lineman / utility crew<small>Premium Kit</small></a>
        <a role="menuitem" href="/product/#kit-premium">Industrial / railway<small>Premium Kit</small></a>
        <hr className="vgk-sep" />
        <a role="menuitem" href="/how-it-works/">How it works<small>Field to alert</small></a>
      </div>
      <button
        className="vgk-btn"
        id="appKitButton"
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls="appKitMenu"
        aria-label="Explore kits"
        onClick={(event) => {
          const nextOpen = !open
          setOpen(nextOpen)
          if (nextOpen && event.detail === 0) {
            navRef.current?.querySelector<HTMLAnchorElement>('[role="menuitem"]')?.focus()
          }
        }}
      >
        <span className="vgk-label" aria-hidden="true">Explore kits</span>
        <span className="vgk-icon" aria-hidden="true">
          <svg width="22" height="26" viewBox="0 0 22 26" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 1v6" /><circle cx="11" cy="1.2" r=".6" fill="currentColor" />
            <rect x="4.5" y="7" width="13" height="18" rx="2.6" />
            <path d="M8 11h2.2M8 14h2.2M8 17h2.2M8 20h2.2" strokeWidth="1.6" />
            <rect x="12" y="10.5" width="3.4" height="2.6" rx=".5" />
            <circle cx="13.7" cy="18.4" r="1.2" />
          </svg>
        </span>
      </button>
    </div>
  )
}
