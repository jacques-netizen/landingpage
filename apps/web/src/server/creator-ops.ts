import 'server-only'
import { db, tables, writeAudit } from '@mde/db'
import { createPgStore, MoneyError, requestWithdrawal } from '@mde/money'
import { notifyPayoutMethodChange } from '@mde/notifications'
import { eq } from 'drizzle-orm'
import { describeDestination, methodOf, parseWhop } from '@/lib/crypto-wallets'
import { accountLink, accountReady, createAccount, getAccount, whopEnabled, WhopError } from './whop'

// What a creator does with their money, shared by the MDE wallet and the creator integration API
// (owner, 2026-12-10), so both follow exactly the same rules. The money itself moves in @mde/money.

export type WithdrawOutcome =
  | { ok: true; id: string; amountCents: number; feeCents: number; netCents: number }
  | { ok: false; code: string; error: string }

/** Ask to withdraw available earnings to the creator's payout method. Staff verify and pay it. */
export async function withdrawFor(creatorId: string, amountCents: number): Promise<WithdrawOutcome> {
  const [p] = await db()
    .select({
      ref: tables.creatorProfiles.payoutProviderRef,
      status: tables.creatorProfiles.payoutStatus,
    })
    .from(tables.creatorProfiles)
    .where(eq(tables.creatorProfiles.userId, creatorId))
  const method = methodOf(p?.ref)
  if (!method || !p?.ref) return { ok: false, code: 'payout_not_verified', error: 'Set up a payout method first.' }
  if (whopEnabled() && method !== 'whop')
    return {
      ok: false,
      code: 'payout_not_whop',
      error: 'Payouts go through Whop now. Set up Whop as the payout method first.',
    }
  // Whop: the ID check may have finished on Whop since the creator last came back; ask before refusing.
  const whopId = parseWhop(p.ref)
  if (whopId && p.status !== 'verified') {
    try {
      if (accountReady(await getAccount(whopId)))
        await db()
          .update(tables.creatorProfiles)
          .set({ payoutStatus: 'verified', updatedAt: new Date() })
          .where(eq(tables.creatorProfiles.userId, creatorId))
    } catch (e) {
      if (!(e instanceof WhopError)) throw e
    }
  }
  try {
    const w = await requestWithdrawal(createPgStore(db()), { creatorId, amountCents, method, destination: p.ref })
    return { ok: true, id: w.id, amountCents: w.amountCents, feeCents: w.feeCents, netCents: w.netCents }
  } catch (e) {
    if (e instanceof MoneyError) return { ok: false, code: e.code, error: e.message }
    throw e
  }
}

/**
 * The Whop page where the creator checks their identity. Makes their Whop payout account the first
 * time and saves it as their payout method, waiting until Whop approves them. Throws WhopError.
 */
export async function whopSetupLink(creatorId: string, fallbackName: string): Promise<string> {
  const [p] = await db()
    .select({ ref: tables.creatorProfiles.payoutProviderRef })
    .from(tables.creatorProfiles)
    .where(eq(tables.creatorProfiles.userId, creatorId))
  let accountId = parseWhop(p?.ref)
  if (!accountId) {
    const [u] = await db()
      .select({ username: tables.users.username, email: tables.users.email })
      .from(tables.users)
      .where(eq(tables.users.id, creatorId))
    const a = await createAccount({
      userId: creatorId,
      email: u!.email,
      title: u?.username ? `@${u.username}` : fallbackName,
    })
    accountId = a.id
    const destination = `whop:${a.id}`
    const values = { payoutProvider: 'whop', payoutProviderRef: destination, payoutStatus: 'pending' }
    await db().transaction(async (tx) => {
      await tx
        .insert(tables.creatorProfiles)
        .values({ userId: creatorId, ...values })
        .onConflictDoUpdate({ target: tables.creatorProfiles.userId, set: { ...values, updatedAt: new Date() } })
      await writeAudit(tx, {
        actorId: creatorId,
        action: 'payout_method.change',
        entity: 'user',
        entityId: creatorId,
        before: p?.ref ? { destination: p.ref } : null,
        after: { destination },
      })
      await notifyPayoutMethodChange(tx, {
        creatorId,
        creatorName: u?.username ? `@${u.username}` : fallbackName,
        before: p?.ref ? describeDestination(p.ref) : null,
        after: 'Whop payouts',
      })
    })
  }
  return (await accountLink(accountId, 'account_onboarding')).url
}

export { whopEnabled, WhopError }
