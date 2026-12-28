// Case studies and videos for the brand site, keyed for the content settings (content.brands).
// Text is the approved copy from docs/design/handoff/Platform Mockups.dc.html. Video links are empty
// until staff add them in settings. Stat rows are label and value pairs; an empty label hides the row.

export const CASE_STUDIES = [
  { tab: 'Case study 1', slug: 'walmart' },
  { tab: 'Case study 2', slug: 'wale' },
  { tab: 'Case study 3', slug: 'kojo-blak' },
  { tab: 'Case study 4', slug: 'jake-logan-paul' },
] as const

export const MAX_STATS = 3

export const brandsDataContent: Record<string, string> = {
  'case.walmart.tab': 'Case study 1',
  'case.walmart.title': 'Case study 1',
  'case.walmart.objective': 'Coming soon.',
  'case.walmart.strategy': '',
  'case.walmart.result': '',
  'case.walmart.poster': '',
  'case.walmart.stat1.label': '',
  'case.walmart.stat1.value': '',
  'case.walmart.stat2.label': '',
  'case.walmart.stat2.value': '',

  'case.wale.tab': 'Case study 2',
  'case.wale.title': 'Case study 2',
  'case.wale.objective': 'Coming soon.',
  'case.wale.strategy': '',
  'case.wale.result': '',
  'case.wale.poster': '',
  'case.wale.stat1.label': '',
  'case.wale.stat1.value': '',
  'case.wale.stat2.label': '',
  'case.wale.stat2.value': '',
  'case.wale.stat3.label': '',
  'case.wale.stat3.value': '',

  'case.kojo-blak.tab': 'Case study 3',
  'case.kojo-blak.title': 'Case study 3',
  'case.kojo-blak.objective': 'Coming soon.',
  'case.kojo-blak.strategy': '',
  'case.kojo-blak.result': '',
  'case.kojo-blak.poster': '',
  'case.kojo-blak.stat1.label': '',
  'case.kojo-blak.stat1.value': '',

  'case.jake-logan-paul.tab': 'Case study 4',
  'case.jake-logan-paul.title': 'Case study 4',
  'case.jake-logan-paul.objective': 'Coming soon.',
  'case.jake-logan-paul.strategy': '',
  'case.jake-logan-paul.result': '',
  'case.jake-logan-paul.poster': '',
  'case.jake-logan-paul.stat1.label': '',
  'case.jake-logan-paul.stat1.value': '',
  'case.jake-logan-paul.stat2.label': '',
  'case.jake-logan-paul.stat2.value': '',

  // Direct video links (.mp4, .mov or .webm), hosted on Mux, Cloudflare Stream or Vimeo.
  'video.walmart': '',
  'video.wale': '',
  'video.kojo-blak': '',
  'video.jake-logan-paul': '',
  'video.kojo-testimonial': '',
  'video.frame-1': '',
  'video.frame-2': '',
  'video.frame-3': '',
  'video.frame-4': '',

  // Where the Book a call buttons go. Empty means the contact email from config.
  'link.book-call': '',
}
