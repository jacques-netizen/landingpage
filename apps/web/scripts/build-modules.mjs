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
/** Version 2 data blocks (CONTENT-V2.md, owner 2026-12-07): every line is "key: value", "- item" or blank. */
export const DATA_KINDS = ['diagram', 'chat', 'profile', 'script', 'chart', 'quiz', 'recall']
/** Blocks whose answers a member saves; each gets a stable slug from its title. */
export const ANSWER_KINDS = ['template', 'checklist', 'worksheet']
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
  const blanks = base.blanks // a counter { n } when square brackets are template blanks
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
      let close = findClose(src, i)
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
      } else if (blanks) {
        // A template blank: "[your niche]" becomes a numbered field the member fills in. Brackets inside
        // a blank ("[how you help [who] with [what]]") stay part of that one blank's words.
        close = findMatching(src, i)
        if (close === -1) throw new ContentError(file, line, 'A "[" blank in a template is never closed with "]".')
        const label = src
          .slice(i + 1, close)
          .replace(/\\(.)/g, '$1')
          .trim()
        if (!label) throw new ContentError(file, line, 'A template blank needs words between the square brackets.')
        push()
        const r = run(label, bold, italic, base.href)
        r.blank = blanks.n++
        runs.push(r)
        i = close + 1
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

function findMatching(src, open) {
  let depth = 0
  for (let j = open; j < src.length; j++) {
    if (src[j] === '\\') j++
    else if (src[j] === '[') depth++
    else if (src[j] === ']' && --depth === 0) return j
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
    if (
      last &&
      last.blank === undefined &&
      r.blank === undefined &&
      last.bold === r.bold &&
      last.italic === r.italic &&
      last.href === r.href
    )
      last.text += r.text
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

// ---------- Version 2 data blocks ----------

const DATA_LINE = /^([a-z][a-z-]*):(?:\s+(.*))?$/
const SHAPES = ['flow', 'cycle', 'stack', 'funnel', 'timeline', 'compare']
const SHAPE_ITEMS = { flow: [2, 6], cycle: [3, 6], stack: [2, 6], funnel: [2, 5], timeline: [2, 6], compare: [2, 6] }
const PLATFORMS = ['instagram', 'linkedin', 'tiktok']
const CHARTS = ['retention', 'bars']
const SCRIPT_PARTS = ['hook', 'body', 'cta']

/** Text inside a data block: plain, no bold, italic, links or code. */
function dataText(value, file, line, what) {
  const v = (value ?? '').trim()
  if (!v) throw new ContentError(file, line, `${what} is empty.`)
  if (/[*`]|\]\(/.test(v))
    throw new ContentError(file, line, `${what} must be plain text: data blocks take no bold, italic, links or code.`)
  return v
}

/** Splits "a :: b :: c" into trimmed fields. */
function fields(text) {
  return text.split(/ ::(?= |$)/).map((f) => f.trim())
}

/**
 * The lines of a data block into entries: { key, value, n } for "key: value" and { item, n } for "- item".
 * Anything else stops the build.
 */
function dataEntries(kind, raw, file) {
  return raw.map(({ text, n }) => {
    const bullet = BULLET.exec(text)
    if (bullet) {
      if (!bullet[1].trim()) throw new ContentError(file, n, 'A list item is empty.')
      return { item: bullet[1].trim(), n }
    }
    const kv = DATA_LINE.exec(text)
    if (!kv)
      throw new ContentError(
        file,
        n,
        `Inside a ":::${kind}" block every line is "key: value", a "- " item or blank; got "${text}".`,
      )
    return { key: kv[1], value: (kv[2] ?? '').trim(), n }
  })
}

/** Keys that may appear once each; checks allowed and required keys. Returns { key: { value, n } }. */
function singleKeys(kind, entries, file, openLine, allowed, required) {
  const out = {}
  for (const e of entries) {
    if (!('key' in e)) continue
    if (!allowed.includes(e.key))
      throw new ContentError(
        file,
        e.n,
        `Unknown key "${e.key}" in a ":::${kind}" block. Allowed: ${allowed.join(', ')}.`,
      )
    if (e.key in out) throw new ContentError(file, e.n, `The key "${e.key}" appears twice in this ":::${kind}" block.`)
    if (!e.value) throw new ContentError(file, e.n, `The key "${e.key}" is empty.`)
    out[e.key] = e
  }
  for (const k of required)
    if (!(k in out)) throw new ContentError(file, openLine, `The ":::${kind}" block is missing the "${k}" key.`)
  return out
}

function noItems(kind, entries, file) {
  const item = entries.find((e) => 'item' in e)
  if (item) throw new ContentError(file, item.n, `A ":::${kind}" block takes no "- " items.`)
}

function parseDiagram(title, entries, file, openLine) {
  const keys = singleKeys('diagram', entries, file, openLine, ['type', 'note', 'left', 'right'], ['type'])
  const shape = keys.type.value
  if (!SHAPES.includes(shape))
    throw new ContentError(file, keys.type.n, `Diagram type "${shape}" is unknown. Allowed: ${SHAPES.join(', ')}.`)
  const items = entries.filter((e) => 'item' in e)
  const [min, max] = SHAPE_ITEMS[shape]
  if (items.length < min || items.length > max)
    throw new ContentError(
      file,
      openLine,
      `A ${shape} diagram needs ${min} to ${max} "- " ${shape === 'compare' ? 'rows' : 'items'}; it has ${items.length}.`,
    )
  const block = { type: 'diagram', title, shape }
  if (shape === 'compare') {
    if (!keys.left) throw new ContentError(file, openLine, 'A compare diagram needs a "left: Heading" line.')
    if (!keys.right) throw new ContentError(file, openLine, 'A compare diagram needs a "right: Heading" line.')
    block.left = dataText(keys.left.value, file, keys.left.n, 'The left heading')
    block.right = dataText(keys.right.value, file, keys.right.n, 'The right heading')
    block.rows = items.map((e) => {
      const f = fields(e.item)
      if (f.length !== 2)
        throw new ContentError(
          file,
          e.n,
          `A compare row is "- left text :: right text"; this one has ${f.length} parts.`,
        )
      return { left: dataText(f[0], file, e.n, 'The left cell'), right: dataText(f[1], file, e.n, 'The right cell') }
    })
  } else {
    for (const k of ['left', 'right'])
      if (keys[k]) throw new ContentError(file, keys[k].n, `"${k}" is only for compare diagrams.`)
    const most = shape === 'timeline' ? 3 : 2
    block.items = items.map((e) => {
      const f = fields(e.item)
      if (f.length > most)
        throw new ContentError(
          file,
          e.n,
          shape === 'timeline'
            ? 'A timeline item is "- Label :: caption :: weight" at most.'
            : `A ${shape} item is "- Label" or "- Label :: caption"; this one has ${f.length} parts.`,
        )
      const item = { label: dataText(f[0], file, e.n, 'The item label') }
      if (f.length > 1 && f[1] !== '') item.caption = dataText(f[1], file, e.n, 'The item caption')
      if (f.length > 2) {
        if (!/^[1-9]\d*$/.test(f[2]))
          throw new ContentError(file, e.n, `A timeline weight is a whole number from 1; got "${f[2]}".`)
        item.weight = Number(f[2])
      }
      return item
    })
  }
  if (keys.note) block.note = dataText(keys.note.value, file, keys.note.n, 'The note')
  return block
}

function parseChat(title, entries, file, openLine) {
  noItems('chat', entries, file)
  const messages = []
  for (const e of entries) {
    if (!['them', 'you', 'ai', 'note'].includes(e.key))
      throw new ContentError(file, e.n, `Unknown key "${e.key}" in a ":::chat" block. Allowed: them, you, ai, note.`)
    const text = dataText(e.value, file, e.n, `The "${e.key}" line`)
    if (e.key === 'note') {
      const last = messages[messages.length - 1]
      if (!last) throw new ContentError(file, e.n, 'A chat "note:" must follow a "them:", "you:" or "ai:" line.')
      if (last.note) throw new ContentError(file, e.n, 'A chat message can have only one "note:" under it.')
      last.note = text
    } else messages.push({ from: e.key, text })
  }
  if (messages.length < 2)
    throw new ContentError(file, openLine, 'A chat needs at least two "them:", "you:" or "ai:" lines.')
  if (entries.length > 12)
    throw new ContentError(file, openLine, `A chat has at most twelve lines; it has ${entries.length}.`)
  return { type: 'chat', title, messages }
}

function parseProfile(title, entries, file, openLine) {
  noItems('profile', entries, file)
  const keys = singleKeys(
    'profile',
    entries,
    file,
    openLine,
    ['platform', 'name', 'handle', 'bio', 'link', 'stats', 'highlights', 'callout'],
    ['platform', 'name', 'handle', 'bio'],
  )
  const platform = keys.platform.value
  if (!PLATFORMS.includes(platform))
    throw new ContentError(
      file,
      keys.platform.n,
      `Platform "${platform}" is unknown. Allowed: ${PLATFORMS.join(', ')}.`,
    )
  const handle = dataText(keys.handle.value, file, keys.handle.n, 'The handle')
  if (handle.startsWith('@')) throw new ContentError(file, keys.handle.n, 'Write the handle without the "@".')
  if (/\s/.test(handle)) throw new ContentError(file, keys.handle.n, 'A handle has no spaces.')
  const split = (k, sep, most, what) => {
    const parts = dataText(keys[k].value, file, keys[k].n, what)
      .split(sep)
      .map((p) => p.trim())
    if (parts.some((p) => !p)) throw new ContentError(file, keys[k].n, `${what} has an empty part.`)
    if (parts.length > most) throw new ContentError(file, keys[k].n, `${what} has at most ${most} parts.`)
    return parts
  }
  const block = {
    type: 'profile',
    title,
    platform,
    name: dataText(keys.name.value, file, keys.name.n, 'The name'),
    handle,
    bio: split('bio', ' / ', 4, 'The bio'),
  }
  if (keys.link) {
    const link = dataText(keys.link.value, file, keys.link.n, 'The link')
    if (/\s/.test(link)) throw new ContentError(file, keys.link.n, 'A profile link has no spaces.')
    block.link = link
  }
  if (keys.stats)
    block.stats = split('stats', ' / ', 4, 'The stats').map((p) => {
      const m = /^(\S+)\s+(.+)$/.exec(p)
      if (!m)
        throw new ContentError(file, keys.stats.n, `A stat is a number then a word, like "1,204 posts"; got "${p}".`)
      return { value: m[1], label: m[2] }
    })
  if (keys.highlights) block.highlights = split('highlights', ',', 6, 'The highlights')
  if (keys.callout) block.callout = dataText(keys.callout.value, file, keys.callout.n, 'The callout')
  return block
}

function parseScript(title, entries, file, openLine) {
  noItems('script', entries, file)
  const lines = []
  let above = null // the line or sub-line directly above, for "note:"
  let caption
  for (const e of entries) {
    const what = `The "${e.key}" line`
    const m = /^(hook|body|cta)(?:-(visual|text))?$/.exec(e.key)
    if (e.key === 'caption') {
      if (caption !== undefined) throw new ContentError(file, e.n, 'A script has only one "caption:".')
      caption = dataText(e.value, file, e.n, 'The caption')
    } else if (e.key === 'note') {
      // A note belongs to the line directly above it, whatever kind that line is.
      if (!above) throw new ContentError(file, e.n, 'A script "note:" must come right under a line of the script.')
      if (above.note) throw new ContentError(file, e.n, 'A script line can have only one "note:" under it.')
      above.note = dataText(e.value, file, e.n, what)
    } else if (!m) {
      throw new ContentError(
        file,
        e.n,
        `Unknown key "${e.key}" in a ":::script" block. Allowed: hook, body, cta, each with -visual and -text, note and caption.`,
      )
    } else if (m[2]) {
      const last = lines[lines.length - 1]
      if (!last || last.part !== m[1])
        throw new ContentError(file, e.n, `"${e.key}:" must come under a "${m[1]}:" line.`)
      const sub = { kind: m[2] === 'visual' ? 'visual' : 'onScreen', text: dataText(e.value, file, e.n, what) }
      last.subs = [...(last.subs ?? []), sub]
      above = sub
    } else {
      const last = lines[lines.length - 1]
      if (last && SCRIPT_PARTS.indexOf(m[1]) < SCRIPT_PARTS.indexOf(last.part))
        throw new ContentError(
          file,
          e.n,
          `Script parts go in order: hook, then body, then cta. "${m[1]}:" comes too late.`,
        )
      const line = { part: m[1], text: dataText(e.value, file, e.n, what) }
      lines.push(line)
      above = line
    }
  }
  for (const part of SCRIPT_PARTS)
    if (!lines.some((l) => l.part === part))
      throw new ContentError(file, openLine, `A script needs at least one "${part}:" line.`)
  const block = { type: 'script', title, lines }
  if (caption !== undefined) block.caption = caption
  return block
}

function parseChart(title, entries, file, openLine) {
  noItems('chart', entries, file)
  const keys = singleKeys(
    'chart',
    entries,
    file,
    openLine,
    ['type', 'points', 'labels', 'mark', 'note'],
    ['type', 'points', 'labels'],
  )
  const shape = keys.type.value
  if (!CHARTS.includes(shape))
    throw new ContentError(file, keys.type.n, `Chart type "${shape}" is unknown. Allowed: ${CHARTS.join(', ')}.`)
  const points = keys.points.value.split(',').map((p) => p.trim())
  for (const p of points)
    if (!/^\d+(\.\d+)?$/.test(p))
      throw new ContentError(file, keys.points.n, `Chart points are numbers separated by commas; "${p}" is not.`)
  const values = points.map(Number)
  if (shape === 'retention' && values.some((v) => v > 100))
    throw new ContentError(file, keys.points.n, 'Retention points are percentages from 0 to 100.')
  if (shape === 'bars' && values.every((v) => v === 0))
    throw new ContentError(file, keys.points.n, 'A bar chart needs at least one point above 0.')
  const labels = dataText(keys.labels.value, file, keys.labels.n, 'The labels')
    .split(',')
    .map((l) => l.trim())
  if (labels.some((l) => !l)) throw new ContentError(file, keys.labels.n, 'A chart label is empty.')
  if (values.length < 3 || values.length > 12)
    throw new ContentError(file, keys.points.n, `A chart has 3 to 12 points; this one has ${values.length}.`)
  if (labels.length !== values.length)
    throw new ContentError(
      file,
      keys.labels.n,
      `A chart needs one label per point: ${values.length} points but ${labels.length} labels.`,
    )
  if (new Set(labels).size !== labels.length) throw new ContentError(file, keys.labels.n, 'Chart labels must differ.')
  const block = { type: 'chart', title, shape, points: values, labels }
  if (keys.mark) {
    const f = fields(keys.mark.value)
    if (f.length !== 2) throw new ContentError(file, keys.mark.n, 'A chart mark is "mark: label :: caption".')
    const index = labels.indexOf(f[0])
    if (index === -1)
      throw new ContentError(file, keys.mark.n, `The mark "${f[0]}" is not one of the labels (${labels.join(', ')}).`)
    block.mark = { label: f[0], index, caption: dataText(f[1], file, keys.mark.n, 'The mark caption') }
  }
  if (keys.note) block.note = dataText(keys.note.value, file, keys.note.n, 'The note')
  return block
}

function parseQuiz(title, entries, file, openLine) {
  const keys = singleKeys('quiz', entries, file, openLine, ['q', 'why'], ['q', 'why'])
  const items = entries.filter((e) => 'item' in e)
  if (items.length < 2 || items.length > 4)
    throw new ContentError(file, openLine, `A quiz has 2 to 4 options; this one has ${items.length}.`)
  let answer = -1
  const options = items.map((e, i) => {
    let text = e.item
    if (text.startsWith('* ')) {
      if (answer !== -1) throw new ContentError(file, e.n, 'Only one quiz option may start with "* ".')
      answer = i
      text = text.slice(2)
    }
    return dataText(text, file, e.n, 'A quiz option')
  })
  if (answer === -1) throw new ContentError(file, openLine, 'Mark the right quiz option by starting it with "* ".')
  return {
    type: 'quiz',
    title,
    question: dataText(keys.q.value, file, keys.q.n, 'The question'),
    options,
    answer,
    why: dataText(keys.why.value, file, keys.why.n, 'The "why"'),
  }
}

function parseRecall(title, entries, file, openLine) {
  noItems('recall', entries, file)
  const keys = singleKeys('recall', entries, file, openLine, ['from', 'empty', 'questions'], ['from', 'empty'])
  const from = keys.from.value
  const parts = from.split('/')
  if (parts.length !== 3 || !parts.every((p) => SLUG.test(p)))
    throw new ContentError(file, keys.from.n, `"from" is "module-slug/lesson-slug/worksheet-slug"; got "${from}".`)
  const block = {
    type: 'recall',
    title,
    from,
    empty: dataText(keys.empty.value, file, keys.empty.n, 'The empty text'),
  }
  if (keys.questions) {
    const nums = keys.questions.value.split(',').map((q) => q.trim())
    for (const q of nums)
      if (!/^[1-9]\d*$/.test(q))
        throw new ContentError(
          file,
          keys.questions.n,
          `"questions" are question numbers from 1, like "1, 3, 7"; got "${q}".`,
        )
    const list = nums.map(Number)
    if (new Set(list).size !== list.length)
      throw new ContentError(file, keys.questions.n, 'A question number appears twice in "questions".')
    // Stored 0-based, like the saved answer fields.
    block.questions = list.map((q) => q - 1)
  }
  return block
}

const DATA_PARSERS = {
  diagram: parseDiagram,
  chat: parseChat,
  profile: parseProfile,
  script: parseScript,
  chart: parseChart,
  quiz: parseQuiz,
  recall: parseRecall,
}

const BULLET = /^- (.*)$/
const NUMBERED = /^(\d+)\. (.*)$/
const OPEN_BLOCK = /^:::(\S*)(?:\s+(.*))?$/

/**
 * How many answers a saved block holds: a worksheet's questions (its numbered items, or its bullets when
 * it has no numbered list), a checklist's bullet items, a template's blanks. Same rule as the reader.
 */
export function answerFieldCount(block) {
  const lists = block.body.filter((b) => b.type === 'list')
  if (block.kind === 'worksheet') {
    const numbered = lists.filter((l) => l.ordered)
    return (numbered.length ? numbered : lists).reduce((s, l) => s + l.items.length, 0)
  }
  if (block.kind === 'checklist') return lists.filter((l) => !l.ordered).reduce((s, l) => s + l.items.length, 0)
  const runs = block.body.flatMap((b) => (b.type === 'paragraph' ? [b.text] : b.items)).flat()
  return runs.filter((r) => r.blank !== undefined).length
}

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
  const refs = [] // recall blocks, checked against every module's worksheets by buildModules

  const target = () => (asset ? asset.body : lesson.blocks)
  // Inline text; inside a template, square brackets are numbered blanks.
  const inl = (src, n) => parseInline(src, file, n, asset?.kind === 'template' ? { blanks: asset.blanks } : {})

  const flushPara = () => {
    if (!para) return
    // Inside a ::: block every line is kept (templates are laid out line by line); elsewhere lines join.
    const parts = para.lines.map((l, k) => inl(l, para.line + k))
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
    const quizzes = lesson.blocks.filter((b) => b.type === 'quiz')
    if (quizzes.length > 3)
      throw new ContentError(
        file,
        lesson.line,
        `Lesson "${lesson.title}" has ${quizzes.length} quizzes; the most is three.`,
      )
    if (quizzes.length) {
      const first = lesson.blocks.indexOf(quizzes[0])
      const stray = lesson.blocks.slice(first, -1).find((b) => b.type !== 'quiz')
      if (stray)
        throw new ContentError(
          file,
          lesson.quizLines[0],
          `Quizzes go just before the ":::action" block, with nothing else between them and it.`,
        )
    }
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
      lesson = { title, slug, line: n, summary: null, blocks: [], summaryOpen: true, slugs: new Map(), quizLines: [] }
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
        if (asset.data) {
          if (!asset.raw.length) throw new ContentError(file, asset.line, `The ":::${asset.kind}" block is empty.`)
          const block = DATA_PARSERS[asset.kind](
            asset.title,
            dataEntries(asset.kind, asset.raw, file),
            file,
            asset.line,
          )
          if (block.type === 'recall') refs.push({ from: block.from, line: asset.line, questions: block.questions })
          if (block.type === 'quiz') lesson.quizLines.push(asset.line)
          lesson.blocks.push(block)
          asset = null
          continue
        }
        flushPara()
        flushList()
        if (!asset.body.length) throw new ContentError(file, asset.line, `The ":::${asset.kind}" block is empty.`)
        if (asset.kind === 'checklist' && !asset.body.some((b) => b.type === 'list'))
          throw new ContentError(file, asset.line, 'A checklist needs at least one "- " item.')
        const block = { type: 'asset', kind: asset.kind, title: asset.title, body: asset.body }
        if (ANSWER_KINDS.includes(asset.kind)) {
          const slug = slugify(asset.title)
          if (!slug) throw new ContentError(file, asset.line, `Block title "${asset.title}" gives an empty slug.`)
          const dup = lesson.slugs.get(slug)
          if (dup)
            throw new ContentError(
              file,
              asset.line,
              `Two saved blocks in lesson "${lesson.title}" have the slug "${slug}" (the other is on line ${dup}). Give them different titles.`,
            )
          lesson.slugs.set(slug, asset.line)
          block.slug = slug
          block.fields = answerFieldCount(block)
          if (asset.kind === 'worksheet' && block.fields === 0)
            throw new ContentError(file, asset.line, 'A worksheet needs at least one numbered question.')
        }
        lesson.blocks.push(block)
        asset = null
        continue
      }
      if (asset)
        throw new ContentError(
          file,
          n,
          `Blocks cannot be nested: ":::${asset.kind}" from line ${asset.line} is still open.`,
        )
      if (!ASSET_KINDS.includes(kind) && !DATA_KINDS.includes(kind))
        throw new ContentError(
          file,
          n,
          `Unknown block kind "${kind}". Allowed: ${[...ASSET_KINDS, ...DATA_KINDS].join(', ')}.`,
        )
      const title = plainOnly(rawTitle ?? '', file, n, 'A block title')
      if (!title) throw new ContentError(file, n, `The ":::${kind}" block needs a title on the same line.`)
      flushAll()
      asset = DATA_KINDS.includes(kind)
        ? { kind, title, line: n, data: true, raw: [] }
        : { kind, title, line: n, body: [], blanks: { n: 0 } }
      lesson.summaryOpen = false
      continue
    }

    // Inside a data block every line is collected and read when the block closes.
    if (asset?.data) {
      asset.raw.push({ text: t, n })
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
      list.items.push(inl(body, n))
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
    refs,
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
    else if (!banned.length) modules.push({ ...mod, file: name, shown })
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
  // Every recall must point at a worksheet that exists in some module of this build.
  const worksheets = new Map(
    modules.flatMap((m) =>
      m.lessons.flatMap((l) =>
        l.blocks
          .filter((b) => b.type === 'asset' && b.kind === 'worksheet')
          .map((b) => [`${l.key}/${b.slug}`, b.fields]),
      ),
    ),
  )
  const broken = new Set()
  for (const m of modules)
    for (const r of m.refs) {
      const count = worksheets.get(r.from)
      if (count === undefined) {
        errors.push(new ContentError(m.shown, r.line, `The recall "from: ${r.from}" does not point at a worksheet.`))
        broken.add(m)
      } else if (r.questions?.some((q) => q >= count)) {
        errors.push(
          new ContentError(
            m.shown,
            r.line,
            `The recall asks for a question past the last one; that worksheet has ${count}.`,
          ),
        )
        broken.add(m)
      }
    }
  return {
    modules: modules.filter((m) => !clashing.has(m) && !broken.has(m)).sort((a, b) => a.order - b.order),
    errors,
  }
}

/** The TypeScript file the app imports. */
export function renderGenerated(modules) {
  const out = modules.map(({ file: _file, shown: _shown, refs: _refs, ...m }) => m)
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
