// Builds the member area's text modules (owner, 2026-12-06) from apps/web/content/modules/*.md into
// apps/web/src/member/modules/content.generated.ts: a typed, fully structured tree, no HTML strings.
//
// The markdown follows one strict format (the module content spec). Anything outside it stops the
// build with the file and line, so a broken lesson never reaches members.
//
//   node scripts/build-modules.mjs            (from apps/web; or: pnpm --filter @mde/web modules:build)
//   MODULES_DIR=/some/dir MODULES_OUT=/tmp/out.ts node scripts/build-modules.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const DEFAULT_DIR = path.resolve(HERE, '../content/modules')
export const DEFAULT_OUT = path.resolve(HERE, '../src/member/modules/content.generated.ts')

export const ASSET_KINDS = ['template', 'checklist', 'worksheet', 'example', 'action']
const FRONTMATTER_KEYS = ['title', 'slug', 'order', 'summary']
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const FILE_NAME = /^(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/

/** Words and characters content may never contain (owner rules: no dashes, no video, no dropped tools). */
const BANNED = [
  { re: /[‒–—―]/g, what: 'an em dash or en dash (use a comma, a full stop or "to")' },
  { re: /coming soon/gi, what: 'the phrase "coming soon"' },
  { re: /video lessons?/gi, what: 'the phrase "video lesson"' },
  { re: /base\s?44/gi, what: 'the word "Base44"' },
]

export class ContentError extends Error {
  constructor(file, line, message) {
    super(`${file}:${line}: ${message}`)
    this.file = file
    this.line = line
    this.problem = message
  }
}

/** Kebab case slug from a title: "Steal like a Surgeon, part 2" -> "steal-like-a-surgeon-part-2". */
export function slugify(title) {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const ESCAPABLE = new Set(['\\', '*', '_', '[', ']', '(', ')', '|', '#', '>', '-', '.', ':', '`'])
const URL_OK = /^(https?:\/\/[^\s]+|mailto:[^\s]+|\/[^\s]*)$/

/**
 * Inline text into runs: **bold**, *italic*, [text](url) and backslash escapes. Square brackets that
 * are not a link (template blanks such as [your niche]) stay as text.
 */
export function parseInline(src, file, line, base = {}) {
  const runs = []
  let buf = ''
  let bold = !!base.bold
  let italic = !!base.italic
  const push = () => {
    if (buf) runs.push(run(buf, bold, italic, base.href))
    buf = ''
  }
  for (let i = 0; i < src.length;) {
    const c = src[i]
    if (c === '\\' && i + 1 < src.length && ESCAPABLE.has(src[i + 1])) {
      buf += src[i + 1]
      i += 2
    } else if (c === '`') {
      throw new ContentError(file, line, 'Inline code (`) is not part of the format.')
    } else if (src.startsWith('**', i)) {
      push()
      bold = !bold
      i += 2
    } else if (c === '*') {
      push()
      italic = !italic
      i += 1
    } else if (c === '[' && src[i + 1] === '^') {
      throw new ContentError(file, line, 'Footnotes are not part of the format.')
    } else if (c === '[') {
      const close = findClose(src, i)
      if (close !== -1 && src[close + 1] === '(') {
        const end = src.indexOf(')', close + 2)
        if (end === -1) throw new ContentError(file, line, 'A link is missing its closing ")".')
        const href = src.slice(close + 2, end).trim()
        if (!URL_OK.test(href))
          throw new ContentError(file, line, `Link address "${href}" must start with https://, http://, mailto: or /.`)
        if (base.href) throw new ContentError(file, line, 'A link cannot sit inside another link.')
        const text = src.slice(i + 1, close)
        if (!text.trim()) throw new ContentError(file, line, 'A link needs text between the square brackets.')
        push()
        runs.push(...parseInline(text, file, line, { bold, italic, href }))
        i = end + 1
      } else {
        buf += c
        i += 1
      }
    } else {
      buf += c
      i += 1
    }
  }
  if (bold !== !!base.bold) throw new ContentError(file, line, 'Bold text opened with ** is never closed.')
  if (italic !== !!base.italic) throw new ContentError(file, line, 'Italic text opened with * is never closed.')
  push()
  return merge(runs)
}

function findClose(src, open) {
  for (let j = open + 1; j < src.length; j++) {
    if (src[j] === '\\') j++
    else if (src[j] === ']') return j
    else if (src[j] === '[') return -1
  }
  return -1
}

function run(text, bold, italic, href) {
  const r = { text }
  if (bold) r.bold = true
  if (italic) r.italic = true
  if (href) r.href = href
  return r
}

function merge(runs) {
  const out = []
  for (const r of runs) {
    const last = out[out.length - 1]
    if (last && last.bold === r.bold && last.italic === r.italic && last.href === r.href) last.text += r.text
    else out.push({ ...r })
  }
  return out
}

const plain = (runs) => runs.map((r) => r.text).join('')

function plainOnly(src, file, line, what) {
  const runs = parseInline(src, file, line)
  if (runs.some((r) => r.bold || r.italic || r.href))
    throw new ContentError(file, line, `${what} must be plain text, without bold, italic or links.`)
  return plain(runs).trim()
}

/** Every banned word or dash in a file, each with its line. */
export function bannedProblems(source, file) {
  const problems = []
  source.split('\n').forEach((text, i) => {
    for (const b of BANNED) {
      b.re.lastIndex = 0
      if (b.re.test(text)) problems.push(new ContentError(file, i + 1, `Contains ${b.what}.`))
    }
  })
  return problems
}

function parseFrontmatter(lines, file) {
  if (lines[0] !== '---') throw new ContentError(file, 1, 'The file must start with a "---" frontmatter line.')
  const data = {}
  let i = 1
  for (; i < lines.length && lines[i] !== '---'; i++) {
    const text = lines[i]
    if (!text.trim()) continue
    const m = /^([a-z]+):\s*(.*)$/.exec(text)
    if (!m) throw new ContentError(file, i + 1, `Frontmatter lines are "key: value"; got "${text}".`)
    const [, key, raw] = m
    if (!FRONTMATTER_KEYS.includes(key))
      throw new ContentError(file, i + 1, `Unknown frontmatter key "${key}". Allowed: ${FRONTMATTER_KEYS.join(', ')}.`)
    if (key in data) throw new ContentError(file, i + 1, `Frontmatter key "${key}" appears twice.`)
    let value = raw.trim()
    if (value.length >= 2 && /^(['"]).*\1$/.test(value)) value = value.slice(1, -1).trim()
    if (!value) throw new ContentError(file, i + 1, `Frontmatter key "${key}" is empty.`)
    data[key] = { value, line: i + 1 }
  }
  if (i >= lines.length) throw new ContentError(file, 1, 'The frontmatter is never closed with "---".')
  for (const key of FRONTMATTER_KEYS)
    if (!(key in data)) throw new ContentError(file, i + 1, `Frontmatter is missing the "${key}" key.`)
  if (!/^\d+$/.test(data.order.value) || Number(data.order.value) < 1)
    throw new ContentError(file, data.order.line, `"order" must be a whole number from 1; got "${data.order.value}".`)
  if (!SLUG.test(data.slug.value))
    throw new ContentError(file, data.slug.line, `"slug" must be lower case kebab case; got "${data.slug.value}".`)
  return {
    meta: {
      title: plainOnly(data.title.value, file, data.title.line, 'The module title'),
      slug: data.slug.value,
      order: Number(data.order.value),
      summary: plainOnly(data.summary.value, file, data.summary.line, 'The module summary'),
    },
    bodyStart: i + 1,
  }
}

const BULLET = /^- (.*)$/
const NUMBERED = /^(\d+)\. (.*)$/
const OPEN_BLOCK = /^:::(\S*)(?:\s+(.*))?$/

/** One module file into { slug, title, order, summary, lessons }. Throws ContentError on the first problem. */
export function parseModule(source, file) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const { meta, bodyStart } = parseFrontmatter(lines, file)

  const lessons = []
  let lesson = null // { title, slug, line, summary, blocks, summaryOpen }
  let asset = null // open ::: block
  let para = null // { lines: [], line }
  let list = null // { ordered, start, items, line, afterItem }
  let table = null // { rows: [[cells, line]], line }

  const target = () => (asset ? asset.body : lesson.blocks)

  const flushPara = () => {
    if (!para) return
    // Inside a ::: block every line is kept (templates are laid out line by line); elsewhere lines join.
    const parts = para.lines.map((l, k) => parseInline(l, file, para.line + k))
    const sep = { text: asset ? '\n' : ' ' }
    target().push({ type: 'paragraph', text: merge(parts.flatMap((p, k) => (k ? [sep, ...p] : p))) })
    para = null
  }
  const flushList = () => {
    if (!list) return
    const block = { type: 'list', ordered: list.ordered, items: list.items }
    if (list.ordered && list.start !== 1) block.start = list.start
    target().push(block)
    list = null
  }
  const flushTable = () => {
    if (!table) return
    const [head, sep, ...rest] = table.rows
    if (!sep) throw new ContentError(file, table.line, 'A table needs a header row and a "| --- |" row under it.')
    if (!sep.cells.every((c) => /^:?-{3,}:?$/.test(c.trim())))
      throw new ContentError(file, sep.line, 'The second table row must be the "| --- | --- |" separator.')
    if (sep.cells.length !== head.cells.length)
      throw new ContentError(file, sep.line, 'The separator row has a different number of columns from the header.')
    if (!rest.length) throw new ContentError(file, table.line, 'A table needs at least one row under the header.')
    for (const r of rest)
      if (r.cells.length !== head.cells.length)
        throw new ContentError(
          file,
          r.line,
          `This table row has ${r.cells.length} cells; the header has ${head.cells.length}.`,
        )
    const cell = (r) => r.cells.map((c) => parseInline(c.trim(), file, r.line))
    lesson.blocks.push({ type: 'table', head: cell(head), rows: rest.map(cell) })
    table = null
  }
  const flushAll = () => {
    flushPara()
    flushList()
    flushTable()
  }
  const finishLesson = () => {
    if (!lesson) return
    flushAll()
    const actions = lesson.blocks.filter((b) => b.type === 'asset' && b.kind === 'action')
    if (actions.length === 0)
      throw new ContentError(file, lesson.line, `Lesson "${lesson.title}" has no ":::action" block.`)
    if (actions.length > 1)
      throw new ContentError(file, lesson.line, `Lesson "${lesson.title}" has more than one ":::action" block.`)
    if (lesson.blocks[lesson.blocks.length - 1] !== actions[0])
      throw new ContentError(file, lesson.line, `Lesson "${lesson.title}" must end with its ":::action" block.`)
    const lead = lesson.summary === null ? [] : parseInline(lesson.summary.trim(), file, lesson.summaryLine)
    lessons.push({ slug: lesson.slug, title: lesson.title, lead, blocks: lesson.blocks })
    lesson = null
  }

  for (let i = bodyStart; i < lines.length; i++) {
    const text = lines[i]
    const n = i + 1
    const t = text.trimEnd()

    if (!t.trim()) {
      flushAll()
      if (lesson && lesson.summary !== null) lesson.summaryOpen = false
      continue
    }
    if (/^\s/.test(t))
      throw new ContentError(file, n, 'Indented lines (nested lists, code) are not part of the format.')
    if (/^(```|~~~)/.test(t)) throw new ContentError(file, n, 'Code fences are not part of the format.')
    if (/!\[/.test(t)) throw new ContentError(file, n, 'Images are not part of the format.')
    if (/<\/?[a-zA-Z][^>]*>/.test(t)) throw new ContentError(file, n, 'HTML is not part of the format.')
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(t))
      throw new ContentError(file, n, 'Horizontal rules are not part of the format.')
    if (/^[*+] /.test(t)) throw new ContentError(file, n, 'Bullets start with "- ", not "* " or "+ ".')

    // H1: a new lesson.
    if (/^#(\s|$)/.test(t)) {
      if (asset)
        throw new ContentError(
          file,
          n,
          `A lesson title (# ) sits inside the ":::${asset.kind}" block opened on line ${asset.line}; close it with ":::" first.`,
        )
      finishLesson()
      const title = plainOnly(t.replace(/^#\s*/, ''), file, n, 'A lesson title')
      if (!title) throw new ContentError(file, n, 'A lesson title is empty.')
      const slug = slugify(title)
      if (!slug) throw new ContentError(file, n, `Lesson title "${title}" gives an empty slug.`)
      const dup = lessons.find((l) => l.slug === slug)
      if (dup) throw new ContentError(file, n, `Two lessons in this module have the slug "${slug}" ("${dup.title}").`)
      lesson = { title, slug, line: n, summary: null, blocks: [], summaryOpen: true }
      continue
    }
    if (!lesson)
      throw new ContentError(file, n, 'Text before the first lesson title (# ). Every lesson starts with "# ".')

    if (/^#{4,}\s/.test(t)) throw new ContentError(file, n, 'Only ## and ### subheads are part of the format.')
    if (/^#+[^#\s]/.test(t)) throw new ContentError(file, n, 'A heading needs a space after the # signs.')

    // ::: blocks.
    const open = OPEN_BLOCK.exec(t)
    if (open) {
      const [, kind, rawTitle] = open
      if (!kind) {
        if (!asset) throw new ContentError(file, n, 'A closing ":::" without an open block.')
        flushPara()
        flushList()
        if (!asset.body.length) throw new ContentError(file, asset.line, `The ":::${asset.kind}" block is empty.`)
        if (asset.kind === 'checklist' && !asset.body.some((b) => b.type === 'list'))
          throw new ContentError(file, asset.line, 'A checklist needs at least one "- " item.')
        lesson.blocks.push({ type: 'asset', kind: asset.kind, title: asset.title, body: asset.body })
        asset = null
        continue
      }
      if (asset)
        throw new ContentError(
          file,
          n,
          `Blocks cannot be nested: ":::${asset.kind}" from line ${asset.line} is still open.`,
        )
      if (!ASSET_KINDS.includes(kind))
        throw new ContentError(file, n, `Unknown block kind "${kind}". Allowed: ${ASSET_KINDS.join(', ')}.`)
      const title = plainOnly(rawTitle ?? '', file, n, 'A block title')
      if (!title) throw new ContentError(file, n, `The ":::${kind}" block needs a title on the same line.`)
      flushAll()
      asset = { kind, title, line: n, body: [] }
      lesson.summaryOpen = false
      continue
    }

    if (/^#{2,3}\s/.test(t)) {
      if (asset) throw new ContentError(file, n, `Subheads are not allowed inside the ":::${asset.kind}" block.`)
      flushAll()
      const level = t.startsWith('###') ? 3 : 2
      const heading = t.replace(/^#+\s*/, '')
      if (!heading) throw new ContentError(file, n, 'A subhead is empty.')
      lesson.blocks.push({ type: 'heading', level, text: parseInline(heading, file, n) })
      lesson.summaryOpen = false
      continue
    }

    if (t.startsWith('>')) {
      if (asset) throw new ContentError(file, n, `Quotes are not allowed inside the ":::${asset.kind}" block.`)
      if (!lesson.summaryOpen || lesson.blocks.length || para || list || table)
        throw new ContentError(file, n, 'A "> " quote is only allowed as the summary directly under a lesson title.')
      const piece = t.replace(/^>\s?/, '')
      lesson.summary = lesson.summary === null ? piece : `${lesson.summary} ${piece}`
      lesson.summaryLine = lesson.summaryLine ?? n
      continue
    }
    lesson.summaryOpen = false

    if (t.startsWith('|')) {
      if (asset) throw new ContentError(file, n, `Tables are not allowed inside the ":::${asset.kind}" block.`)
      if (!t.endsWith('|') || t.length < 2) throw new ContentError(file, n, 'Table rows start and end with "|".')
      flushPara()
      flushList()
      const cells = splitCells(t.slice(1, -1))
      if (!table) table = { line: n, rows: [] }
      table.rows.push({ cells, line: n })
      continue
    }
    if (table) throw new ContentError(file, n, 'Put a blank line after a table.')

    const bullet = BULLET.exec(t)
    const numbered = NUMBERED.exec(t)
    if (bullet || numbered) {
      flushPara()
      const ordered = !!numbered
      const body = (bullet ? bullet[1] : numbered[2]).trim()
      if (!body) throw new ContentError(file, n, 'A list item is empty.')
      if (list && list.ordered !== ordered) flushList()
      if (!list) list = { ordered, start: ordered ? Number(numbered[1]) : 1, items: [], line: n }
      list.items.push(parseInline(body, file, n))
      continue
    }
    if (list)
      throw new ContentError(
        file,
        n,
        'This line follows a list item without a blank line. Put a blank line between a list and a paragraph.',
      )

    if (!para) para = { lines: [], line: n }
    para.lines.push(t.trim())
  }

  if (asset) throw new ContentError(file, asset.line, `The ":::${asset.kind}" block is never closed with ":::".`)
  finishLesson()
  if (!lessons.length) throw new ContentError(file, bodyStart + 1, 'The module has no lessons (# titles).')

  return {
    ...meta,
    lessons: lessons.map((l) => ({
      slug: l.slug,
      key: `${meta.slug}/${l.slug}`,
      title: l.title,
      summary: plain(l.lead),
      lead: l.lead,
      blocks: l.blocks,
    })),
  }
}

function splitCells(inner) {
  const cells = []
  let cur = ''
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '\\' && inner[i + 1] === '|') {
      cur += '\\|'
      i++
    } else if (inner[i] === '|') {
      cells.push(cur)
      cur = ''
    } else cur += inner[i]
  }
  cells.push(cur)
  return cells
}

/**
 * Every module file in a folder. Collects all problems (every file is checked) and returns them with
 * the modules that passed.
 */
export function buildModules(dir) {
  const errors = []
  const modules = []
  // A missing folder is an error, not zero modules: a build must never ship an empty member area.
  if (!fs.existsSync(dir))
    return {
      modules: [],
      errors: [new ContentError(path.relative(process.cwd(), dir) || dir, 1, 'The modules folder is missing.')],
    }
  const names = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
  for (const name of names) {
    const full = path.join(dir, name)
    const shown = path.relative(process.cwd(), full) || name
    const source = fs.readFileSync(full, 'utf8').replace(/\r\n?/g, '\n')
    const banned = bannedProblems(source, shown)
    errors.push(...banned)
    let mod
    try {
      mod = parseModule(source, shown)
    } catch (err) {
      if (!(err instanceof ContentError)) throw err
      errors.push(err)
      continue
    }
    const m = FILE_NAME.exec(name)
    if (!m) {
      errors.push(new ContentError(shown, 1, 'File names are "NN-slug.md" (two digit order, then the slug).'))
      continue
    }
    if (Number(m[1]) !== mod.order)
      errors.push(new ContentError(shown, 1, `The file name says order ${m[1]} but the frontmatter says ${mod.order}.`))
    else if (m[2] !== mod.slug)
      errors.push(
        new ContentError(shown, 1, `The file name says slug "${m[2]}" but the frontmatter says "${mod.slug}".`),
      )
    else if (!banned.length) modules.push({ ...mod, file: name })
  }
  for (const a of modules) {
    const sameSlug = modules.find((b) => b !== a && b.slug === a.slug)
    if (sameSlug && a.file < sameSlug.file)
      errors.push(new ContentError(a.file, 1, `Module slug "${a.slug}" is also used by ${sameSlug.file}.`))
    const sameOrder = modules.find((b) => b !== a && b.order === a.order)
    if (sameOrder && a.file < sameOrder.file)
      errors.push(new ContentError(a.file, 1, `Module order ${a.order} is also used by ${sameOrder.file}.`))
  }
  const clashing = new Set(
    modules.filter((a) => modules.some((b) => b !== a && (b.slug === a.slug || b.order === a.order))),
  )
  return {
    modules: modules.filter((m) => !clashing.has(m)).sort((a, b) => a.order - b.order),
    errors,
  }
}

/** The TypeScript file the app imports. */
export function renderGenerated(modules) {
  const out = modules.map(({ file: _file, ...m }) => m)
  return [
    '// Generated by apps/web/scripts/build-modules.mjs from apps/web/content/modules. Do not edit by hand.',
    '// Regenerate with: pnpm --filter @mde/web modules:build',
    "import type { ModuleContent } from './types'",
    '',
    `export const MODULE_CONTENT: readonly ModuleContent[] = ${JSON.stringify(out, null, 2)}`,
    '',
  ].join('\n')
}

function main() {
  const dir = path.resolve(process.env.MODULES_DIR ?? DEFAULT_DIR)
  const outFile = path.resolve(process.env.MODULES_OUT ?? DEFAULT_OUT)
  const { modules, errors } = buildModules(dir)
  if (errors.length) {
    console.error(`Module content has ${errors.length} problem${errors.length === 1 ? '' : 's'}:`)
    for (const e of errors) console.error(`  ${e.message}`)
    console.error('Fix the content to match the format in the module content spec. Nothing was written.')
    process.exit(1)
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, renderGenerated(modules))
  const lessons = modules.reduce((s, m) => s + m.lessons.length, 0)
  console.log(`Wrote ${modules.length} modules, ${lessons} lessons to ${path.relative(process.cwd(), outFile)}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main()
