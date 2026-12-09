'use client'

import { Button, Input } from '@mde/ui'
import { useActionState, useState } from 'react'
import { Notice } from '../_components/ui'
import { payoutAction, type PayoutState } from './actions'

const STATUS: Record<string, string> = {
  requested: 'To verify',
  approved: 'Approved, waiting for final approval',
  in_batch: 'To send',
  sent: 'To send',
  paid: 'Sent',
  failed: 'Returned',
  cancelled: 'Cancelled',
}

export function PayoutRow(p: {
  id: string
  status: string
  creator: string
  creatorId: string
  contact: string
  amount: string
  fee: string
  net: string
  kind: 'crypto' | 'bank' | 'whop'
  coin: string
  address: string
  bank: { bankName: string; name: string; sortCode?: string; address?: string | null } | null
  requested: string
  hash: string | null
  explorer: string | null
  reason: string | null
  /** The viewer gives final approval (owner, 2026-12-02); everyone else only approves. */
  final: boolean
  approver: string
}) {
  const [state, action, pending] = useActionState<PayoutState, FormData>(payoutAction.bind(null, p.id), {})
  const [rejecting, setRejecting] = useState(false)
  const [copied, setCopied] = useState(false)
  const open = ['requested', 'approved', 'in_batch', 'sent'].includes(p.status)
  return (
    <section
      aria-label={`Withdrawal by ${p.creator}`}
      className="rounded-[14px] border border-solid border-line bg-panel p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <a href={`/admin/creators/${p.creatorId}`} className="font-app text-[16px] font-semibold">
            {p.creator}
          </a>
          <div className="mt-1 text-[12px] text-muted-2">{p.contact}</div>
          <div className="mt-1 text-[12px] text-muted-2">
            Requested {new Date(p.requested).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
            {STATUS[p.status] ?? p.status}
          </div>
        </div>
        <div className="text-right">
          <div className="font-app text-[22px] font-bold tabular-nums">{p.net}</div>
          <div className="text-[12px] text-muted-2">
            to send · {p.amount} withdrawn, fee {p.fee}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-[10px] border border-solid border-line bg-field px-4 py-3">
        <div className="text-[12px] text-muted-2">{p.coin}</div>
        {p.bank ? (
          <dl className="m-0 mt-2 grid grid-cols-[140px_1fr] gap-x-3 gap-y-1 text-[13px]">
            <dt className="text-muted-2">Bank</dt>
            <dd className="m-0">{p.bank.bankName}</dd>
            <dt className="text-muted-2">Name on account</dt>
            <dd className="m-0">{p.bank.name}</dd>
            {p.bank.address ? (
              <>
                <dt className="text-muted-2">Address</dt>
                <dd className="m-0">{p.bank.address}</dd>
              </>
            ) : null}
            {p.bank.sortCode ? (
              <>
                <dt className="text-muted-2">Sort code</dt>
                <dd className="m-0 font-mono">{p.bank.sortCode.replace(/^(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3')}</dd>
              </>
            ) : null}
            <dt className="text-muted-2">Account number</dt>
            <dd className="m-0" />
          </dl>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <code className="text-[14px] break-all">{p.address}</code>
          {p.address ? (
            <button
              type="button"
              className="cursor-pointer rounded-pill border border-solid border-sand bg-transparent px-3 py-1 text-[12px] text-ink"
              onClick={() => {
                void navigator.clipboard.writeText(p.address)
                setCopied(true)
              }}
            >
              {copied ? 'Copied' : p.kind === 'bank' ? 'Copy account number' : 'Copy address'}
            </button>
          ) : null}
        </div>
      </div>

      {p.status === 'paid' && p.hash ? (
        <p className="mt-3 mb-0 text-[13px] break-all">
          {p.kind === 'bank' ? 'Bank reference' : 'Transaction'}:{' '}
          {p.explorer ? (
            <a href={p.explorer} target="_blank" rel="noreferrer">
              {p.hash}
            </a>
          ) : (
            p.hash
          )}
        </p>
      ) : null}
      {p.status === 'failed' && p.reason ? <p className="mt-3 mb-0 text-[13px] text-bad">Reason: {p.reason}</p> : null}

      {state.ok ? (
        <div className="mt-4">
          <Notice kind="ok">{state.ok}</Notice>
        </div>
      ) : null}
      {state.error ? (
        <div className="mt-4">
          <Notice kind="bad">{state.error}</Notice>
        </div>
      ) : null}

      {open ? (
        <div className="mt-4 flex flex-col gap-3">
          {p.status === 'requested' ? (
            <form action={action} className="flex gap-3">
              <input type="hidden" name="action" value="approve" />
              <Button type="submit" size="sm" loading={pending}>
                {!p.final ? 'Approve' : p.kind === 'whop' ? 'Final approval: pay with Whop' : 'Verify'}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setRejecting((r) => !r)}>
                Reject
              </Button>
            </form>
          ) : null}
          {/* Only the final approver sends money (owner, 2026-12-02); the team sees who it waits for. */}
          {!p.final && p.status !== 'requested' && p.status !== 'sent' ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="m-0 text-[13px] text-muted-2">
                Waiting for final approval by {p.approver}. Nothing is paid until then.
              </p>
              <Button type="button" size="sm" variant="secondary" onClick={() => setRejecting((r) => !r)}>
                Reject
              </Button>
            </div>
          ) : null}
          {/* Whop pays itself: send again after an error, or ask Whop where a sent payment is. */}
          {p.kind === 'whop' && p.status !== 'requested' && (p.final || p.status === 'sent') ? (
            <form action={action} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="action" value={p.status === 'sent' ? 'whop-check' : 'whop-pay'} />
              <Button type="submit" size="sm" loading={pending}>
                {p.status === 'sent' ? 'Check with Whop' : 'Final approval: pay with Whop'}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setRejecting((r) => !r)}>
                Reject
              </Button>
            </form>
          ) : null}
          {/* Already sent it? Mark it sent straight away, from either tab; the reference is optional. */}
          {p.kind === 'whop' || !p.final ? null : (
            <form action={action} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="action" value="paid" />
              <Input
                name="hash"
                aria-label={p.kind === 'bank' ? 'Bank reference' : 'Transaction hash'}
                placeholder={p.kind === 'bank' ? 'Bank transfer reference (optional)' : 'Transaction hash (optional)'}
                className="h-10 min-w-[320px] flex-1 font-mono text-[13px]"
                autoComplete="off"
              />
              <Button
                type="submit"
                size="sm"
                variant={p.status === 'requested' ? 'secondary' : 'primary'}
                loading={pending}
              >
                Mark as sent
              </Button>
              {p.status !== 'requested' ? (
                <Button type="button" size="sm" variant="secondary" onClick={() => setRejecting((r) => !r)}>
                  Reject
                </Button>
              ) : null}
            </form>
          )}
          {/* Payout controls (owner's team list, 2026-12-09): set to $0 (cancel, money back to the clipper)
              and, for the final approver, mark as paid without sending anything. */}
          {p.status !== 'sent' || p.kind !== 'whop' ? (
            <div className="flex flex-wrap items-center gap-3 border-0 border-t border-solid border-line pt-3">
              <form action={action}>
                <input type="hidden" name="action" value="zero" />
                <Button type="submit" size="sm" variant="secondary" loading={pending}>
                  Set to $0
                </Button>
              </form>
              {p.final ? (
                <form action={action}>
                  <input type="hidden" name="action" value="mark-paid" />
                  <Button type="submit" size="sm" variant="secondary" loading={pending}>
                    Mark as paid
                  </Button>
                </form>
              ) : null}
              <span className="text-[12px] text-muted-2">
                Set to $0 pays nothing and returns the amount to the clipper.
                {p.final ? ' Mark as paid records it as paid without sending money.' : ''}
              </span>
            </div>
          ) : null}
          {rejecting ? (
            <form action={action} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="action" value="reject" />
              <Input
                name="reason"
                aria-label="Reason for rejecting"
                placeholder="Reason the creator will see, like: the account number is wrong"
                className="h-10 min-w-[320px] flex-1 text-[13px]"
              />
              <Button type="submit" size="sm" variant="destructive" loading={pending}>
                Reject and return to balance
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
