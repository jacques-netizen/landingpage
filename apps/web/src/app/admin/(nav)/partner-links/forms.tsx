'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { archiveLinkAction, createLinkAction } from './actions'

const field = 'h-9 w-full rounded-[8px] border border-solid border-line bg-field-2 px-3 font-app text-[13px] text-ink'
const gold =
  'h-9 cursor-pointer rounded-[8px] border-0 bg-gold-soft px-4 font-app text-[13px] font-semibold text-[#1A1510] disabled:opacity-60'

export function NewLinkForm({ campaigns, base }: { campaigns: { id: string; title: string }[]; base: string }) {
  const router = useRouter()
  const [partner, setPartner] = useState('')
  const [campaignId, setCampaignId] = useState('')
  const [code, setCode] = useState('')
  const [made, setMade] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, start] = useTransition()
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        setMade(null)
        start(async () => {
          const r = await createLinkAction({ partner, campaignId, code })
          if (!r.ok) return setError(r.error)
          setMade(r.code)
          setPartner('')
          setCode('')
          router.refresh()
        })
      }}
    >
      <div className="grid grid-cols-3 gap-3 max-md:grid-cols-1">
        <label className="text-[12px] text-muted-2">
          Partner
          <input
            value={partner}
            onChange={(e) => setPartner(e.target.value)}
            placeholder="ClipLaunch"
            className={`mt-1 ${field}`}
            required
          />
        </label>
        <label className="text-[12px] text-muted-2">
          For
          <select
            aria-label="For"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className={`mt-1 ${field}`}
          >
            <option value="">Every campaign</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-muted-2">
          Link name (optional)
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Made from the partner's name"
            className={`mt-1 ${field}`}
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="m-0 text-[12px] text-[#F08A80]">
          {error}
        </p>
      ) : null}
      {made ? (
        <p role="status" className="m-0 text-[13px] text-ink">
          Link made: <code>{`${base}/p/${made}`}</code>
        </p>
      ) : null}
      <div>
        <button type="submit" className={gold} disabled={busy}>
          Create link
        </button>
      </div>
    </form>
  )
}

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="cursor-pointer border-0 bg-transparent p-0 text-[12px] text-gold-soft"
      onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true))}
    >
      {copied ? 'Copied' : 'Copy link'}
    </button>
  )
}

export function ArchiveLink({ id, label }: { id: string; label: string }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  return (
    <button
      type="button"
      disabled={busy}
      className="cursor-pointer border-0 bg-transparent p-0 text-[12px] text-[#F08A80] disabled:opacity-50"
      onClick={() =>
        confirm(`Archive ${label}? It stops counting new sign-ups and joins. What it brought in stays counted.`) &&
        start(async () => {
          await archiveLinkAction(id)
          router.refresh()
        })
      }
    >
      Archive
    </button>
  )
}
