import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import robots from '../src/app/robots'
import sitemap from '../src/app/sitemap'
import { BRAND_PAGES, brandJsonLd, brandMetadata } from '../src/lib/brand-seo'
import { ARTICLES, articleAt, articlePath, type Block } from '../src/guides'
import { anchor } from '../src/guides/anchor'
import { BIO_LIMIT, checkBio } from '../src/guides/bio-check'
import { briefMoney, checkBrief, EXAMPLE } from '../src/guides/brief-check'
import { checkReel } from '../src/guides/check-reel'
import { clientMath } from '../src/guides/client-math'
import { coachMath } from '../src/guides/coach-math'
import { followerMath, roundPlan } from '../src/guides/follower-math'
import { checkHook, HOOK_EXAMPLE, hookLines, WORDS_IN_THREE_SECONDS } from '../src/guides/hook-check'
import { chanceGap, compareInsights, INSIGHT_EXAMPLE, splitGap, stayed } from '../src/guides/insight-check'
import { findMoments, MOMENT_EXAMPLE } from '../src/guides/moment-check'
import { chanceIn, pace, PACE_EXAMPLE, postsFor, shareRange } from '../src/guides/pace-math'
import { PILLAR_EXAMPLE, planPillars } from '../src/guides/pillar-check'
import { minutesText, quietPlan } from '../src/guides/quiet-plan'
import { REEL_VIEWS } from '../src/guides/reels'
import { checkStuck, luck, readViews, STUCK_EXAMPLE } from '../src/guides/stuck-check'
import { routeForHost } from '../src/server/hosts'

describe('what search engines read about the brand site', () => {
  beforeEach(() => vi.stubEnv('BRAND_HOST', 'maisondelites.com'))
  afterEach(() => vi.unstubAllEnvs())

  it('lists every page once, on the main domain, and that domain serves each one', () => {
    expect(sitemap().map((p) => p.url)).toEqual([
      'https://maisondelites.com/',
      'https://maisondelites.com/for-clients',
      'https://maisondelites.com/guides',
      'https://maisondelites.com/results',
      ...ARTICLES.map((a) => `https://maisondelites.com${articlePath(a)}`),
    ])
    const cfg = { brandHost: 'maisondelites.com', appHost: 'app.maisondelites.com' }
    for (const p of [...BRAND_PAGES.map((b) => b.path), '/robots.txt', '/sitemap.xml'])
      expect(routeForHost('maisondelites.com', p, '', cfg).kind, p).not.toBe('redirect')
    expect(robots().sitemap).toBe('https://maisondelites.com/sitemap.xml')
  })

  it('gives each page its own title and description, short enough to show in full', () => {
    expect(new Set(BRAND_PAGES.map((p) => p.title)).size).toBe(BRAND_PAGES.length)
    for (const p of BRAND_PAGES) {
      expect(p.title.length, p.title).toBeLessThanOrEqual(60)
      expect(p.description.length, p.description).toBeLessThanOrEqual(160)
      expect(brandMetadata(p.path).alternates?.canonical).toBe(p.path)
    }
  })

  it('keeps every guide and result readable, linked and within the writing rules', () => {
    expect(new Set(ARTICLES.map(articlePath)).size).toBe(ARTICLES.length)
    for (const a of ARTICLES) {
      const text = JSON.stringify(a)
      expect(text, a.slug).not.toMatch(/[\u2013\u2014]|Nintendo|Jake Paul|Logan Paul/i)
      expect(a.next.length, a.slug).toBeGreaterThanOrEqual(2)
      const links = [...a.next, ...[...text.matchAll(/\]\((\/[^)]+)\)/g)].map((m) => m[1]!)]
      for (const l of links) expect(articleAt(l), `${a.slug} links to ${l}`).toBeDefined()
      expect(links, a.slug).not.toContain(articlePath(a))
      for (const b of a.blocks as Block[])
        if ('table' in b) for (const r of b.table.rows) expect(r.length, `${a.slug}: ${r[0]}`).toBe(b.table.head.length)
    }
    const linked = new Set(ARTICLES.flatMap((a) => a.next))
    for (const a of ARTICLES)
      expect(linked.has(articlePath(a)) || ['For clippers', 'What we do'].includes(a.topic), a.slug).toBe(true)
  })

  it('keeps the home page honest: working links, tagged bookings and nothing the owner ruled out', () => {
    const home = readFileSync(new URL('../src/app/brands/home.tsx', import.meta.url), 'utf8')
    expect(home).not.toMatch(/[\u2013\u2014]|Nintendo|Jake|Logan/)
    expect(home).toContain("bookUrl('home')")
    for (const [, path] of home.matchAll(/['"(](\/(?:guides|results)\/[a-z-]+)/g))
      expect(articleAt(path!), path).toBeDefined()
    const anchors = articleAt('/services')!.blocks.flatMap((b) => ('h' in b ? [anchor(b.h)] : []))
    const linked = [...home.matchAll(/^ {8}'([a-z]+(?:-[a-z]+)+)',$/gm)].map((m) => m[1]!)
    expect(linked).toHaveLength(6)
    for (const id of linked) expect(anchors).toContain(id)
    for (const id of ['case-studies', 'pricing']) expect(home).toContain(`id="${id}"`)
  })

  it('states the reel numbers the chart shows', () => {
    const total = REEL_VIEWS.reduce((x, y) => x + y, 0)
    expect(REEL_VIEWS).toHaveLength(83)
    expect(REEL_VIEWS[41]).toBe(1800)
    expect(Math.round(total / 5000) * 5000).toBe(205000)
    expect(Math.round((100 * (REEL_VIEWS[0]! + REEL_VIEWS[1]! + REEL_VIEWS[2]!)) / total)).toBe(36)
    expect(REEL_VIEWS.filter((v) => v < 1000)).toHaveLength(19)
  })

  it('reads a reel against the 83 reels', () => {
    expect(checkReel({ views: 0, likes: 5, shares: 5, follows: 5 })).toBeNull()
    const breakout = checkReel({ views: 181763, likes: 6000, shares: 3473, follows: 1311 })!
    expect(breakout.beaten).toBe(83)
    expect(breakout.readings.map((r) => r.value)).toEqual(['1.9', '3.3', '7.2'])
    const ordinary = checkReel({ views: 23876, likes: 221, shares: 24, follows: 10 })!
    expect(ordinary.beaten).toBe(82)
    expect(ordinary.readings.map((r) => r.value)).toEqual(['0.1', '0.9', '0.4'])
  })

  it('turns views into followers per 1,000 and into the views a goal takes', () => {
    const m = followerMath({ views: 50000, followers: 20, goal: 1000 })
    expect(m.rate).toBeCloseTo(0.4)
    expect(m.rows.map((r) => r.views)).toEqual([2500000, 2500000, 100000])
    // The rates the page prints: the ordinary reel, the breakout, Hubert, and the two reels added up.
    const rate = (views: number, followers: number) => followerMath({ views, followers, goal: 0 }).rate!.toFixed(1)
    expect([rate(23876, 10), rate(181763, 1311), rate(86e6, 22028), rate(23876 + 181763, 10 + 1311)]).toEqual([
      '0.4',
      '7.2',
      '0.3',
      '6.4',
    ])
    expect(followerMath({ views: 0, followers: 5, goal: 1000 })).toMatchObject({ rate: null, rows: [{}, {}] })
    expect(followerMath({ views: 100, followers: 0, goal: 1000 }).rows).toHaveLength(2)
    expect(followerMath({ views: 23876, followers: 10, goal: 0 }).rows).toEqual([])
    expect([roundPlan(7), roundPlan(138642), roundPlan(2476190)]).toEqual([7, 140000, 2500000])
  })

  it('puts a bio together, counts it and names what is missing', () => {
    const text = (r: ReturnType<typeof checkBio>, label: string) => r.readings.find((x) => x.label === label)?.text
    const good = checkBio({ help: ' Better  sleep\nfor parents ', proof: 'Nurse for 12 years', step: 'Get the plan' })
    expect(good.bio).toBe('Better sleep for parents\nNurse for 12 years\nGet the plan')
    expect(good.length).toBe(good.bio.length)
    expect(text(good, 'Length')).toMatch(/^It fits/)
    expect(text(good, 'Words to replace')).toBeUndefined()
    const empty = checkBio({ help: '', proof: ' ', step: '' })
    expect([empty.bio, empty.length]).toEqual(['', 0])
    expect(empty.readings.filter((r) => r.text.startsWith('Missing'))).toHaveLength(3)
    const exact = checkBio({ help: 'a'.repeat(BIO_LIMIT), proof: '', step: '' })
    expect(text(exact, 'Length')).toMatch(/^It fits/)
    const bad = checkBio({ help: `I'm a passionate guru ${'a'.repeat(150)}`, proof: '', step: 'Call or write me' })
    expect(text(bad, 'Length')).toBe(`${bad.length - 150} too many. Cut the line a stranger would miss least.`)
    expect(text(bad, 'Who it is for')).toMatch(/starts with you/)
    expect(text(bad, 'The next step')).toMatch(/more than one/)
    expect(text(bad, 'Words to replace')).toMatch(/^passionate, guru\./)
  })

  it('works back from clients to calls, enquiries and views, and names the first empty step', () => {
    const month = { views: 40000, asked: 20, calls: 8, clients: 2, goal: 4 }
    // The example the guide prints: 80,000 views, or 4 clients from the same 8 calls.
    expect(clientMath(month)).toMatchObject({
      need: { views: 80000, asked: 40, calls: 16 },
      range: { more: 53000, fewer: 160000 },
    })
    expect(clientMath({ ...month, clients: 4 }).need?.views).toBe(40000)
    expect(clientMath({ ...month, clients: 1 }).range?.fewer).toBeNull()
    expect(clientMath(month).text).toMatch(/very few clients/)
    expect(clientMath({ ...month, clients: 5 }).text).toMatch(/not a promise/)
    const empty = {
      views: /views first/,
      asked: /nobody asks/,
      calls: /nobody books/,
      clients: /nobody buys/,
      goal: /want/,
    }
    for (const [step, text] of Object.entries(empty)) {
      const r = clientMath({ ...month, [step]: 0 })
      expect(r.need, step).toBeNull()
      expect(r.text, step).toMatch(text)
    }
  })

  it('writes a clipping brief, does its sum and names what can be read in two ways', () => {
    const text = (r: ReturnType<typeof checkBrief>, label: string) => r.readings.find((x) => x.label === label)?.text
    // The sum the guide prints for its example.
    expect(briefMoney(EXAMPLE)).toEqual({ views: 1500000, full: 150000, clips: 10 })
    const good = checkBrief(EXAMPLE)
    expect(good.brief).toMatch(/^WHAT THIS IS FOR\n/)
    expect(good.brief).toContain('EVERY CLIP MUST HAVE\n- The name of the podcast in text on the screen\n- At least 15')
    expect(good.brief).toContain('- One clip can earn $300 at most')
    expect(text(good, 'The rules')).toMatch(/^5 in total/)
    expect(text(good, 'The paid label')).toMatch(/plain word/)
    expect(text(good, 'Words to replace')).toBeUndefined()
    const bad = checkBrief({ ...EXAMPLE, must: 'High quality, engaging clips', label: '#partner', limit: '1500' })
    expect(text(bad, 'Words to replace')).toMatch(/^high quality, engaging\./)
    expect(text(bad, 'The paid label')).toMatch(/unclear: partner/)
    expect(text(bad, 'The money')).toMatch(/2 clips at the limit.*That is few/)
    const none = checkBrief(Object.fromEntries(Object.keys(EXAMPLE).map((k) => [k, ' '])) as typeof EXAMPLE)
    expect(none.brief).toBe('')
    expect(none.readings.filter((r) => r.text.startsWith('Missing'))).toHaveLength(3)
    expect(text(none, 'The money')).toMatch(/^Fill in/)
  })

  it('writes opening lines from four facts and reads the line someone already has', () => {
    const text = (own: string, label: string) => checkHook(own).find((x) => x.label === label)?.text
    expect(WORDS_IN_THREE_SECONDS).toBe(Math.ceil((150 / 60) * 3))
    const lines = hookLines(HOOK_EXAMPLE).map((l) => l.line)
    expect(lines).toHaveLength(6)
    expect(lines[0]).toBe('Your baby wakes up at 4 in the morning. Here is the first thing I would change.')
    expect(hookLines({ ...HOOK_EXAMPLE, problem: ' You wait too long?! ' })[0]!.line).toMatch(
      /^You wait too long\. Here/,
    )
    expect(hookLines({ who: '', problem: ' ', usual: '', proof: '.', own: '' })).toEqual([])
    expect(checkHook('  ')).toEqual([])
    expect(text(HOOK_EXAMPLE.own, 'Length')).toMatch(
      /^13 words, about 5 seconds.*“Hi guys, welcome back, today I want to”/,
    )
    expect(text(HOOK_EXAMPLE.own, 'The start')).toMatch(/greeting/)
    expect(text(HOOK_EXAMPLE.own, 'Words to replace')).toMatch(/^secret\./)
    expect(text("You won't believe this game-changer", 'Words to replace')).toMatch(
      /^game changer, you won’t believe\./,
    )
    expect(text('Stop', 'Length')).toMatch(/^1 word, about 1 second at/)
    expect(text('I sold this cake for $40 and lost money on it', 'The start')).toMatch(/without a greeting/)
    expect(text('Hidden costs of a cheap cake', 'The start')).toMatch(/without a greeting/)
  })

  it('lays three topics out over four weeks and names what is missing', () => {
    const text = (r: ReturnType<typeof planPillars>, label: string) => r.readings.find((x) => x.label === label)?.text
    const good = planPillars(PILLAR_EXAMPLE)
    expect(good.plan).toHaveLength(12)
    expect(good.plan.slice(0, 4).map((p) => [p.week, p.topic])).toEqual([
      [1, 'Early mornings'],
      [1, 'A calm evening'],
      [1, 'Families I helped'],
      [2, 'Early mornings'],
    ])
    expect(text(good, 'Enough to say')).toMatch(/^Every topic/)
    expect(text(good, 'Too wide')).toBeUndefined()
    const thin = planPillars({ who: ' ', topics: [{ name: ' Mindset ', questions: 'One?\n\n One? \nTwo?' }] })
    expect(thin.plan.map((p) => p.question)).toEqual(['One?', 'Two?'])
    expect(text(thin, 'Who it is for')).toMatch(/^Missing/)
    expect(text(thin, 'Enough to say')).toMatch(/^Mindset needs 2 more\./)
    expect(text(thin, 'Too wide')).toMatch(/^Mindset\./)
    expect(text(thin, 'Something to compare')).toBeDefined()
    expect(planPillars({ who: 'x', topics: [{ name: '', questions: ' \n' }] })).toEqual({ plan: [], readings: [] })
    // The sums in the guide's made-up table.
    expect([4 / 9.4, 6 / 2.6, 1 / 3].map((x) => x.toFixed(1))).toEqual(['0.4', '2.3', '0.3'])
  })

  it('works out what paid help has to bring back, with the reader’s own hours in it', () => {
    const example = { price: 2000, weeks: 12, hours: 4, hour: 50, client: 800, now: 24 }
    // The sum the guide prints: $2,400 of own time, three clients for the price, six for everything.
    expect(coachMath(example).cost).toEqual({ time: 2400, full: 4400, forFee: 3, forAll: 6 })
    expect(coachMath(example).text).toMatch(/need 30, which is 25 percent more/)
    expect(coachMath({ ...example, now: 5 }).text).toMatch(/more than double/)
    expect(coachMath({ ...example, now: 6 }).text).toMatch(/need 12, which is 100 percent more/)
    expect(coachMath({ ...example, now: 0 }).text).toMatch(/no clients yet/)
    expect(coachMath({ ...example, hours: 0 }).text).toMatch(/no hours of your own/)
    expect(coachMath({ ...example, client: 0 }).cost).toBeNull()
    expect(coachMath({ ...example, price: 0, hours: 0 }).cost).toBeNull()
  })

  it('tells luck from a pattern in the last reels, with the numbers the guide prints', () => {
    const between = (a: number, b: number) => REEL_VIEWS.filter((v) => v >= a && v <= b).length
    expect([between(0, 21), between(128, 366), between(367, 889), between(890, 4500), between(5400, 1e9)]).toEqual([
      7, 10, 0, 62, 4,
    ])
    expect([2, 3, 4, 5].map((k) => Math.round(100 * luck(k, 10)))).toEqual([62, 32, 12, 3])
    expect(luck(0, 10)).toBe(1)
    expect(readViews('1,900 240\n2.1K; 1.2m, 300 x')).toEqual([1900, 240, 2100, 1200000, 300])
    expect(readViews('300,240,180')).toEqual([300, 240, 180])
    expect(readViews(STUCK_EXAMPLE)).toHaveLength(10)
    const text = (v: number[]) => JSON.stringify(checkStuck(v)!.readings)
    expect(checkStuck([200, 300, 1000, 900])).toBeNull()
    expect(checkStuck(readViews(STUCK_EXAMPLE))).toMatchObject({ stalled: 3, total: 10 })
    expect(text(readViews(STUCK_EXAMPLE))).toMatch(/plain luck.*32 out of 100/)
    expect(text([200, 210, 220, 230, 240, 1500, 1600, 1700, 1800, 1900])).toMatch(/more than luck/)
    expect(text([200, 210, 0, 230, 240])).toMatch(/All of them stalled.*1 of them has 21/)
    expect(text([900, 1000, 1100, 1200, 9000])).toMatch(/None of them stalled.*8 times the middle/)
  })

  it('finds the parts of a transcript that can stand alone, with the example the guide takes apart', () => {
    const shown = findMoments(MOMENT_EXAMPLE).moments
    expect(shown.map((m) => [m.at, m.first])).toEqual([
      ['00:24', 'What did your first shop cost you before you sold one loaf?'],
      ['01:06', 'Most people open a bakery because they love baking.'],
    ])
    expect(shown[0]!.text).toMatch(/Rent is what closes a bakery\.$/)
    expect(shown[1]!.check).toEqual([])
    const talk = 'My team asked on day one and it worked. '.repeat(6)
    // A row with a name and a time, and a listener who only says "Right."
    const rows = findMoments(
      `Anna Smith  0:12\nAsk for the price first. ${talk}\nBob: Right.\nAnna Smith  1:04\nThe rest came later.`,
    )
    expect(rows.moments).toHaveLength(1)
    expect(rows.moments[0]).toMatchObject({ at: '0:12', first: 'Ask for the price first.' })
    // A subtitle file, and a time inside a sentence that has to stay there.
    const subs = findMoments(
      `1\n00:00:01,000 --> 00:00:04,000\nBakers wake up at 4:30 and\n\n2\n00:00:04,000 --> 00:00:09,000\nhate it. ${talk}`,
    )
    expect(subs.moments[0]).toMatchObject({ at: '00:00:01', first: 'Bakers wake up at 4:30 and hate it.' })
    expect(findMoments(`He told me she would come. ${'They said no to that. '.repeat(20)}`).problem).toMatch(
      /no passage/,
    )
    expect(findMoments('no stops here '.repeat(80)).problem).toMatch(/full stops/)
    expect(findMoments('Short one.').problem).toMatch(/longer piece/)
    expect(findMoments(' ')).toMatchObject({ words: 0, moments: [], problem: null })
  })

  it('fits a month of posts to the talking someone can do, with the example the guide prints', () => {
    const example = { posts: 3, film: 20, limit: 60, days: 2, write: 60, replies: 15 }
    expect(quietPlan(example)).toMatchObject({
      total: 12,
      camera: 6,
      quiet: 6,
      perDay: 3,
      week: { camera: 30, replies: 75, alone: 180 },
    })
    expect(quietPlan({ ...example, posts: 0 })).toBeNull()
    expect(quietPlan({ ...example, film: 0 })).toBeNull()
    expect(quietPlan({ ...example, days: 0 })).toMatchObject({ camera: 0, quiet: 12 })
    expect(quietPlan({ ...example, days: 0 })!.text).toMatch(/no filming days/)
    expect(quietPlan({ ...example, limit: 10 })!.text).toMatch(/longer than you can talk/)
    expect(quietPlan({ ...example, days: 6 })).toMatchObject({ camera: 12, quiet: 0 })
    expect(quietPlan({ ...example, days: 6 })!.text).toMatch(/4 of your filming days/)
    expect(quietPlan({ ...example, days: 1 })!.text).toMatch(/^Most of your posts will be quiet/)
    expect([0, 1, 45, 60, 75, 180].map(minutesText)).toEqual([
      '0 minutes',
      '1 minute',
      '45 minutes',
      '1 hour',
      '1 hour 15 minutes',
      '3 hours',
    ])
  })

  it('tells a weak opening from a weak middle, with the example the guide prints', () => {
    const [a, b] = INSIGHT_EXAMPLE
    expect([stayed(a), stayed(b)].map(Math.round)).toEqual([16, 13])
    const split = splitGap(a, b)
    expect(split.opening + split.middle).toBeCloseTo(b.average - a.average)
    const text = (x: typeof a, y: typeof a) => JSON.stringify(compareInsights(x, y))
    expect(text(a, b)).toMatch(
      /second reel has the better opening.*first reel holds people better.*2 seconds longer.*opening of the second reel on the middle part of the first/,
    )
    // Swapping the two reels tells the same story.
    expect(text(b, a)).toMatch(
      /first reel has the better opening.*second reel holds people better.*2 seconds shorter.*opening of the first reel on the middle part of the second/,
    )
    expect(text(a, { ...a, skip: 52 })).toMatch(/openings did about the same.*no clear gap.*too close to learn/)
    expect(text(a, { ...b, length: 60 })).toMatch(/lengths are too different/)
    expect(text(a, { ...b, length: 60 })).not.toMatch(/took away|holds people better/)
    expect(text({ length: 20, average: 25, skip: 20 }, { length: 20, average: 8, skip: 60 })).toMatch(
      /watched it again.*new version of the first reel/,
    )
    for (const [bad, why] of [
      [{ ...a, average: 0 }, /Fill in/],
      [{ ...a, length: 3 }, /too short/],
      [{ ...a, skip: 100 }, /below 100/],
      [{ ...a, average: 1 }, /do not fit together/],
    ] as const)
      expect(compareInsights(bad, b)).toMatchObject({ problem: expect.stringMatching(why) })
    // The table of gaps that can be luck.
    expect([200, 500, 1000, 5000].map((v) => Math.round(chanceGap(v)))).toEqual([10, 6, 4, 2])
  })

  it('works out the weeks until one post stands out, with the numbers the guide prints', () => {
    expect(PACE_EXAMPLE).toEqual({ posts: 83, big: 3, week: 3 })
    const share = 3 / 83
    expect([1, 3, 5, 7].map((w) => [0.5, 0.9].map((c) => Math.ceil(postsFor(c, share) / w)))).toEqual([
      [19, 63],
      [7, 21],
      [4, 13],
      [3, 9],
    ])
    for (const c of [0.5, 0.9]) {
      const n = postsFor(c, share)
      expect(chanceIn(n, share)).toBeGreaterThanOrEqual(c)
      expect(chanceIn(n - 1, share)).toBeLessThan(c)
    }
    expect(shareRange(3, 83).map((v) => Math.round(100 * v))).toEqual([1, 10])
    expect(pace(PACE_EXAMPLE)).toMatchObject({ headline: 'About 7 weeks', after: expect.stringMatching(/19 posts/) })
    expect(JSON.stringify(pace(PACE_EXAMPLE))).toMatch(/about 21 weeks.*from 3 weeks to 19 weeks.*73 chances in 100/)
    expect(pace({ posts: 40, big: 0, week: 3 })).toMatchObject({ headline: 'Not known yet' })
    expect(JSON.stringify(pace({ posts: 40, big: 0, week: 3 }))).not.toMatch(/Infinity|NaN/)
    for (const [bad, why] of [
      [{ posts: 0, big: 0, week: 3 }, /Fill in/],
      [{ posts: 30, big: 1, week: 0 }, /Fill in/],
      [{ posts: 9, big: 1, week: 3 }, /at least 10/],
      [{ posts: 20, big: 11, week: 3 }, /More than half/],
    ] as const)
      expect(pace(bad)).toMatchObject({ problem: expect.stringMatching(why) })
  })

  it('allows a large picture for articles and leaves the home page as it is', () => {
    expect(brandMetadata('/guides/instagram-bio').robots).toEqual({ 'max-image-preview': 'large' })
    expect(brandMetadata('/').robots).toBeUndefined()
  })

  it('claims no address when the brand site has no domain', () => {
    vi.stubEnv('BRAND_HOST', '')
    expect(sitemap()).toEqual([])
    expect(brandJsonLd('a@example.com')).toBeNull()
    expect(brandMetadata('/').alternates).toBeUndefined()
  })
})
