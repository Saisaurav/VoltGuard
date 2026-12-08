import { useEffect, useRef } from 'react'
import homeMarkup from '@/legacy/site/index.html?raw'
import productMarkup from '@/legacy/site/product/index.html?raw'
import applicationsMarkup from '@/legacy/site/applications/index.html?raw'
import howItWorksMarkup from '@/legacy/site/how-it-works/index.html?raw'
import aboutMarkup from '@/legacy/site/about/index.html?raw'
import enquireMarkup from '@/legacy/site/enquire/index.html?raw'
import privacyMarkup from '@/legacy/site/legal/privacy/index.html?raw'
import termsMarkup from '@/legacy/site/legal/terms/index.html?raw'
import warrantyMarkup from '@/legacy/site/legal/warranty/index.html?raw'
import dataMarkup from '@/legacy/site/legal/data/index.html?raw'
import loginMarkup from '@/legacy/site/login/index.html?raw'
import accountMarkup from '@/legacy/site/account/index.html?raw'
import accountDevicesMarkup from '@/legacy/site/account/devices/index.html?raw'
import accountLogsMarkup from '@/legacy/site/account/logs/index.html?raw'
import accountSupportMarkup from '@/legacy/site/account/support/index.html?raw'
import accountSettingsMarkup from '@/legacy/site/account/settings/index.html?raw'
import dashboardMarkup from '@/legacy/dashboard/dashboard/index.html?raw'
import dashboardDevicesMarkup from '@/legacy/dashboard/dashboard/devices.html?raw'
import dashboardDeviceMarkup from '@/legacy/dashboard/dashboard/device-detail.html?raw'
import dashboardAlertsMarkup from '@/legacy/dashboard/dashboard/alerts.html?raw'
import dashboardMapMarkup from '@/legacy/dashboard/dashboard/map.html?raw'
import dashboardAnalyticsMarkup from '@/legacy/dashboard/dashboard/analytics.html?raw'
import dashboardTeamMarkup from '@/legacy/dashboard/dashboard/team.html?raw'
import dashboardAuditMarkup from '@/legacy/dashboard/dashboard/audit-log.html?raw'
import dashboardSettingsMarkup from '@/legacy/dashboard/dashboard/settings.html?raw'
import { applyPageSeo } from '@/lib/seo'
import { signOutCurrentUser } from '@/lib/auth'
import { enableSnapScroll } from '@/lib/snapScroll'

export type StaticPageName =
  | 'home' | 'product' | 'applications' | 'howItWorks' | 'about' | 'enquire'
  | 'privacy' | 'terms' | 'warranty' | 'data' | 'login'
  | 'account' | 'accountDevices' | 'accountLogs' | 'accountSupport' | 'accountSettings'
  | 'dashboard' | 'dashboardDevices' | 'dashboardDevice' | 'dashboardAlerts'
  | 'dashboardMap' | 'dashboardAnalytics' | 'dashboardTeam' | 'dashboardAudit'
  | 'dashboardSettings'

type PageSeo = {
  title: string
  description: string
  path: string
  robots?: string
  jsonLd?: object[]
}

type PageConfig = {
  markup: string
  sourcePath: string
  routePath: string
  family: 'site' | 'dashboard'
  seo: PageSeo
  preserveKitMenu?: boolean
}

// Public marketing/legal pages snap section by section (home has its own script; portal and dashboard are app screens).
const SNAP_PAGES = new Set<StaticPageName>(['product', 'applications', 'howItWorks', 'about', 'enquire', 'privacy', 'terms', 'warranty', 'data'])

// Page transitions: fade the current page out before leaving, fade the next one in once it is styled.
const LEAVE_MS = 280
const ENTER_MS = 450

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function navigateWithFade(route: string) {
  const targetUrl = new URL(route, window.location.origin)
  const root = document.documentElement
  const samePage = targetUrl.pathname.replace(/\/+$/, '') === window.location.pathname.replace(/\/+$/, '')
    && targetUrl.search === window.location.search
  // A hash-only change does not load a new page, so there is nothing to fade to.
  if (samePage || prefersReducedMotion()) {
    window.location.assign(targetUrl.href)
    return
  }
  if (root.hasAttribute('data-vg-leaving')) return
  root.removeAttribute('data-vg-enter')
  root.setAttribute('data-vg-leaving', '')
  window.setTimeout(() => window.location.assign(targetUrl.href), LEAVE_MS)
}

function playEnterFade() {
  const root = document.documentElement
  root.removeAttribute('data-vg-leaving')
  if (prefersReducedMotion()) return () => {}
  root.setAttribute('data-vg-enter', '')
  const timer = window.setTimeout(() => root.removeAttribute('data-vg-enter'), ENTER_MS + 50)
  return () => {
    window.clearTimeout(timer)
    root.removeAttribute('data-vg-enter')
  }
}

const origin = new URL(import.meta.env['VITE_SITE_URL'] || 'https://voltguard.in').origin
const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'VoltGuard',
  url: `${origin}/`,
  logo: `${origin}/assets/favicon.svg`,
}

const pages: Record<StaticPageName, PageConfig> = {
  home: {
    markup: homeMarkup, sourcePath: '/_legacy/site/index.html', routePath: '/',
    family: 'site', preserveKitMenu: true,
    seo: {
      title: 'VoltGuard | Non-contact AC high-voltage detector prototype',
      description: 'Prototype non-contact AC high-voltage detection for forest staff, linemen and field crews. A warning aid only, not a certified voltage tester.',
      path: '/',
      jsonLd: [organization, { '@context': 'https://schema.org', '@type': 'WebSite', name: 'VoltGuard', url: `${origin}/` }],
    },
  },
  product: {
    markup: productMarkup, sourcePath: '/_legacy/site/product/index.html', routePath: '/product',
    family: 'site',
    seo: { title: 'VoltGuard Product | Non-contact AC detector prototype', description: 'Explore the VoltGuard non-contact AC detector prototype, its kits, capabilities and limitations.', path: '/product/' },
  },
  applications: {
    markup: applicationsMarkup, sourcePath: '/_legacy/site/applications/index.html', routePath: '/applications',
    family: 'site',
    seo: { title: 'VoltGuard Applications | Field-team use cases', description: 'See how a non-contact AC warning aid could support forest patrols, utility teams, disaster response and construction crews.', path: '/applications/' },
  },
  howItWorks: {
    markup: howItWorksMarkup, sourcePath: '/_legacy/site/how-it-works/index.html', routePath: '/how-it-works',
    family: 'site',
    seo: { title: 'How VoltGuard Works | Prototype and safety', description: 'Understand how the VoltGuard prototype detects an AC electric field, what its alerts mean, and what it cannot confirm.', path: '/how-it-works/' },
  },
  about: {
    markup: aboutMarkup, sourcePath: '/_legacy/site/about/index.html', routePath: '/about',
    family: 'site',
    seo: { title: 'About VoltGuard | Team and prototype journey', description: 'Learn about the VoltGuard prototype, its development, testing and safety limitations.', path: '/about/' },
  },
  enquire: {
    markup: enquireMarkup, sourcePath: '/_legacy/site/enquire/index.html', routePath: '/enquire',
    family: 'site',
    seo: { title: 'Enquire, Pricing & Support | VoltGuard', description: 'Request information about a VoltGuard pilot, quotation or support. Pricing and availability are not yet confirmed.', path: '/enquire/' },
  },
  privacy: {
    markup: privacyMarkup, sourcePath: '/_legacy/site/legal/privacy/index.html', routePath: '/legal/privacy',
    family: 'site',
    seo: { title: 'Privacy policy (draft placeholder) | VoltGuard', description: 'Draft structure for the VoltGuard privacy policy, pending legal and project-team approval.', path: '/legal/privacy/', robots: 'noindex,nofollow' },
  },
  terms: {
    markup: termsMarkup, sourcePath: '/_legacy/site/legal/terms/index.html', routePath: '/legal/terms',
    family: 'site',
    seo: { title: 'Terms and conditions (draft placeholder) | VoltGuard', description: 'Draft structure for the VoltGuard terms and conditions, pending legal approval.', path: '/legal/terms/', robots: 'noindex,nofollow' },
  },
  warranty: {
    markup: warrantyMarkup, sourcePath: '/_legacy/site/legal/warranty/index.html', routePath: '/legal/warranty',
    family: 'site',
    seo: { title: 'Warranty information (placeholder) | VoltGuard', description: 'Placeholder for VoltGuard warranty terms, which are not yet confirmed.', path: '/legal/warranty/', robots: 'noindex,nofollow' },
  },
  data: {
    markup: dataMarkup, sourcePath: '/_legacy/site/legal/data/index.html', routePath: '/legal/data',
    family: 'site',
    seo: { title: 'Data and account terms (draft placeholder) | VoltGuard', description: 'Draft structure for VoltGuard data and account terms, pending approval.', path: '/legal/data/', robots: 'noindex,nofollow' },
  },
  login: {
    markup: loginMarkup, sourcePath: '/_legacy/site/login/index.html', routePath: '/login',
    family: 'site',
    seo: { title: 'Log in | VoltGuard', description: 'Log in to your VoltGuard account.', path: '/login/', robots: 'noindex,nofollow' },
  },
  account: {
    markup: accountMarkup, sourcePath: '/_legacy/site/account/index.html', routePath: '/account',
    family: 'site',
    seo: { title: 'My account | VoltGuard', description: 'VoltGuard customer account overview.', path: '/account/', robots: 'noindex,nofollow' },
  },
  accountDevices: {
    markup: accountDevicesMarkup, sourcePath: '/_legacy/site/account/devices/index.html', routePath: '/account/devices',
    family: 'site',
    seo: { title: 'My devices | VoltGuard', description: 'View devices registered to your VoltGuard account.', path: '/account/devices/', robots: 'noindex,nofollow' },
  },
  accountLogs: {
    markup: accountLogsMarkup, sourcePath: '/_legacy/site/account/logs/index.html', routePath: '/account/logs',
    family: 'site',
    seo: { title: 'My logs | VoltGuard', description: 'View uploaded VoltGuard device records.', path: '/account/logs/', robots: 'noindex,nofollow' },
  },
  accountSupport: {
    markup: accountSupportMarkup, sourcePath: '/_legacy/site/account/support/index.html', routePath: '/account/support',
    family: 'site',
    seo: { title: 'Support | VoltGuard', description: 'Contact VoltGuard customer support.', path: '/account/support/', robots: 'noindex,nofollow' },
  },
  accountSettings: {
    markup: accountSettingsMarkup, sourcePath: '/_legacy/site/account/settings/index.html', routePath: '/account/settings',
    family: 'site',
    seo: { title: 'Settings | VoltGuard', description: 'Manage your VoltGuard account settings.', path: '/account/settings/', robots: 'noindex,nofollow' },
  },
  dashboard: {
    markup: dashboardMarkup, sourcePath: '/_legacy/dashboard/dashboard/index.html', routePath: '/dashboard',
    family: 'dashboard',
    seo: { title: 'Fleet Overview | VoltGuard', description: 'VoltGuard fleet dashboard demo.', path: '/dashboard/', robots: 'noindex,nofollow' },
  },
  dashboardDevices: {
    markup: dashboardDevicesMarkup, sourcePath: '/_legacy/dashboard/dashboard/devices.html', routePath: '/dashboard/devices',
    family: 'dashboard',
    seo: { title: 'Devices | VoltGuard', description: 'VoltGuard fleet devices demo.', path: '/dashboard/devices', robots: 'noindex,nofollow' },
  },
  dashboardDevice: {
    markup: dashboardDeviceMarkup, sourcePath: '/_legacy/dashboard/dashboard/device-detail.html', routePath: '/dashboard/devices',
    family: 'dashboard',
    seo: { title: 'Device details | VoltGuard', description: 'VoltGuard fleet device detail demo.', path: '/dashboard/devices', robots: 'noindex,nofollow' },
  },
  dashboardAlerts: {
    markup: dashboardAlertsMarkup, sourcePath: '/_legacy/dashboard/dashboard/alerts.html', routePath: '/dashboard/alerts',
    family: 'dashboard',
    seo: { title: 'Alerts & Events | VoltGuard', description: 'VoltGuard fleet alerts demo.', path: '/dashboard/alerts', robots: 'noindex,nofollow' },
  },
  dashboardMap: {
    markup: dashboardMapMarkup, sourcePath: '/_legacy/dashboard/dashboard/map.html', routePath: '/dashboard/map',
    family: 'dashboard',
    seo: { title: 'Map | VoltGuard', description: 'VoltGuard manually tagged fleet sites demo.', path: '/dashboard/map', robots: 'noindex,nofollow' },
  },
  dashboardAnalytics: {
    markup: dashboardAnalyticsMarkup, sourcePath: '/_legacy/dashboard/dashboard/analytics.html', routePath: '/dashboard/analytics',
    family: 'dashboard',
    seo: { title: 'Analytics & Reports | VoltGuard', description: 'VoltGuard fleet analytics demo.', path: '/dashboard/analytics', robots: 'noindex,nofollow' },
  },
  dashboardTeam: {
    markup: dashboardTeamMarkup, sourcePath: '/_legacy/dashboard/dashboard/team.html', routePath: '/dashboard/team',
    family: 'dashboard',
    seo: { title: 'Team & Access | VoltGuard', description: 'VoltGuard fleet team demo.', path: '/dashboard/team', robots: 'noindex,nofollow' },
  },
  dashboardAudit: {
    markup: dashboardAuditMarkup, sourcePath: '/_legacy/dashboard/dashboard/audit-log.html', routePath: '/dashboard/audit-log',
    family: 'dashboard',
    seo: { title: 'Audit Log | VoltGuard', description: 'VoltGuard fleet audit log demo.', path: '/dashboard/audit-log', robots: 'noindex,nofollow' },
  },
  dashboardSettings: {
    markup: dashboardSettingsMarkup, sourcePath: '/_legacy/dashboard/dashboard/settings.html', routePath: '/dashboard/settings',
    family: 'dashboard',
    seo: { title: 'Settings | VoltGuard', description: 'VoltGuard fleet settings demo.', path: '/dashboard/settings', robots: 'noindex,nofollow' },
  },
}


export function getPageHead(page: StaticPageName) {
  const { seo } = pages[page]
  return {
    meta: [
      { title: seo.title },
      { name: 'description', content: seo.description },
      { property: 'og:title', content: seo.title },
      { property: 'og:description', content: seo.description },
      ...(seo.robots ? [{ name: 'robots', content: seo.robots }] : []),
    ],
  }
}

function isExternal(value: string) {
  return /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value.trim())
}

function routeForUrl(url: URL, family: PageConfig['family']) {
  let pathname = url.pathname

  if (family === 'site' && pathname.startsWith('/_legacy/site')) {
    pathname = pathname.slice('/_legacy/site'.length) || '/'
  } else if (family === 'dashboard' && pathname.startsWith('/_legacy/dashboard/dashboard')) {
    pathname = pathname.slice('/_legacy/dashboard/dashboard'.length) || '/'
  }

  if (family === 'dashboard') {
    const routes: Record<string, string> = {
      '/': '/dashboard',
      '/index.html': '/dashboard',
      '/devices.html': '/dashboard/devices',
      '/device-detail.html': '/dashboard/devices',
      '/alerts.html': '/dashboard/alerts',
      '/map.html': '/dashboard/map',
      '/analytics.html': '/dashboard/analytics',
      '/team.html': '/dashboard/team',
      '/audit-log.html': '/dashboard/audit-log',
      '/settings.html': '/dashboard/settings',
    }
    const route = routes[pathname.toLowerCase()]
    if (pathname.toLowerCase() === '/device-detail.html') {
      const id = url.searchParams.get('id')
      return id
        ? `/dashboard/devices/${encodeURIComponent(id)}?id=${encodeURIComponent(id)}`
        : '/dashboard/devices'
    }
    if (route) return `${route}${url.search}${url.hash}`
  } else {
    pathname = pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '') || '/'
  }

  return `${pathname}${url.search}${url.hash}`
}

function isAppRoutePath(pathname: string) {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return Object.values(pages).some((page) => page.routePath.replace(/\/+$/, '') === normalized)
    || /^\/dashboard\/devices\/[^/]+$/.test(normalized)
}

function resolveCssUrls(value: string, sourceUrl: URL) {
  return value.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (match, quote: string, rawUrl: string) => {
    const url = rawUrl.trim()
    if (isExternal(url)) return match
    return `url("${new URL(url, sourceUrl).href}")`
  })
}

function prepareDocument(config: PageConfig, _pageName: StaticPageName) {
  const parsed = new DOMParser().parseFromString(config.markup, 'text/html')
  const sourceUrl = new URL(config.sourcePath, window.location.origin)
  const currentPath = window.location.pathname

  if (config.family === 'site') {
    parsed.body.querySelectorAll('footer').forEach((footer) => footer.remove())
    if (!config.preserveKitMenu) parsed.body.querySelectorAll('.vgk').forEach((menu) => menu.remove())
  }


  const styleText = Array.from(parsed.querySelectorAll('style')).map((style) =>
    resolveCssUrls(style.textContent || '', sourceUrl),
  )
  parsed.querySelectorAll('style').forEach((style) => style.remove())

  const stylesheets = Array.from(parsed.head.querySelectorAll('link[rel~="stylesheet"]')).map((link) => {
    const href = link.getAttribute('href')
    return href ? new URL(href, sourceUrl).href : null
  }).filter((href): href is string => href !== null)

  const scriptNodes = Array.from(parsed.querySelectorAll('script'))
  parsed.querySelectorAll('script').forEach((script) => script.remove())
  parsed.querySelectorAll('meta[http-equiv="Content-Security-Policy"]').forEach((meta) => meta.remove())

  for (const element of Array.from(parsed.body.querySelectorAll<HTMLElement>('[src], [poster], [data-src], [data-video-src], [srcset], [style]'))) {
    for (const attribute of ['src', 'poster', 'data-src', 'data-video-src']) {
      const value = element.getAttribute(attribute)
      if (value && !isExternal(value)) element.setAttribute(attribute, new URL(value, sourceUrl).href)
    }
    const srcset = element.getAttribute('srcset')
    if (srcset) {
      element.setAttribute('srcset', srcset.split(',').map((item) => {
        const [rawUrl, ...descriptors] = item.trim().split(/\s+/)
        if (!rawUrl) return item
        const resolved = isExternal(rawUrl) ? rawUrl : new URL(rawUrl, sourceUrl).href
        return [resolved, ...descriptors].join(' ')
      }).join(', '))
    }
    const style = element.getAttribute('style')
    if (style) element.setAttribute('style', resolveCssUrls(style, sourceUrl))
  }

  for (const link of Array.from(parsed.body.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
    const href = link.getAttribute('href')
    if (!href) continue
    if (href.startsWith('#')) {
      link.setAttribute('href', `${currentPath}${href}`)
      continue
    }
    const destination = new URL(href, sourceUrl)
    if (destination.origin === window.location.origin) {
      link.setAttribute('href', routeForUrl(destination, config.family))
    }
  }

  for (const form of Array.from(parsed.body.querySelectorAll<HTMLFormElement>('form[action]'))) {
    const action = form.getAttribute('action')
    if (action && !isExternal(action)) {
      form.setAttribute('action', routeForUrl(new URL(action, sourceUrl), config.family))
    }
  }

  const scripts = scriptNodes.filter((script) => {
    const type = (script.getAttribute('type') || '').toLowerCase()
    return type !== 'application/ld+json' && type !== 'application/json' && type !== 'importmap'
  })

  return {
    bodyHtml: parsed.body.innerHTML,
    bodyClass: parsed.body.className,
    bodyPage: parsed.body.getAttribute('data-page'),
    htmlClass: parsed.documentElement.className,
    htmlLang: parsed.documentElement.lang,
    stylesheets,
    styleText,
    scripts,
    sourceUrl,
    currentPath,
  }
}

function safeNextRoute() {
  const next = new URLSearchParams(window.location.search).get('next')
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/account'
  const target = new URL(next, window.location.origin)
  return target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : '/account'
}

export function StaticHtmlPage({
  page,
  onReady,
}: {
  page: StaticPageName
  onReady?: (container: HTMLElement) => (() => void) | void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const config = pages[page]

  useEffect(() => {
    // Page scripts cannot be torn down, so mount once the effect has settled. React StrictMode runs
    // mount -> cleanup -> mount in dev; deferring a tick means the first (cancelled) pass never executes them.
    const mount = (): (() => void) | undefined => {
    const container = containerRef.current
    if (!container) return
    const parsed = prepareDocument(config, page)
    const oldBodyClass = document.body.className
    const oldBodyPage = document.body.getAttribute('data-page')
    const oldHtmlClass = document.documentElement.className
    const oldHtmlLang = document.documentElement.lang
    const oldNav = (window as Window & { __VG_NAV?: (url: string) => void }).__VG_NAV
    const headElements: HTMLElement[] = []
    const loadedScripts: HTMLScriptElement[] = []
    let unregisterReady = () => {}
    let failureNotice: HTMLDivElement | null = null

    const reportFailure = (message: string) => {
      console.error(message)
      if (!failureNotice && container.isConnected) {
        failureNotice = document.createElement('div')
        failureNotice.className = 'app-page-load-error'
        failureNotice.setAttribute('role', 'alert')
        container.prepend(failureNotice)
      }
      if (failureNotice) failureNotice.textContent = 'Some page enhancements could not load. The page content is still available.'
    }

    const navigateTo = (route: string) => navigateWithFade(route)

    container.innerHTML = parsed.bodyHtml
    if (page === 'dashboardDevice') {
      const pathId = decodeURIComponent(window.location.pathname.split('/').pop() || '')
      const query = new URLSearchParams(window.location.search)
      if (pathId && !query.has('id')) {
        query.set('id', pathId)
        window.history.replaceState(null, '', `${window.location.pathname}?${query}${window.location.hash}`)
      }
    }
    document.documentElement.className = parsed.htmlClass
    if (parsed.htmlLang) document.documentElement.lang = parsed.htmlLang
    document.body.className = parsed.bodyClass
    if (parsed.bodyPage) document.body.setAttribute('data-page', parsed.bodyPage)
    else document.body.removeAttribute('data-page')

    const base = document.createElement('base')
    base.href = parsed.sourceUrl.href
    document.head.prepend(base)
    headElements.push(base)

    // Keep the page hidden (over the dark base colour) until its stylesheets land, so unstyled content never flashes.
    let pendingSheets = parsed.stylesheets.length
    let revealed = false
    let stopEnterFade = () => {}
    const reveal = () => {
      if (revealed) return
      revealed = true
      container.removeAttribute('data-pending')
      stopEnterFade = playEnterFade()
    }
    const sheetDone = () => { if (--pendingSheets <= 0) reveal() }
    if (pendingSheets > 0) container.setAttribute('data-pending', '')
    const revealTimer = window.setTimeout(reveal, 2500)
    headElements.push({ remove: () => { window.clearTimeout(revealTimer); stopEnterFade() } } as unknown as HTMLElement)
    if (pendingSheets === 0) window.requestAnimationFrame(reveal)

    // Coming back with the browser's back/forward cache restores the faded-out page: show it again.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) document.documentElement.removeAttribute('data-vg-leaving')
    }
    window.addEventListener('pageshow', onPageShow)
    headElements.push({ remove: () => window.removeEventListener('pageshow', onPageShow) } as unknown as HTMLElement)
    for (const href of parsed.stylesheets) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      link.onload = sheetDone
      link.onerror = () => { reportFailure(`Unable to load stylesheet: ${href}`); sheetDone() }
      document.head.appendChild(link)
      headElements.push(link)
    }
    for (const cssText of parsed.styleText) {
      const style = document.createElement('style')
      style.textContent = cssText
      document.head.appendChild(style)
      headElements.push(style)
    }

    const restoreSeo = applyPageSeo(config.seo)
    const stopSnap = SNAP_PAGES.has(page) ? enableSnapScroll(container) : () => {}
    const stopReady = onReady?.(container)
    if (typeof stopReady === 'function') unregisterReady = stopReady

    const handleNavigation = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const logout = target.closest('#logoutBtn, a')
      if (logout instanceof HTMLAnchorElement && logout.textContent?.trim().toLowerCase() === 'log out') {
        event.preventDefault()
        event.stopImmediatePropagation()
        void signOutCurrentUser().then(() => window.location.assign('/login')).catch((error: unknown) => {
          reportFailure(error instanceof Error ? error.message : 'Unable to sign out.')
        })
        return
      }
      if (logout instanceof HTMLElement && logout.id === 'logoutBtn') {
        event.preventDefault()
        event.stopImmediatePropagation()
        void signOutCurrentUser().then(() => window.location.assign('/login')).catch((error: unknown) => {
          reportFailure(error instanceof Error ? error.message : 'Unable to sign out.')
        })
        return
      }

      const anchor = target.closest('a[href]')
      if (anchor instanceof HTMLAnchorElement && !anchor.target && !anchor.hasAttribute('download')) {
        const targetUrl = new URL(anchor.getAttribute('href') || '', parsed.sourceUrl)
        if (targetUrl.origin === window.location.origin) {
          const route = routeForUrl(targetUrl, config.family)
          const routeUrl = new URL(route, window.location.origin)
          const samePath = routeUrl.pathname.replace(/\/+$/, '') === window.location.pathname.replace(/\/+$/, '')
          const sameSearch = routeUrl.search === window.location.search
          if (isAppRoutePath(routeUrl.pathname)) {
            if (samePath && sameSearch) {
              event.preventDefault()
              if (routeUrl.hash && routeUrl.hash !== window.location.hash) {
                event.stopImmediatePropagation()
                navigateTo(route)
              }
              return
            }
            event.preventDefault()
            event.stopImmediatePropagation()
            navigateTo(route)
            return
          }
        }
      }

      const row = target.closest<HTMLElement>('[data-href]')
      if (row?.dataset['href'] && config.family === 'dashboard') {
        event.preventDefault()
        event.stopImmediatePropagation()
        const targetUrl = new URL(row.dataset['href'], parsed.sourceUrl)
        navigateTo(routeForUrl(targetUrl, config.family))
      }
    }
    container.addEventListener('click', handleNavigation, true)

    // The React footer sits outside the legacy markup, so give its internal links the same fade.
    const handleFooterNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('.app-public-footer a[href]')
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute('download')) return
      const targetUrl = new URL(anchor.href, window.location.origin)
      if (targetUrl.origin !== window.location.origin) return
      event.preventDefault()
      navigateWithFade(`${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`)
    }
    document.addEventListener('click', handleFooterNavigation)

    if (config.family === 'dashboard') {
      const windowWithNav = window as Window & { __VG_NAV?: (url: string) => void }
      windowWithNav.__VG_NAV = (url) => {
        navigateTo(routeForUrl(new URL(url, parsed.sourceUrl), 'dashboard'))
      }
    }

    const runScripts = async () => {
      for (const original of parsed.scripts) {
        const type = (original.getAttribute('type') || '').toLowerCase()
        const script = document.createElement('script')
        if (type) script.type = type
        for (const attribute of Array.from(original.attributes)) {
          if (attribute.name === 'src' || attribute.name === 'defer' || attribute.name === 'async' || attribute.name === 'type') continue
          script.setAttribute(attribute.name, attribute.value)
        }
        const src = original.getAttribute('src')
        if (src) {
          script.src = new URL(src, parsed.sourceUrl).href
          script.async = false
          loadedScripts.push(script)
          await new Promise<void>((resolve) => {
            script.onload = () => resolve()
            script.onerror = () => {
              reportFailure(`Unable to load page script: ${script.src}`)
              resolve()
            }
            document.body.appendChild(script)
          })
        } else {
          script.textContent = original.textContent || ''
          loadedScripts.push(script)
          try {
            document.body.appendChild(script)
          } catch (error) {
            reportFailure(error instanceof Error ? error.message : 'Unable to initialize page script.')
          }
        }
      }
    }

    void runScripts().catch((error: unknown) => {
      reportFailure(error instanceof Error ? error.message : 'Unable to initialize page scripts.')
    })

    return () => {
      unregisterReady()
      stopSnap()
      container.removeEventListener('click', handleNavigation, true)
      document.removeEventListener('click', handleFooterNavigation)
      loadedScripts.forEach((script) => script.remove())
      headElements.forEach((element) => element.remove())
      restoreSeo()
      document.body.className = oldBodyClass
      if (oldBodyPage === null) document.body.removeAttribute('data-page')
      else document.body.setAttribute('data-page', oldBodyPage)
      document.documentElement.className = oldHtmlClass
      document.documentElement.lang = oldHtmlLang
      const windowWithNav = window as Window & { __VG_NAV?: (url: string) => void }
      if (config.family === 'dashboard') {
        if (oldNav) windowWithNav.__VG_NAV = oldNav
        else delete windowWithNav.__VG_NAV
      }
      container.innerHTML = ''
      ;(window as Window & { __vgHomeCleanup?: (() => void) | null }).__vgHomeCleanup?.()
    }

    }
    let stop: (() => void) | undefined
    const timer = window.setTimeout(() => {
      stop = mount()
    }, 0)
    return () => {
      window.clearTimeout(timer)
      stop?.()
    }
  }, [config, onReady, page])

  return <div ref={containerRef} className="legacy-document" />
}

export function getLoginRedirect() {
  if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('voltguard-demo-session') === 'true') {
    const next = new URLSearchParams(window.location.search).get('next')
    if (next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) {
      const target = new URL(next, window.location.origin)
      if (target.origin === window.location.origin) return `${target.pathname}${target.search}${target.hash}`
    }
    return '/dashboard'
  }
  return safeNextRoute()
}
