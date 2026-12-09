'use server'

import { db, notify } from '@mde/db'
import { approveWithdrawal, createPgStore, markWithdrawalFailed, markWithdrawalPaid, MoneyError } from '@mde/money'
import { formatDollars } from '@mde/money/dollars'
import { tables } from '@mde/db'
import { eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { explorerLink, parseBank, validTransaction } from '@/lib/crypto-wallets'
import { requireStaff } from '@/server/guard'
import { finalApproverEmail, isFinalApprover, maskedApprover } from '@/server/payout-approver'
import { WhopError } from '@/server/whop'
import { checkWhopTransfer, payWithWhop } from '@/server/whop-payouts'

export type PayoutState = { ok?: string; error?: string }

// Finance and admins work through withdrawals: verify, pay from the company wallet or bank, then mark
// paid with the transaction hash or bank reference; or reject, which returns the money to the creator. Each step is
// audited by the money engine and the creator is notified.
export async function payoutAction(id: string, _prev: PayoutState, form: FormData): Promise<PayoutState> {
  const viewer = await requireStaff('money', '/admin/payouts')
  const what = String(form.get('action') ?? '')
  const d = db()
  const [w] = await d.select().from(tables.withdrawals).where(eq(tables.withdrawals.id, id))
  if (!w) return { error: 'No such withdrawal.' }
  const store = createPgStore(d)
  const amount = formatDollars(w.netCents)
  // Two steps (owner, 2026-12-02): the team approves; only the owner gives the final approval that sends
  // the money (paying through Whop, or marking it sent). Checked here on the server, not only in the page.
  const final = isFinalApprover(viewer)
  const PAYS = ['whop-pay', 'paid', 'mark-paid']
  if (PAYS.includes(what) && !final)
    return { error: `Only the final approver (${maskedApprover() ?? 'the owner'}) can send a payout.` }
  try {
    if (what === 'approve' && !final) {
      await approveWithdrawal(store, { withdrawalId: id, actorId: viewer.id })
      await notify(d, w.creatorId, 'withdrawal_status', {
        title: 'Your withdrawal is verified',
        body: `We verified your withdrawal of ${formatDollars(w.amountCents)}. ${amount} is sent after a final check.`,
        link: '/wallet',
      })
      await notifyFinalApprover(d, w, viewer.email)
      revalidatePath('/admin/payouts')
      return {
        ok: `Approved. It now waits for final approval by ${maskedApprover() ?? 'the owner'}; nothing is paid until then.`,
      }
    }
    // Whop payout accounts (owner, 2026-11-24): the final approval pays it through Whop straight away.
    if (w.method === 'whop' && (what === 'approve' || what === 'whop-pay')) {
      try {
        const t = await payWithWhop(id, viewer.id)
        revalidatePath('/admin/payouts')
        return {
          ok:
            t.status === 'succeeded'
              ? `Paid through Whop. ${amount} is in the clipper’s Whop balance.`
              : t.status === 'failed'
                ? 'Whop could not pay it. The amount is back in the clipper’s balance.'
                : `Sent through Whop. It shows as paid once Whop confirms, usually within minutes.`,
        }
      } catch (e) {
        if (e instanceof WhopError) {
          revalidatePath('/admin/payouts')
          return { error: `Whop did not take the payment: ${e.message}. Nothing was paid; try again.` }
        }
        throw e
      }
    }
    if (w.method === 'whop' && what === 'whop-check') {
      const r = await checkWhopTransfer(id)
      revalidatePath('/admin/payouts')
      return r === 'paid'
        ? { ok: 'Whop confirmed it. Marked paid.' }
        : r === 'failed'
          ? { ok: 'Whop says it failed. The amount is back in the clipper’s balance.' }
          : { ok: 'Whop is still processing it. Check again in a few minutes.' }
    }
    if (what === 'approve') {
      await approveWithdrawal(store, { withdrawalId: id, actorId: viewer.id })
      await notify(d, w.creatorId, 'withdrawal_status', {
        title: 'Your withdrawal is verified',
        body: `We verified your withdrawal of ${formatDollars(w.amountCents)} and are sending ${amount} to your payout method.`,
        link: '/wallet',
      })
      revalidatePath('/admin/payouts')
      return { ok: 'Verified. Send it from the company wallet, then mark it paid.' }
    }
    if (what === 'paid') {
      // Mark as sent (owner, 2026-11-10: clippers were confused while a withdrawal staff had already
      // sent still read "Processing"). The hash or bank reference is optional; when given it is checked.
      // From "To verify" it verifies and marks sent in one step. Same money engine steps as before.
      const hash = String(form.get('hash') ?? '').trim()
      if (hash && (!w.destination || !validTransaction(w.destination, hash)))
        return {
          error: parseBank(w.destination)
            ? 'That bank reference looks wrong. Fix it, or leave the box empty.'
            : 'That is not a transaction hash on this network. Fix it, or leave the box empty.',
        }
      if (w.status === 'requested') await approveWithdrawal(store, { withdrawalId: id, actorId: viewer.id })
      await markWithdrawalPaid(store, { withdrawalId: id, partnerReference: hash, actorId: viewer.id })
      await notify(d, w.creatorId, 'withdrawal_status', {
        title: 'Your withdrawal was sent',
        body: parseBank(w.destination)
          ? `${amount} is on its way to your bank account. Bank transfers can take a few working days.`
          : `${amount} in stablecoins is on its way to your wallet. It can take a few minutes to arrive.`,
        link: (hash && explorerLink(w.destination, hash)) || '/wallet',
      })
      revalidatePath('/admin/payouts')
      return { ok: 'Marked as sent. The creator now sees Sent and was told.' }
    }
    // Payout controls (owner's team list, 2026-12-09), per withdrawal:
    // "Set to $0" cancels it: nothing is paid and the full amount goes back to the clipper's available
    // balance (the reason is optional). "Mark as paid" records it as paid without sending anything, for
    // money staff already sent another way; it is a final approval, so only the final approver can.
    if (what === 'zero') {
      const reason =
        String(form.get('reason') ?? '')
          .trim()
          .slice(0, 200) || 'Set to $0 by staff'
      await markWithdrawalFailed(store, { withdrawalId: id, reason, actorId: viewer.id })
      await notify(d, w.creatorId, 'withdrawal_status', {
        title: 'Your withdrawal was returned to your balance',
        body: `${formatDollars(w.amountCents)} is back in your available balance.${reason === 'Set to $0 by staff' ? '' : ` Reason: ${reason}`}`,
        link: '/wallet',
      })
      revalidatePath('/admin/payouts')
      return { ok: 'Set to $0. Nothing is paid and the amount is back in the clipper’s available balance.' }
    }
    if (what === 'mark-paid') {
      if (w.status === 'requested') await approveWithdrawal(store, { withdrawalId: id, actorId: viewer.id })
      if (w.status === 'sent' && w.method === 'whop')
        return { error: 'This one was sent through Whop already. Use Check with Whop to confirm it.' }
      await markWithdrawalPaid(store, {
        withdrawalId: id,
        partnerReference: 'marked paid by staff',
        actorId: viewer.id,
      })
      await notify(d, w.creatorId, 'withdrawal_status', {
        title: 'Your withdrawal was sent',
        body: `${amount} was paid to you.`,
        link: '/wallet',
      })
      revalidatePath('/admin/payouts')
      return { ok: 'Marked as paid. The clipper now sees it as paid and was told.' }
    }
    if (what === 'reject') {
      const reason = String(form.get('reason') ?? '').trim()
      if (reason.length < 3) return { error: 'Say why, so the creator can fix it.' }
      await markWithdrawalFailed(store, { withdrawalId: id, reason: reason.slice(0, 200), actorId: viewer.id })
      await notify(d, w.creatorId, 'withdrawal_status', {
        title: 'Your withdrawal was returned to your balance',
        body: `${formatDollars(w.amountCents)} is back in your available balance. Reason: ${reason.slice(0, 200)}`,
        link: '/wallet',
      })
      revalidatePath('/admin/payouts')
      return { ok: 'Rejected. The amount is back in the creator’s available balance.' }
    }
  } catch (e) {
    if (e instanceof MoneyError) return { error: e.message }
    throw e
  }
  return { error: 'Unknown action.' }
}

/** Tell the final approver a withdrawal is ready for them, in the app and by email. */
async function notifyFinalApprover(
  d: ReturnType<typeof db>,
  w: { id: string; netCents: number; creatorId: string },
  approvedBy: string,
) {
  const approver = finalApproverEmail()
  if (!approver) return
  const [u] = await d
    .select({ id: tables.users.id })
    .from(tables.users)
    .where(sql`lower(${tables.users.email}) = ${approver}`)
  if (!u) return
  await notify(d, u.id, 'withdrawal_status', {
    title: 'A payout is waiting for your final approval',
    body: `${formatDollars(w.netCents)}, approved by ${approvedBy}. Nothing is paid until you approve it.`,
    link: '/admin/payouts?show=send',
  })
}
