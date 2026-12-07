// The lesson reader's pure helpers (owner, 2026-12-07): splitting a lesson into steps, worksheet
// questions, checklist items and copying a template with the member's words in its blanks.
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs build script without type declarations
import * as build from '../scripts/build-modules.mjs'
import {
  assetPlainText,
  checklistItems,
  lessonSteps,
  worksheetQuestions,
  type Asset,
  type LessonContent,
} from '@/member/modules/types'

const FRONT = '---\ntitle: T\nslug: t\norder: 1\nsummary: S.\n---\n'
const lessons = (body: string) => (build.parseModule(FRONT + body, '01-t.md') as { lessons: LessonContent[] }).lessons

describe('lessonSteps', () => {
  it('step 1 is everything before the first ## heading; each ## starts a step; the action is the last', () => {
    const [l] = lessons(
      '# Lesson\n> Lead.\n\nIntro.\n\n## First\nText.\n\n### Small\nMore.\n\n## Second\n- a\n\n:::action Do this now\n1. Go\n:::\n',
    )
    const steps = lessonSteps(l!)
    expect(steps.map((s) => [s.kind, s.title.map((r) => r.text).join(''), s.blocks])).toEqual([
      ['intro', 'Lesson', [0]],
      ['section', 'First', [2, 3, 4]],
      ['section', 'Second', [6]],
      ['action', 'Do this now', [7]],
    ])
  })
  it('a lesson without ## headings is two steps', () => {
    const [l] = lessons('# Lesson\nBody.\n\n:::action Do it\n- x\n:::\n')
    expect(lessonSteps(l!).map((s) => s.kind)).toEqual(['intro', 'action'])
  })
})

describe('answer helpers', () => {
  const [l] = lessons(
    '# L\n:::worksheet W\nIntro.\n\n1. One\n2. Two\n:::\n\n:::worksheet B\n- Q1\n- Q2\n:::\n\n:::checklist C\n- a\n\n1. not ticked\n\n- b\n:::\n\n:::template T\nHi [name], I help [who].\n:::\n\n:::action A\n- x\n:::\n',
  )
  const [w, b, c, t] = l!.blocks as Asset[]
  it('worksheet questions are the numbered items, or the bullets when there are none', () => {
    expect(worksheetQuestions(w!).map((q) => [q.field, q.text[0]!.text])).toEqual([
      ['0', 'One'],
      ['1', 'Two'],
    ])
    expect(worksheetQuestions(b!).map((q) => q.field)).toEqual(['0', '1'])
    expect(w!.fields).toBe(2)
  })
  it('checklist items are the bullets across lists, numbered in order', () => {
    expect(checklistItems(c!).map((q) => [q.field, q.text[0]!.text])).toEqual([
      ['0', 'a'],
      ['1', 'b'],
    ])
    expect(c!.fields).toBe(2)
  })
  it('copying a template puts the member words in the blanks, and keeps empty blanks in brackets', () => {
    expect(assetPlainText(t!)).toBe('T\n\nHi [name], I help [who].')
    expect(assetPlainText(t!, { '0': 'Sam', '1': '  ' })).toBe('T\n\nHi Sam, I help [who].')
  })
})
