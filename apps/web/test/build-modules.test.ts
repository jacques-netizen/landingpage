import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs build script without type declarations
import * as build from '../scripts/build-modules.mjs'

type Parsed = {
  slug: string
  title: string
  order: number
  summary: string
  lessons: { slug: string; key: string; title: string; summary: string; lead: unknown[]; blocks: unknown[] }[]
}
const parseModule = build.parseModule as (src: string, file: string) => Parsed
const parseInline = build.parseInline as (src: string, file: string, line: number) => unknown[]
const buildModules = build.buildModules as (dir: string) => { modules: Parsed[]; errors: Error[] }

const FRONT = ['---', 'title: Ideation', 'slug: ideation', 'order: 4', 'summary: Plan ideas.', '---', ''].join('\n')
const ACTION = ':::action Do this now\n1. Step one\n:::\n'
const mod = (body: string, front = FRONT) => parseModule(front + body, '04-ideation.md')
const fails = (body: string, message: RegExp, line?: number, front = FRONT) => {
  let err: (Error & { line?: number }) | null = null
  try {
    mod(body, front)
  } catch (e) {
    err = e as Error & { line?: number }
  }
  expect(err, `expected failure ${message}`).toBeInstanceOf(build.ContentError)
  expect(err!.message).toMatch(message)
  expect(err!.message).toMatch(/^04-ideation\.md:\d+: /)
  if (line !== undefined) expect(err!.line).toBe(line)
}

const FULL = `# First lesson title
> One sentence: what this lesson gets you.

Normal paragraphs. **bold**, *italic*, [link text](https://example.com).
A second line joins the paragraph.

## A subhead
### A smaller subhead

- bullet one
- bullet **two**

3. numbered step
4. numbered step

| Column | Other |
| --- | :---: |
| cell | *cell* |
| a \\| b | [x](/help) |

:::template Name of the template
Text the member copies. Use [square brackets] for blanks.
Niche: [your niche]
:::

:::checklist Name of the checklist
- thing to tick
- another thing
:::

:::worksheet Name of the worksheet
1. A question
:::

:::example Name of the example
A worked example.

- with a list
:::

${ACTION}
# Second lesson & more
Text.

${ACTION}`

describe('parseModule: every construct', () => {
  const m = mod(FULL)
  const [one, two] = m.lessons

  it('reads the frontmatter', () => {
    expect({ title: m.title, slug: m.slug, order: m.order, summary: m.summary }).toEqual({
      title: 'Ideation',
      slug: 'ideation',
      order: 4,
      summary: 'Plan ideas.',
    })
  })

  it('makes one lesson per H1, with kebab slugs and keys', () => {
    expect(m.lessons.map((l) => [l.slug, l.key, l.title])).toEqual([
      ['first-lesson-title', 'ideation/first-lesson-title', 'First lesson title'],
      ['second-lesson-and-more', 'ideation/second-lesson-and-more', 'Second lesson & more'],
    ])
  })

  it('takes the blockquote under the H1 as the summary', () => {
    expect(one!.summary).toBe('One sentence: what this lesson gets you.')
    expect(one!.lead).toEqual([{ text: 'One sentence: what this lesson gets you.' }])
    expect(two!.summary).toBe('')
    expect(two!.lead).toEqual([])
  })

  it('parses paragraphs with bold, italic and links, joining wrapped lines', () => {
    expect(one!.blocks[0]).toEqual({
      type: 'paragraph',
      text: [
        { text: 'Normal paragraphs. ' },
        { text: 'bold', bold: true },
        { text: ', ' },
        { text: 'italic', italic: true },
        { text: ', ' },
        { text: 'link text', href: 'https://example.com' },
        { text: '. A second line joins the paragraph.' },
      ],
    })
  })

  it('parses subheads, bullets, numbered lists with their start, and tables', () => {
    expect(one!.blocks[1]).toEqual({ type: 'heading', level: 2, text: [{ text: 'A subhead' }] })
    expect(one!.blocks[2]).toEqual({ type: 'heading', level: 3, text: [{ text: 'A smaller subhead' }] })
    expect(one!.blocks[3]).toEqual({
      type: 'list',
      ordered: false,
      items: [[{ text: 'bullet one' }], [{ text: 'bullet ' }, { text: 'two', bold: true }]],
    })
    expect(one!.blocks[4]).toEqual({
      type: 'list',
      ordered: true,
      start: 3,
      items: [[{ text: 'numbered step' }], [{ text: 'numbered step' }]],
    })
    expect(one!.blocks[5]).toEqual({
      type: 'table',
      head: [[{ text: 'Column' }], [{ text: 'Other' }]],
      rows: [
        [[{ text: 'cell' }], [{ text: 'cell', italic: true }]],
        [[{ text: 'a | b' }], [{ text: 'x', href: '/help' }]],
      ],
    })
  })

  it('parses all five block kinds with their titles and bodies', () => {
    const assets = one!.blocks.slice(6) as { kind: string; title: string; body: unknown[] }[]
    expect(assets.map((a) => [a.kind, a.title])).toEqual([
      ['template', 'Name of the template'],
      ['checklist', 'Name of the checklist'],
      ['worksheet', 'Name of the worksheet'],
      ['example', 'Name of the example'],
      ['action', 'Do this now'],
    ])
    // Version 2: square brackets in a template are numbered blanks the member fills in.
    expect(assets[0]!.body).toEqual([
      {
        type: 'paragraph',
        text: [
          { text: 'Text the member copies. Use ' },
          { text: 'square brackets', blank: 0 },
          { text: ' for blanks.\nNiche: ' },
          { text: 'your niche', blank: 1 },
        ],
      },
    ])
    expect(assets[3]!.body).toHaveLength(2)
  })

  it('keeps escapes and plain brackets as text', () => {
    expect(parseInline('5 \\* 3 and [blank] and \\[x\\](y)', 'f', 1)).toEqual([
      { text: '5 * 3 and [blank] and [x](y)' },
    ])
    expect(parseInline('**bold [link *it*](https://a.b)**', 'f', 1)).toEqual([
      { text: 'bold ', bold: true },
      { text: 'link ', bold: true, href: 'https://a.b' },
      { text: 'it', bold: true, italic: true, href: 'https://a.b' },
    ])
  })

  it('makes slugs from titles with accents and symbols', () => {
    expect(build.slugify('Élite: the 7-11-4 rule, part 2!')).toBe('elite-the-7-11-4-rule-part-2')
    expect(build.slugify('Reading a video\u2019s analytics')).toBe('reading-a-videos-analytics')
    expect(build.slugify("Your brand's story")).toBe('your-brands-story')
  })
})

describe('parseModule: every failure names the file and line', () => {
  it('frontmatter problems', () => {
    fails('# A\n' + ACTION, /must start with a "---"/, 1, 'title: x\n')
    fails('', /missing the "summary" key/, undefined, '---\ntitle: A\nslug: a\norder: 1\n---\n')
    fails('', /Unknown frontmatter key "author"/, 2, '---\nauthor: x\n---\n')
    fails('', /appears twice/, 3, '---\ntitle: A\ntitle: B\n---\n')
    fails('', /never closed/, 1, '---\ntitle: A\n')
    fails('', /"order" must be a whole number/, 4, '---\ntitle: A\nslug: a\norder: two\nsummary: s\n---\n')
    fails('', /"slug" must be lower case kebab/, 3, '---\ntitle: A\nslug: Bad Slug\norder: 1\nsummary: s\n---\n')
    fails('', /is empty/, 2, '---\ntitle:\n---\n')
  })

  it('structure problems', () => {
    fails('', /no lessons/)
    fails('Intro text\n# A\n' + ACTION, /before the first lesson/, 7)
    fails('# A\n:::quote Hi\nx\n:::\n' + ACTION, /Unknown block kind "quote"/, 8)
    fails('# A\n:::template T\ntext\n', /never closed/, 8)
    fails('# A\n:::template T\n# B\n:::\n' + ACTION, /inside the ":::template" block opened on line 8/, 9)
    fails('# A\n:::template T\n:::example E\n:::\n:::\n' + ACTION, /cannot be nested/, 9)
    fails('# A\n:::\n', /closing ":::" without an open block/, 8)
    fails('# A\n:::template\nx\n:::\n' + ACTION, /needs a title/, 8)
    fails('# A\n:::template T\n:::\n' + ACTION, /block is empty/, 8)
    fails('# A\n:::checklist T\nJust text\n:::\n' + ACTION, /checklist needs at least one/, 8)
    fails('# A\n:::template T\n## Head\n:::\n' + ACTION, /Subheads are not allowed inside/, 9)
    fails('# A\n:::template T\n| a |\n:::\n' + ACTION, /Tables are not allowed inside/, 9)
    fails('# A\nText only.\n', /has no ":::action" block/, 7)
    fails('# A\n' + ACTION + ACTION, /more than one ":::action"/, 7)
    fails('# A\n' + ACTION + '\nAfter.\n', /must end with its ":::action"/, 7)
    fails('# Same\n' + ACTION + '# Same!\n' + ACTION, /Two lessons in this module have the slug "same"/, 11)
    fails('# A\nText.\n\n> Late quote\n' + ACTION, /only allowed as the summary/, 10)
    fails('# A\n#### Deep\n' + ACTION, /Only ## and ###/, 8)
    fails('# A\n##Tight\n' + ACTION, /needs a space/, 8)
  })

  it('lines outside the format', () => {
    fails('# A\n```\ncode\n```\n' + ACTION, /Code fences/, 8)
    fails('# A\n![pic](https://a.b/c.png)\n' + ACTION, /Images/, 8)
    fails('# A\n<div>hi</div>\n' + ACTION, /HTML/, 8)
    fails('# A\n---\n' + ACTION, /Horizontal rules/, 8)
    fails('# A\n* star bullet\n' + ACTION, /Bullets start with "- "/, 8)
    fails('# A\n- item\n  - nested\n' + ACTION, /Indented lines/, 9)
    fails('# A\n- item\nnot a list line\n' + ACTION, /follows a list item without a blank line/, 9)
    fails('# A\n| a | b |\n| --- | --- |\n| 1 |\n\n' + ACTION, /has 1 cells; the header has 2/, 10)
    fails('# A\n| a | b |\n| a | b |\n\n' + ACTION, /separator/, 9)
    fails('# A\n| a | b |\n\n' + ACTION, /header row and a/, 8)
    fails('# A\n| a | b |\n| --- | --- |\n| 1 | 2 |\nText\n' + ACTION, /blank line after a table/, 11)
  })

  it('inline problems', () => {
    fails('# A\nSome **bold.\n\n' + ACTION, /never closed/, 8)
    fails('# A\nSome *italic.\n\n' + ACTION, /never closed/, 8)
    fails('# A\nUse `code`.\n\n' + ACTION, /Inline code/, 8)
    fails('# A\nNote[^1].\n\n' + ACTION, /Footnotes/, 8)
    fails('# A\n[bad](javascript:alert(1))\n\n' + ACTION, /must start with https/, 8)
    fails('# **Bold title**\n' + ACTION, /lesson title must be plain text/, 7)
  })

  it('finds every banned dash and phrase with its line', () => {
    const src = 'a — b\nok\nComing soon here\nthe video lesson\nbuilt in Base44\nx – y\n'
    const problems = build.bannedProblems(src, 'f.md') as (Error & { line: number })[]
    expect(problems.map((p) => p.line)).toEqual([1, 3, 4, 5, 6])
    expect(problems[0]!.message).toMatch(/^f\.md:1: Contains an em dash/)
  })
})

describe('buildModules over a folder', () => {
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'modules-'))
  const write = (dir: string, name: string, front: string, body = '# A\n' + ACTION) =>
    fs.writeFileSync(path.join(dir, name), front + body)
  const front = (slug: string, order: number) =>
    `---\ntitle: T ${slug}\nslug: ${slug}\norder: ${order}\nsummary: S.\n---\n`

  it('sorts by order and reports file name, duplicate and banned problems from every file', () => {
    const dir = tmp()
    write(dir, '02-beta.md', front('beta', 2))
    write(dir, '01-alpha.md', front('alpha', 1))
    write(dir, '03-gamma.md', front('gamma', 3), '# A\nSee the video lesson.\n\n' + ACTION)
    write(dir, '02-delta.md', front('delta', 2))
    write(dir, '08-beta.md', front('beta', 8))
    write(dir, 'odd-name.md', front('odd', 9))
    write(dir, '06-epsilon.md', front('epsilon', 6), '# A\n:::nope X\n:::\n')
    write(dir, '07-zeta.md', front('beta', 7))
    const { modules, errors } = buildModules(dir)
    expect(modules.map((m) => m.slug)).toEqual(['alpha'])
    const text = errors.map((e) => e.message).join('\n')
    expect(text).toMatch(/03-gamma\.md:8: Contains the phrase "video lesson"/)
    expect(text).toMatch(/odd-name\.md:1: File names are "NN-slug\.md"/)
    expect(text).toMatch(/06-epsilon\.md:8: Unknown block kind "nope"/)
    expect(text).toMatch(/07-zeta\.md:1: The file name says slug "zeta"/)
    expect(text).toMatch(/02-beta\.md:1: Module order 2 is also used by 02-delta\.md/)
    expect(text).toMatch(/02-beta\.md:1: Module slug "beta" is also used by 08-beta\.md/)
  })

  it('an empty folder gives no modules and no errors; a missing folder is an error', () => {
    expect(buildModules(tmp())).toEqual({ modules: [], errors: [] })
    const missing = buildModules(path.join(tmp(), 'missing'))
    expect(missing.modules).toEqual([])
    expect(missing.errors).toHaveLength(1)
    expect(String(missing.errors[0].message ?? missing.errors[0])).toContain('missing')
  })

  it('the script reads MODULES_DIR, writes MODULES_OUT, and fails loudly on a bad file', () => {
    const script = path.resolve(import.meta.dirname, '../scripts/build-modules.mjs')
    const dir = tmp()
    const out = path.join(tmp(), 'out.ts')
    write(dir, '01-alpha.md', front('alpha', 1))
    execFileSync('node', [script], { env: { ...process.env, MODULES_DIR: dir, MODULES_OUT: out } })
    expect(fs.readFileSync(out, 'utf8')).toMatch(/"key": "alpha\/a"/)

    write(dir, '02-beta.md', front('beta', 2), '# B\nNo action here.\n')
    fs.rmSync(out)
    let stderr = ''
    try {
      execFileSync('node', [script], { env: { ...process.env, MODULES_DIR: dir, MODULES_OUT: out }, stdio: 'pipe' })
    } catch (e) {
      stderr = String((e as { stderr: Buffer }).stderr)
    }
    expect(stderr).toMatch(/02-beta\.md:7: Lesson "B" has no ":::action" block/)
    expect(fs.existsSync(out)).toBe(false)
  })
})

describe('the committed content file', () => {
  it('matches apps/web/content/modules (run pnpm --filter @mde/web modules:build)', () => {
    const { modules, errors } = buildModules(build.DEFAULT_DIR)
    expect(errors.map((e) => e.message)).toEqual([])
    expect(fs.readFileSync(build.DEFAULT_OUT, 'utf8')).toBe(build.renderGenerated(modules))
  })
})

// ---------- Version 2 blocks (CONTENT-V2.md, owner 2026-12-07) ----------

type AnyBlock = Record<string, unknown> & { type: string }
const blocksOf = (body: string) => mod(body).lessons[0]!.blocks as AnyBlock[]
const one = (block: string) => blocksOf(`# A\n${block}\n${ACTION}`)[0]!

describe('version 2: data blocks', () => {
  it('reads every diagram type', () => {
    expect(one(':::diagram Flow\ntype: flow\n- Research :: Find three\n- Post\nnote: Under it.\n:::')).toEqual({
      type: 'diagram',
      title: 'Flow',
      shape: 'flow',
      items: [{ label: 'Research', caption: 'Find three' }, { label: 'Post' }],
      note: 'Under it.',
    })
    for (const shape of ['cycle', 'stack'])
      expect(one(`:::diagram D\ntype: ${shape}\n- A\n- B\n- C\n:::`)).toMatchObject({
        shape,
        items: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      })
    expect(one(':::diagram D\ntype: funnel\n- A\n- B\n:::')).toMatchObject({ shape: 'funnel' })
    expect(one(':::diagram D\ntype: timeline\n- Hook :: The first 3 seconds :: 1\n- Body :: :: 4\n:::')).toMatchObject({
      items: [
        { label: 'Hook', caption: 'The first 3 seconds', weight: 1 },
        { label: 'Body', weight: 4 },
      ],
    })
    expect(
      one(':::diagram D\ntype: compare\nleft: Old\nright: New\n- Guess [maybe] :: Read\n- Wait :: Post\n:::'),
    ).toEqual({
      type: 'diagram',
      title: 'D',
      shape: 'compare',
      left: 'Old',
      right: 'New',
      rows: [
        { left: 'Guess [maybe]', right: 'Read' },
        { left: 'Wait', right: 'Post' },
      ],
    })
  })

  it('reads chat with them, you, ai and notes', () => {
    expect(one(':::chat C\nthem: Hi\nnote: Short.\nyou: Hello\nai: A shorter reply\n:::')).toEqual({
      type: 'chat',
      title: 'C',
      messages: [
        { from: 'them', text: 'Hi', note: 'Short.' },
        { from: 'you', text: 'Hello' },
        { from: 'ai', text: 'A shorter reply' },
      ],
    })
  })

  it('reads a profile', () => {
    expect(
      one(
        ':::profile P\nplatform: instagram\nname: Sam\nhandle: sam.coach\nbio: One / Two\nlink: example.com/guide\nstats: 1,204 posts / 18.4K followers\nhighlights: Start here, Results\ncallout: Look at the bio.\n:::',
      ),
    ).toEqual({
      type: 'profile',
      title: 'P',
      platform: 'instagram',
      name: 'Sam',
      handle: 'sam.coach',
      bio: ['One', 'Two'],
      link: 'example.com/guide',
      stats: [
        { value: '1,204', label: 'posts' },
        { value: '18.4K', label: 'followers' },
      ],
      highlights: ['Start here', 'Results'],
      callout: 'Look at the bio.',
    })
  })

  it('reads a script: parts, sub-lines, notes on the line directly above, caption', () => {
    expect(
      one(
        ':::script S\nhook: H\nhook-visual: V\nnote: on the visual\nhook-text: T\nbody: B1\nnote: on B1\nbody: B2\ncta: C\ncta-text: CT\ncaption: Read it aloud.\n:::',
      ),
    ).toEqual({
      type: 'script',
      title: 'S',
      lines: [
        {
          part: 'hook',
          text: 'H',
          subs: [
            { kind: 'visual', text: 'V', note: 'on the visual' },
            { kind: 'onScreen', text: 'T' },
          ],
        },
        { part: 'body', text: 'B1', note: 'on B1' },
        { part: 'body', text: 'B2' },
        { part: 'cta', text: 'C', subs: [{ kind: 'onScreen', text: 'CT' }] },
      ],
      caption: 'Read it aloud.',
    })
  })

  it('reads charts', () => {
    expect(
      one(
        ':::chart C\ntype: retention\npoints: 100, 71, 58.5\nlabels: 0s, 1s, 3s\nmark: 3s :: Check here\nnote: N\n:::',
      ),
    ).toEqual({
      type: 'chart',
      title: 'C',
      shape: 'retention',
      points: [100, 71, 58.5],
      labels: ['0s', '1s', '3s'],
      mark: { label: '3s', index: 2, caption: 'Check here' },
      note: 'N',
    })
    expect(one(':::chart C\ntype: bars\npoints: 3, 500, 7\nlabels: A, B, C\n:::')).toMatchObject({
      shape: 'bars',
      points: [3, 500, 7],
    })
  })

  it('reads quizzes and recall', () => {
    const blocks = blocksOf(
      `# A\n:::recall R\nfrom: m/l/w\nempty: Not yet.\nquestions: 1, 3\n:::\n\n:::quiz Quick check\nq: Q?\n- No\n- * Yes\nwhy: Because.\n:::\n:::quiz Quick check\nq: Q2?\n- * A\n- B\nwhy: W.\n:::\n${ACTION}`,
    )
    expect(blocks[0]).toEqual({ type: 'recall', title: 'R', from: 'm/l/w', empty: 'Not yet.', questions: [0, 2] })
    expect(blocks[1]).toEqual({
      type: 'quiz',
      title: 'Quick check',
      question: 'Q?',
      options: ['No', 'Yes'],
      answer: 1,
      why: 'Because.',
    })
    expect(blocks[2]).toMatchObject({ answer: 0 })
  })

  it('gives saved blocks slugs and field counts, and template blanks numbers', () => {
    const blocks = blocksOf(
      `# A\n:::worksheet Your plan, part 1\n1. Q one\n2. Q two\n:::\n\n:::worksheet Bullets only\n- Q\n- Q\n- Q\n:::\n\n:::checklist Before you post\n- a\n- b\n\n1. not a tick\n:::\n\n:::template The hook\nMost [who you help] \\[not a blank\\] [how you help [who] with [what]].\n- [one]\n:::\n\n:::example E\nText [kept].\n:::\n${ACTION}`,
    )
    expect(blocks.map((b) => [b.kind, b.slug, b.fields])).toEqual([
      ['worksheet', 'your-plan-part-1', 2],
      ['worksheet', 'bullets-only', 3],
      ['checklist', 'before-you-post', 2],
      ['template', 'the-hook', 3],
      ['example', undefined, undefined],
      ['action', undefined, undefined],
    ])
    expect((blocks[3]!.body as { text?: unknown }[])[0]!.text).toEqual([
      { text: 'Most ' },
      { text: 'who you help', blank: 0 },
      { text: ' [not a blank] ' },
      { text: 'how you help [who] with [what]', blank: 1 },
      { text: '.' },
    ])
    expect((blocks[4]!.body as { text?: unknown }[])[0]!.text).toEqual([{ text: 'Text [kept].' }])
  })
})

describe('version 2: every failure names the file and line', () => {
  const f = (block: string, message: RegExp, line: number) => fails(`# A\n${block}\n${ACTION}`, message, line)
  it('data lines and keys', () => {
    f(':::diagram D\ntype: flow\n- A\nJust text\n:::', /every line is "key: value"/, 11)
    f(':::diagram D\n:::', /block is empty/, 8)
    f(':::diagram D\ntype: flow\ncolour: red\n- A\n- B\n:::', /Unknown key "colour"/, 10)
    f(':::diagram D\n- A\n- B\n:::', /missing the "type" key/, 8)
    f(':::diagram D\ntype: flow\ntype: flow\n- A\n- B\n:::', /appears twice/, 10)
    f(':::diagram D\ntype: flow\nnote:\n- A\n- B\n:::', /"note" is empty/, 10)
    f(':::diagram D\ntype: flow\n- **A**\n- B\n:::', /plain text/, 10)
    f(':::diagram D\ntype: flow\n- [A](https://a.b)\n- B\n:::', /plain text/, 10)
    f(':::diagram D\ntype: flow\n## Head\n:::', /every line is "key: value"/, 10)
    f(':::diagram D\ntype: flow\n- A\n  - B\n:::', /Indented lines/, 11)
  })
  it('diagrams', () => {
    f(':::diagram D\ntype: pie\n- A\n- B\n:::', /Diagram type "pie" is unknown/, 9)
    f(':::diagram D\ntype: flow\n- A\n:::', /needs 2 to 6/, 8)
    f(':::diagram D\ntype: cycle\n- A\n- B\n:::', /needs 3 to 6/, 8)
    f(':::diagram D\ntype: funnel\n- A\n- B\n- C\n- D\n- E\n- F\n:::', /needs 2 to 5/, 8)
    f(':::diagram D\ntype: flow\n- A :: b :: c\n- B\n:::', /has 3 parts/, 10)
    f(':::diagram D\ntype: timeline\n- A :: b :: two\n- B\n:::', /whole number from 1/, 10)
    f(':::diagram D\ntype: timeline\n- A :: b :: 1 :: x\n- B\n:::', /at most/, 10)
    f(':::diagram D\ntype: compare\nright: R\n- a :: b\n- c :: d\n:::', /needs a "left: Heading"/, 8)
    f(':::diagram D\ntype: compare\nleft: L\nright: R\n- a\n- c :: d\n:::', /has 1 parts/, 12)
    f(':::diagram D\ntype: flow\nleft: L\n- a\n- b\n:::', /only for compare/, 10)
  })
  it('chat, profile and script', () => {
    f(':::chat C\nthem: Hi\n:::', /at least two/, 8)
    f(':::chat C\nnote: first\nthem: a\nyou: b\n:::', /must follow/, 9)
    f(':::chat C\nthem: a\nnote: x\nnote: y\nyou: b\n:::', /only one "note:"/, 11)
    f(':::chat C\nboss: a\nyou: b\n:::', /Unknown key "boss"/, 9)
    f(`:::chat C\n${'them: a\n'.repeat(13)}:::`, /at most twelve/, 8)
    f(':::chat C\nthem: a\n- b\n:::', /takes no "- " items/, 10)
    f(':::profile P\nplatform: myspace\nname: N\nhandle: h\nbio: b\n:::', /Platform "myspace"/, 9)
    f(':::profile P\nplatform: tiktok\nname: N\nhandle: h\n:::', /missing the "bio" key/, 8)
    f(':::profile P\nplatform: tiktok\nname: N\nhandle: @h\nbio: b\n:::', /without the "@"/, 11)
    f(':::profile P\nplatform: tiktok\nname: N\nhandle: h\nbio: b\nstats: lots\n:::', /a number then a word/, 13)
    f(':::profile P\nplatform: tiktok\nname: N\nhandle: h\nbio: a /  / b\n:::', /empty part/, 12)
    f(':::script S\nhook: h\nbody: b\n:::', /at least one "cta:"/, 8)
    f(':::script S\nbody: b\nhook: h\ncta: c\n:::', /go in order/, 10)
    f(':::script S\nhook: h\nbody-visual: v\nbody: b\ncta: c\n:::', /must come under a "body:"/, 10)
    f(':::script S\nnote: n\nhook: h\nbody: b\ncta: c\n:::', /must come right under/, 9)
    f(':::script S\nhook: h\nnote: a\nnote: b\nbody: b\ncta: c\n:::', /only one "note:"/, 11)
    f(':::script S\nhook: h\nbody: b\ncta: c\nshot: x\n:::', /Unknown key "shot"/, 12)
    f(':::script S\nhook: h\nbody: b\ncta: c\ncaption: a\ncaption: b\n:::', /only one "caption:"/, 13)
  })
  it('charts', () => {
    f(':::chart C\ntype: pie\npoints: 1, 2, 3\nlabels: a, b, c\n:::', /Chart type "pie"/, 9)
    f(':::chart C\ntype: bars\npoints: 1, x, 3\nlabels: a, b, c\n:::', /"x" is not/, 10)
    f(':::chart C\ntype: retention\npoints: 100, 120, 3\nlabels: a, b, c\n:::', /0 to 100/, 10)
    f(':::chart C\ntype: bars\npoints: 1, 2\nlabels: a, b\n:::', /3 to 12 points/, 10)
    f(':::chart C\ntype: bars\npoints: 1, 2, 3\nlabels: a, b\n:::', /3 points but 2 labels/, 11)
    f(':::chart C\ntype: bars\npoints: 1, 2, 3\nlabels: a, b, c\nmark: d :: x\n:::', /not one of the labels/, 12)
    f(':::chart C\ntype: bars\npoints: 1, 2, 3\nlabels: a, b, c\nmark: a\n:::', /"mark: label :: caption"/, 12)
    f(':::chart C\ntype: bars\npoints: 0, 0, 0\nlabels: a, b, c\n:::', /above 0/, 10)
  })
  it('quizzes and recall', () => {
    f(':::quiz Q\nq: Q?\n- a\n- b\nwhy: w\n:::', /Mark the right quiz option/, 8)
    f(':::quiz Q\nq: Q?\n- * a\n- * b\nwhy: w\n:::', /Only one quiz option/, 11)
    f(':::quiz Q\nq: Q?\n- * a\nwhy: w\n:::', /2 to 4 options/, 8)
    f(':::quiz Q\n- * a\n- b\nwhy: w\n:::', /missing the "q" key/, 8)
    f(':::quiz Q\nq: Q?\n- * a\n- b\n:::', /missing the "why" key/, 8)
    fails(`# A\n:::quiz Q\nq: Q?\n- * a\n- b\nwhy: w\n:::\n\nAfter the quiz.\n\n${ACTION}`, /Quizzes go just before/, 8)
    fails(`# A\n${':::quiz Q\nq: Q?\n- * a\n- b\nwhy: w\n:::\n'.repeat(4)}${ACTION}`, /4 quizzes; the most is three/, 7)
    f(':::recall R\nfrom: just-a-slug\nempty: e\n:::', /"from" is "module-slug/, 9)
    f(':::recall R\nfrom: a/b/c\n:::', /missing the "empty" key/, 8)
    f(':::recall R\nfrom: a/b/c\nempty: e\nquestions: 1, x\n:::', /question numbers from 1/, 11)
    f(':::recall R\nfrom: a/b/c\nempty: e\nquestions: 2, 2\n:::', /appears twice/, 11)
  })
  it('saved blocks', () => {
    fails(
      `# A\n:::worksheet Your plan\n1. Q\n:::\n\n:::checklist Your plan!\n- a\n:::\n${ACTION}`,
      /Two saved blocks in lesson "A" have the slug "your-plan" \(the other is on line 8\)/,
      12,
    )
    f(':::worksheet W\nJust a paragraph.\n:::', /at least one numbered question/, 8)
    f(':::template T\nA [blank never closed.\n:::', /never closed with "\]"/, 9)
    f(':::template T\nAn [] empty blank.\n:::', /needs words/, 9)
  })
})

describe('version 2: recall must point at a worksheet in the build', () => {
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'modules-v2-'))
  const front = (slug: string, order: number) => `---\ntitle: T\nslug: ${slug}\norder: ${order}\nsummary: S.\n---\n`
  it('resolves across modules, and fails with file and line when it does not', () => {
    const dir = tmp()
    fs.writeFileSync(
      path.join(dir, '01-alpha.md'),
      front('alpha', 1) + `# Lesson one\n:::worksheet Your avatar\n1. Who?\n2. What?\n:::\n\n${ACTION}`,
    )
    fs.writeFileSync(
      path.join(dir, '02-beta.md'),
      front('beta', 2) +
        `# B\n:::recall R\nfrom: alpha/lesson-one/your-avatar\nempty: e\nquestions: 2\n:::\n\n${ACTION}`,
    )
    expect(buildModules(dir).errors).toEqual([])
    fs.writeFileSync(
      path.join(dir, '03-gamma.md'),
      front('gamma', 3) +
        `# G\n:::recall R\nfrom: alpha/lesson-one/missing\nempty: e\n:::\n\n:::recall R2\nfrom: alpha/lesson-one/your-avatar\nempty: e\nquestions: 3\n:::\n\n${ACTION}`,
    )
    const { modules, errors } = buildModules(dir)
    expect(errors.map((e) => e.message)).toEqual([
      expect.stringMatching(
        /03-gamma\.md:8: The recall "from: alpha\/lesson-one\/missing" does not point at a worksheet/,
      ),
      expect.stringMatching(/03-gamma\.md:13: The recall asks for a question past the last one; that worksheet has 2/),
    ])
    expect(modules.map((m) => m.slug)).toEqual(['alpha', 'beta'])
    expect(build.renderGenerated(modules)).not.toMatch(/"refs"|"shown"/)
  })

  it('builds the version 2 fixture module with every new block', () => {
    const fixture = '/home/claude/member-build/fixtures/12-fixture-visual.md'
    if (!fs.existsSync(fixture)) return
    const dir = tmp()
    fs.copyFileSync(fixture, path.join(dir, '12-fixture-visual.md'))
    const { modules, errors } = buildModules(dir)
    expect(errors.map((e) => e.message)).toEqual([])
    const types = new Set(modules[0]!.lessons.flatMap((l) => l.blocks.map((b) => (b as AnyBlock).type)))
    for (const t of ['diagram', 'chat', 'profile', 'script', 'chart', 'quiz', 'recall', 'asset'])
      expect(types).toContain(t)
  })
})
