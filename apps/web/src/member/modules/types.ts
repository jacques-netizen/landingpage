// The shape of the member modules, as scripts/build-modules.mjs writes them. No HTML anywhere: text
// is a list of runs, each plain, bold, italic or a link. Safe to import from client components.

export type Run = { text: string; bold?: true; italic?: true; href?: string }
export type Inline = readonly Run[]

export const ASSET_KINDS = ['template', 'checklist', 'worksheet', 'example', 'action'] as const
export type AssetKind = (typeof ASSET_KINDS)[number]

export type Paragraph = { type: 'paragraph'; text: Inline }
export type List = { type: 'list'; ordered: boolean; start?: number; items: readonly Inline[] }
export type Heading = { type: 'heading'; level: 2 | 3; text: Inline }
export type Table = { type: 'table'; head: readonly Inline[]; rows: readonly (readonly Inline[])[] }
export type AssetBody = Paragraph | List
export type Asset = { type: 'asset'; kind: AssetKind; title: string; body: readonly AssetBody[] }
export type Block = Paragraph | List | Heading | Table | Asset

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

/** An asset block as plain text for the Copy button: its title, then its paragraphs and lists. */
export function assetPlainText(asset: Asset): string {
  const parts = [asset.title]
  for (const b of asset.body) {
    if (b.type === 'paragraph') parts.push(runsText(b.text))
    else
      parts.push(b.items.map((item, i) => (b.ordered ? `${(b.start ?? 1) + i}. ` : '- ') + runsText(item)).join('\n'))
  }
  return parts.join('\n\n')
}
