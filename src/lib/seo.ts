export type SeoConfig = {
  title: string
  description: string
  path: string
  robots?: string
  jsonLd?: object[]
}

const siteOrigin = new URL(import.meta.env['VITE_SITE_URL'] || 'https://voltguard.in').origin

function setMeta(attribute: 'name' | 'property', key: string, value: string) {
  const selector = `meta[${attribute}="${key}"]`
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.content = value
}

export function applyPageSeo(config: SeoConfig) {
  const priorTitle = document.title
  const existingCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  const priorCanonical = existingCanonical?.href
  const descriptionMeta = document.head.querySelector<HTMLMetaElement>('meta[name="description"]')
  const priorDescription = descriptionMeta?.content
  const robotsMeta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
  const priorRobots = robotsMeta?.content
  const owned = Array.from(document.head.querySelectorAll('[data-app-seo]'))

  document.head.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]').forEach((meta) => meta.remove())
  document.head.querySelector('#app-jsonld')?.remove()
  document.title = config.title
  setMeta('name', 'description', config.description)
  setMeta('name', 'robots', config.robots || 'index,follow,max-image-preview:large')
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:site_name', 'VoltGuard')
  setMeta('property', 'og:title', config.title)
  setMeta('property', 'og:description', config.description)
  setMeta('property', 'og:url', `${siteOrigin}${config.path}`)
  setMeta('name', 'twitter:card', 'summary')

  let canonical = existingCanonical
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    canonical.dataset['appSeo'] = 'true'
    document.head.appendChild(canonical)
  }
  canonical.href = `${siteOrigin}${config.path}`

  if (config.jsonLd) {
    const script = document.createElement('script')
    script.id = 'app-jsonld'
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify(config.jsonLd)
    script.dataset['appSeo'] = 'true'
    document.head.appendChild(script)
  }

  return () => {
    document.head.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]').forEach((meta) => meta.remove())
    document.head.querySelector('#app-jsonld')?.remove()
    owned.forEach((element) => element.remove())
    document.title = priorTitle
    const currentDescription = document.head.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (priorDescription === undefined) currentDescription?.remove()
    else if (currentDescription) currentDescription.content = priorDescription
    else setMeta('name', 'description', priorDescription)
    const currentRobots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (priorRobots === undefined) currentRobots?.remove()
    else if (currentRobots) currentRobots.content = priorRobots
    else setMeta('name', 'robots', priorRobots)
    if (priorCanonical === undefined) canonical?.remove()
    else if (canonical) canonical.href = priorCanonical
  }
}
