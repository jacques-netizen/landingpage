// The shape of the member modules, as scripts/build-modules.mjs writes them. No HTML anywhere: text
// is a list of runs, each plain, bold, italic or a link. Safe to import from client components.

/** `blank` marks a template blank: `text` is its words, the number its field (0, 1, 2 ... in the template). */
export type Run = { text: string; bold?: true; italic?: true; href?: string; blank?: number }
export type Inline = readonly Run[]

export const ASSET_KINDS = ['template', 'checklist', 'worksheet', 'example', 'action'] as const
export type AssetKind = (typeof ASSET_KINDS)[number]

export type Paragraph = { type: 'paragraph'; text: Inline }
export type List = { type: 'list'; ordered: boolean; start?: number; items: readonly Inline[] }
export type Heading = { type: 'heading'; level: 2 | 3; text: Inline }
export type Table = { type: 'table'; head: readonly Inline[]; rows: readonly (readonly Inline[])[] }
export type AssetBody = Paragraph | List
export type Asset = {
  type: 'asset'
  kind: AssetKind
  title: string
  body: readonly AssetBody[]
  /** Templates, checklists and worksheets: kebab case of the title, unique in the lesson. */
  slug?: string
  /** How many answers the block saves: questions, ticks or blanks. */
  fields?: number
}

// Version 2 data blocks (CONTENT-V2.md, owner 2026-12-07). Plain strings only.
export type DiagramItem = { label: string; caption?: string; weight?: number }
export type Diagram =
  | {
      type: 'diagram'
      title: string
      shape: 'flow' | 'cycle' | 'stack' | 'funnel' | 'timeline'
      items: readonly DiagramItem[]
      note?: string
    }
  | {
      type: 'diagram'
      title: string
      shape: 'compare'
      left: string
      right: string
      rows: readonly { left: string; right: string }[]
      note?: string
    }
export type ChatMessage = { from: 'them' | 'you' | 'ai'; text: string; note?: string }
export type Chat = { type: 'chat'; title: string; messages: readonly ChatMessage[] }
export type Profile = {
  type: 'profile'
  title: string
  platform: 'instagram' | 'linkedin' | 'tiktok'
  name: string
  handle: string
  bio: readonly string[]
  link?: string
  stats?: readonly { value: string; label: string }[]
  highlights?: readonly string[]
  callout?: string
}
export type ScriptSub = { kind: 'visual' | 'onScreen'; text: string; note?: string }
export type ScriptLine = { part: 'hook' | 'body' | 'cta'; text: string; note?: string; subs?: readonly ScriptSub[] }
export type Script = { type: 'script'; title: string; lines: readonly ScriptLine[]; caption?: string }
export type Chart = {
  type: 'chart'
  title: string
  shape: 'retention' | 'bars'
  points: readonly number[]
  labels: readonly string[]
  mark?: { label: string; index: number; caption: string }
  note?: string
}
export type Quiz = {
  type: 'quiz'
  title: string
  question: string
  options: readonly string[]
  answer: number
  why: string
}
/** `from` is "module/lesson/worksheet"; `questions` are 0-based question numbers to show. */
export type Recall = { type: 'recall'; title: string; from: string; empty: string; questions?: readonly number[] }
export type DataBlock = Diagram | Chat | Profile | Script | Chart | Quiz | Recall

export type Block = Paragraph | List | Heading | Table | Asset | DataBlock

export type LessonContent = {
  slug: string
  /** "module/lesson", the id stored in lesson_progress. */
  key: string
  title: string
  /** The summary as plain text ('' when the lesson has none). */
  summary: string
  /** The same summary with its inline marks. */
  lead: Inline
  blocks: readonly Block[]
}

export type ModuleContent = {
  slug: string
  title: string
  order: number
  summary: string
  lessons: readonly LessonContent[]
}

/** Runs as plain text; links keep their address when it differs from the text. */
export function runsText(runs: Inline): string {
  return runs.map((r) => (r.href && r.href !== r.text ? `${r.text} (${r.href})` : r.text)).join('')
}

/**
 * An asset block as plain text for the Copy button: its title, then its paragraphs and lists. Template
 * blanks show the member's words when `filled` has them, otherwise "[the blank's words]".
 */
export function assetPlainText(asset: Asset, filled: Readonly<Record<string, string>> = {}): string {
  const text = (runs: Inline) =>
    runsText(runs.map((r) => (r.blank === undefined ? r : { text: filled[String(r.blank)]?.trim() || `[${r.text}]` })))
  const parts = [asset.title]
  for (const b of asset.body) {
    if (b.type === 'paragraph') parts.push(text(b.text))
    else parts.push(b.items.map((item, i) => (b.ordered ? `${(b.start ?? 1) + i}. ` : '- ') + text(item)).join('\n'))
  }
  return parts.join('\n\n')
}

/**
 * A worksheet's questions, in order, with their answer field: its numbered items, or its bullets when it
 * has no numbered list (the parser counts them the same way).
 */
export function worksheetQuestions(asset: Asset): { field: string; text: Inline }[] {
  const lists = asset.body.filter((b): b is List => b.type === 'list')
  const numbered = lists.filter((l) => l.ordered)
  return (numbered.length ? numbered : lists).flatMap((l) => l.items).map((text, i) => ({ field: String(i), text }))
}

/** A checklist's tickable items (its bullets), each with its answer field. */
export function checklistItems(asset: Asset): { field: string; text: Inline }[] {
  return asset.body
    .filter((b): b is List => b.type === 'list' && !b.ordered)
    .flatMap((l) => l.items)
    .map((text, i) => ({ field: String(i), text }))
}

/** The answer key of a saved block: "module/lesson/block". */
export const blockKey = (lessonKey: string, slug: string) => `${lessonKey}/${slug}`

export type Step = {
  /** The step's heading: the lesson title for the first step, else the ## heading or action title. */
  title: Inline
  /** Indexes into lesson.blocks; the ## heading itself is not included (the step shows it as its title). */
  blocks: readonly number[]
  kind: 'intro' | 'section' | 'action'
}

/**
 * A lesson as steps (CONTENT-V2.md section 1): the title and everything before the first ## heading,
 * then one step per ## heading, then the closing action block on its own.
 */
export function lessonSteps(lesson: LessonContent): Step[] {
  const steps: Step[] = [{ title: [{ text: lesson.title }], blocks: [], kind: 'intro' }]
  lesson.blocks.forEach((b, i) => {
    if (b.type === 'heading' && b.level === 2) steps.push({ title: b.text, blocks: [], kind: 'section' })
    else if (b.type === 'asset' && b.kind === 'action')
      steps.push({ title: [{ text: b.title }], blocks: [i], kind: 'action' })
    else (steps[steps.length - 1]!.blocks as number[]).push(i)
  })
  return steps
}
