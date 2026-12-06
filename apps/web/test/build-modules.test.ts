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
    expect(assets[0]!.body).toEqual([
      {
        type: 'paragraph',
        text: [{ text: 'Text the member copies. Use [square brackets] for blanks.\nNiche: [your niche]' }],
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
