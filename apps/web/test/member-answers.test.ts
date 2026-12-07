// Member answers (owner, 2026-12-07): worksheet answers, template blanks and checklist ticks saved per
// member, the limits on them, and the server action's checks. Runs against its own test database with the
// committed migrations (0051 adds member_answers).
import { createDb, tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prepareDatabase } from '../../../packages/money/test/global-setup'

const URL = process.env.ANSWERS_TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde_test_answers'
process.env.DATABASE_URL = URL

const viewer = vi.hoisted(() => ({
  current: null as null | { id: string; email: string; name: string | null; roles: string[] },
}))
vi.mock('@/server/viewer', () => ({ getViewer: async () => viewer.current }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`)
  },
}))
const limiter = vi.hoisted(() => ({ allow: true }))
vi.mock('@/server/rate-limit', () => ({ rateLimit: async () => limiter.allow }))

const { db, sql } = createDb(URL, { max: 2, onnotice: () => {} })

let answers: typeof import('@/server/member-answers')
let action: typeof import('@/app/member/modules/answer-actions')
let catalog: typeof import('@/member/modules/catalog')

beforeAll(async () => {
  await prepareDatabase(URL)
  answers = await import('@/server/member-answers')
  action = await import('@/app/member/modules/answer-actions')
  catalog = await import('@/member/modules/catalog')
}, 120_000)
afterAll(() => sql.end())

let n = 0
async function member(active = true) {
  const [u] = await db
    .insert(tables.users)
    .values({ email: `ans${Date.now() % 1e9}-${++n}@test.invalid`, status: 'active' })
    .returning()
  if (active) await db.insert(tables.memberships).values({ userId: u!.id, status: 'active', source: 'staff' })
  return u!
}

/** Real saved blocks from the built content, so the tests follow whatever modules exist. */
function blocks() {
  const all = catalog.MODULES.flatMap((m) =>
    m.lessons.flatMap((l) =>
      l.blocks.flatMap((b) => (b.type === 'asset' && b.slug ? [catalog.getAnswerBlock(`${l.key}/${b.slug}`)!] : [])),
    ),
  )
  const worksheet = all.find((b) => b.asset.kind === 'worksheet' && b.asset.fields >= 2)!
  const checklist = all.find((b) => b.asset.kind === 'checklist')!
  const template = all.find((b) => b.asset.kind === 'template' && b.asset.fields >= 1)!
  return { worksheet, checklist, template }
}

describe('saveAnswer and getAnswers', () => {
  it('saves, updates, reads back by key and deletes on empty', async () => {
    const u = await member()
    const { worksheet, template } = blocks()
    expect(await answers.saveAnswer(u.id, worksheet.key, '0', 'First answer')).toBe('saved')
    expect(await answers.saveAnswer(u.id, worksheet.key, '1', 'Second')).toBe('saved')
    expect(await answers.saveAnswer(u.id, worksheet.key, '0', 'Changed')).toBe('saved')
    expect(await answers.saveAnswer(u.id, template.key, '0', 'coaches')).toBe('saved')
    expect(await answers.getAnswers(u.id, [worksheet.key, template.key])).toEqual({
      [worksheet.key]: { '0': 'Changed', '1': 'Second' },
      [template.key]: { '0': 'coaches' },
    })
    expect(await answers.getBlockAnswers(u.id, worksheet.key)).toEqual({ '0': 'Changed', '1': 'Second' })
    await answers.saveAnswer(u.id, worksheet.key, '1', '   ')
    expect(await answers.getBlockAnswers(u.id, worksheet.key)).toEqual({ '0': 'Changed' })
    expect(await answers.getAnswers(u.id, [])).toEqual({})
  })

  it('keeps each member to their own answers', async () => {
    const a = await member()
    const b = await member()
    const { worksheet } = blocks()
    await answers.saveAnswer(a.id, worksheet.key, '0', 'A only')
    expect(await answers.getBlockAnswers(b.id, worksheet.key)).toEqual({})
  })

  it('stores checklist ticks as "1" and removes them on untick; refuses anything else', async () => {
    const u = await member()
    const { checklist } = blocks()
    await answers.saveAnswer(u.id, checklist.key, '0', '1')
    expect(await answers.getBlockAnswers(u.id, checklist.key)).toEqual({ '0': '1' })
    await answers.saveAnswer(u.id, checklist.key, '0', '')
    expect(await answers.getBlockAnswers(u.id, checklist.key)).toEqual({})
    await expect(answers.saveAnswer(u.id, checklist.key, '0', 'yes')).rejects.toThrow(answers.AnswerInputError)
  })

  it('refuses unknown keys, fields past the block, and text over 4,000 characters', async () => {
    const u = await member()
    const { worksheet } = blocks()
    await expect(answers.saveAnswer(u.id, 'no/such/block', '0', 'x')).rejects.toThrow(/Unknown block/)
    await expect(answers.saveAnswer(u.id, worksheet.key, String(worksheet.asset.fields), 'x')).rejects.toThrow(
      /Unknown field/,
    )
    await expect(answers.saveAnswer(u.id, worksheet.key, '01', 'x')).rejects.toThrow(/Unknown field/)
    await expect(answers.saveAnswer(u.id, worksheet.key, '0', 'x'.repeat(4001))).rejects.toThrow(/too long/)
    expect(await answers.saveAnswer(u.id, worksheet.key, '0', 'x'.repeat(4000))).toBe('saved')
  })

  it('the database itself refuses an answer over 4,000 characters', async () => {
    const u = await member()
    await expect(
      db.insert(tables.memberAnswers).values({ userId: u.id, blockKey: 'a/b/c', field: '0', value: 'x'.repeat(4001) }),
    ).rejects.toThrow()
  })

  it('allows at most 400 saved fields per member per module, but updates past it still work', async () => {
    const u = await member()
    const { worksheet } = blocks()
    const slug = worksheet.module.slug
    // Fill the module to the limit with rows under other block keys of the same module.
    await db.insert(tables.memberAnswers).values(
      Array.from({ length: answers.ANSWERS_PER_MODULE - 1 }, (_, i) => ({
        userId: u.id,
        blockKey: `${slug}/filler/block-${i}`,
        field: '0',
        value: 'x',
      })),
    )
    expect(await answers.saveAnswer(u.id, worksheet.key, '0', 'the 400th')).toBe('saved')
    expect(await answers.saveAnswer(u.id, worksheet.key, '1', 'the 401st')).toBe('limit')
    expect(await answers.saveAnswer(u.id, worksheet.key, '0', 'an update')).toBe('saved')
    // Another member is not affected.
    const other = await member()
    expect(await answers.saveAnswer(other.id, worksheet.key, '1', 'fine')).toBe('saved')
  })

  it('answers go when the account is deleted', async () => {
    const u = await member()
    const { worksheet } = blocks()
    await answers.saveAnswer(u.id, worksheet.key, '0', 'x')
    await db.delete(tables.memberships).where(eq(tables.memberships.userId, u.id))
    await db.delete(tables.users).where(eq(tables.users.id, u.id))
    expect(await db.select().from(tables.memberAnswers).where(eq(tables.memberAnswers.userId, u.id))).toEqual([])
  })
})

describe('the saveMemberAnswer server action', () => {
  it('saves for an active member', async () => {
    const u = await member()
    viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
    const { worksheet } = blocks()
    expect(await action.saveMemberAnswer({ key: worksheet.key, field: '0', value: 'From the action' })).toEqual({
      ok: true,
    })
    expect(await answers.getBlockAnswers(u.id, worksheet.key)).toEqual({ '0': 'From the action' })
  })

  it('sends people without a membership to join, and signed-out people to sign in', async () => {
    const { worksheet } = blocks()
    const u = await member(false)
    viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
    await expect(action.saveMemberAnswer({ key: worksheet.key, field: '0', value: 'x' })).rejects.toThrow(
      /REDIRECT \/join/,
    )
    viewer.current = null
    await expect(action.saveMemberAnswer({ key: worksheet.key, field: '0', value: 'x' })).rejects.toThrow(
      /REDIRECT \/sign-in/,
    )
  })

  it('refuses bad input before touching the database, with plain errors', async () => {
    const u = await member()
    viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
    const { worksheet } = blocks()
    expect(await action.saveMemberAnswer({ key: 'not a key', field: '0', value: 'x' })).toMatchObject({ ok: false })
    expect(await action.saveMemberAnswer({ key: 'a/b/c', field: '0', value: 'x' })).toMatchObject({ ok: false })
    expect(await action.saveMemberAnswer({ key: worksheet.key, field: '-1', value: 'x' })).toMatchObject({ ok: false })
    expect(await action.saveMemberAnswer({ key: worksheet.key, field: '999', value: 'x' })).toMatchObject({
      ok: false,
      error: 'That could not be saved.',
    })
    const long = await action.saveMemberAnswer({ key: worksheet.key, field: '0', value: 'x'.repeat(4001) })
    expect(long).toMatchObject({ ok: false, error: expect.stringMatching(/too long/) })
    expect(
      await action.saveMemberAnswer({ key: worksheet.key, field: '0', value: 42 } as unknown as {
        key: string
        field: string
        value: string
      }),
    ).toMatchObject({ ok: false })
    expect(await answers.getBlockAnswers(u.id, worksheet.key)).toEqual({})
  })

  it('says so when the member is over the rate limit, and saves nothing', async () => {
    const u = await member()
    viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
    const { worksheet } = blocks()
    limiter.allow = false
    try {
      expect(await action.saveMemberAnswer({ key: worksheet.key, field: '0', value: 'x' })).toMatchObject({
        ok: false,
        error: expect.stringMatching(/Too many saves/),
      })
    } finally {
      limiter.allow = true
    }
    expect(await answers.getBlockAnswers(u.id, worksheet.key)).toEqual({})
  })
})

describe('catalog helpers for answers', () => {
  it('lists a lesson’s own saved blocks and the worksheets it recalls', () => {
    const lessons = catalog.MODULES.flatMap((m) => m.lessons)
    for (const l of lessons)
      for (const key of catalog.lessonAnswerKeys(l)) expect(catalog.getAnswerBlock(key), key).not.toBeNull()
  })
})
