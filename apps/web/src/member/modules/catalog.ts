import { MODULE_CONTENT } from './content.generated'
import { blockKey, lessonSteps, type Asset, type LessonContent, type ModuleContent } from './types'

// The member modules in order, and lookups by slug and by lesson key. No server-only code here, so
// server components and tests can import it directly.

export const MODULES: readonly ModuleContent[] = [...MODULE_CONTENT].sort((a, b) => a.order - b.order)

/** Every lesson in reading order across all modules. */
const ALL: readonly { module: ModuleContent; lesson: LessonContent }[] = MODULES.flatMap((module) =>
  module.lessons.map((lesson) => ({ module, lesson })),
)

export function getModule(slug: string): ModuleContent | null {
  return MODULES.find((m) => m.slug === slug) ?? null
}

export function getLesson(moduleSlug: string, lessonSlug: string) {
  const module = getModule(moduleSlug)
  const lesson = module?.lessons.find((l) => l.slug === lessonSlug)
  return module && lesson ? { module, lesson } : null
}

export function getLessonByKey(key: string) {
  return ALL.find((x) => x.lesson.key === key) ?? null
}

/** The lesson after this one, running on into the next module; null after the last lesson. */
export function nextLesson(key: string) {
  const i = ALL.findIndex((x) => x.lesson.key === key)
  return i === -1 ? null : (ALL[i + 1] ?? null)
}

/** The lesson before this one, running back into the previous module; null before the first. */
export function prevLesson(key: string) {
  const i = ALL.findIndex((x) => x.lesson.key === key)
  return i <= 0 ? null : (ALL[i - 1] ?? null)
}

export const lessonCount = (): number => ALL.length

/** How many of a module's lessons are done. Keys of lessons that no longer exist are not counted. */
export function moduleProgress(module: ModuleContent, done: ReadonlySet<string>) {
  return { done: module.lessons.filter((l) => done.has(l.key)).length, total: module.lessons.length }
}

/** Done lessons across every module, counting only lessons that exist now. */
export function overallProgress(done: ReadonlySet<string>) {
  return { done: ALL.filter((x) => done.has(x.lesson.key)).length, total: ALL.length }
}

/** The first lesson of a module the member has not finished, or the first lesson when all are done. */
export function resumeLesson(module: ModuleContent, done: ReadonlySet<string>): LessonContent | null {
  return module.lessons.find((l) => !done.has(l.key)) ?? module.lessons[0] ?? null
}

/** A block whose answers a member saves (template, checklist, worksheet), found by its answer key. */
export type AnswerBlock = {
  key: string
  module: ModuleContent
  lesson: LessonContent
  asset: Asset & { slug: string; fields: number }
  /** 0-based step of the lesson that holds the block, for links straight to it. */
  step: number
}

const ANSWER_BLOCKS: ReadonlyMap<string, AnswerBlock> = new Map(
  ALL.flatMap(({ module, lesson }) => {
    const steps = lessonSteps(lesson)
    return lesson.blocks.flatMap((b, i) =>
      b.type === 'asset' && b.slug !== undefined && b.fields !== undefined
        ? [
            [
              blockKey(lesson.key, b.slug),
              {
                key: blockKey(lesson.key, b.slug),
                module,
                lesson,
                asset: b as AnswerBlock['asset'],
                step: Math.max(
                  0,
                  steps.findIndex((s) => s.blocks.includes(i)),
                ),
              },
            ] as const,
          ]
        : [],
    )
  }),
)

export function getAnswerBlock(key: string): AnswerBlock | null {
  return ANSWER_BLOCKS.get(key) ?? null
}

/** The answer keys a lesson reads: its own saved blocks and the worksheets its recall blocks show. */
export function lessonAnswerKeys(lesson: LessonContent): string[] {
  const keys = new Set<string>()
  for (const b of lesson.blocks) {
    if (b.type === 'asset' && b.slug) keys.add(blockKey(lesson.key, b.slug))
    if (b.type === 'recall') keys.add(b.from)
  }
  return [...keys]
}
