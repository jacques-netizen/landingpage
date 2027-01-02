import { brand } from '@mde/config'
import { Footer, PublicNav } from '@mde/ui'
import { Fragment, type ReactNode } from 'react'
import { footerColumns } from '@/components/public-page'
import { articleAt, articlePath, type Article, type Block, type Cta } from '.'
import { anchor } from './anchor'
import { BioBuilder } from './bio-builder'
import { BriefBuilder } from './brief-builder'
import { Calculator } from './calculator'
import { ClientPlanner } from './client-planner'
import { CoachCalculator } from './coach-calculator'
import { FollowerCalculator } from './follower-calculator'
import s from './guides.module.css'
import { HookBuilder } from './hook-builder'
import { InsightReader } from './insight-reader'
import { MomentFinder } from './moment-finder'
import { PaceCalculator } from './pace-calculator'
import { PillarPlanner } from './pillar-planner'
import { QuietPlanner } from './quiet-planner'
import { ReelChecker } from './reel-checker'
import { ReelsChart } from './reels-chart'
import { StuckChecker } from './stuck-checker'
import { Video } from './video'

/**
 * The booking page, with the page it was opened from as utm_source, so a booking shows where it came from.
 * The booking page passes it on to Cal.com; setters use numbers there, so these start with "web-".
 */
export const bookUrl = (page: string) => `https://book.maisondelites.com/book?utm_source=web-${page}`

const appUrl = () => process.env.APP_URL ?? ''

const CTAS: Record<Cta, { title: string; text: string; label: string; href: (page: string) => string }> = {
  general: {
    title: 'Not sure what you need?',
    text: 'Book a call. We look at where you are and where you want to go, and tell you which one fits, or that you do not need us yet.',
    label: 'Book a call',
    href: bookUrl,
  },
  campaign: {
    title: 'Want to know what this could do for you?',
    text: 'Book a call. We look at your content and your goal, and we tell you honestly if clipping is a good idea for you now.',
    label: 'Book a call',
    href: bookUrl,
  },
  branding: {
    title: 'Want help with your own personal brand?',
    text: 'Book a call. We look at your page together and tell you what we would change first.',
    label: 'Book a call',
    href: bookUrl,
  },
  clipper: {
    title: 'Ready to make your first clip?',
    text: 'See the open campaigns, with the rate and the rules on every page. Joining is free.',
    label: 'See the campaigns',
    href: () => `${appUrl()}/`,
  },
}

/** Turns **bold** and [links](url) in the copy into elements. */
export function rich(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (link)
      return (
        <a key={i} href={link[2]}>
          {link[1]}
        </a>
      )
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    return <Fragment key={i}>{part}</Fragment>
  })
}

function BlockView({ block }: { block: Block }) {
  if ('h' in block) return <h2 id={anchor(block.h)}>{block.h}</h2>
  if ('p' in block) return <p>{rich(block.p)}</p>
  if ('ul' in block)
    return (
      <ul>
        {block.ul.map((t) => (
          <li key={t}>{rich(t)}</li>
        ))}
      </ul>
    )
  if ('ol' in block)
    return (
      <ol>
        {block.ol.map((t) => (
          <li key={t}>{rich(t)}</li>
        ))}
      </ol>
    )
  if ('video' in block) return <Video {...block.video} />
  if ('chart' in block) return <ReelsChart />
  if ('calculator' in block) return <Calculator />
  if ('checker' in block) return <ReelChecker />
  if ('stuck' in block) return <StuckChecker />
  if ('followers' in block) return <FollowerCalculator />
  if ('bio' in block) return <BioBuilder />
  if ('clients' in block) return <ClientPlanner />
  if ('brief' in block) return <BriefBuilder />
  if ('hooks' in block) return <HookBuilder />
  if ('pillars' in block) return <PillarPlanner />
  if ('coach' in block) return <CoachCalculator />
  if ('moments' in block) return <MomentFinder />
  if ('quiet' in block) return <QuietPlanner />
  if ('insights' in block) return <InsightReader />
  if ('pace' in block) return <PaceCalculator />
  const { caption, head, rows } = block.table
  return (
    <div className={s.scroll}>
      <table className={s.table}>
        <caption>{caption}</caption>
        {head.some(Boolean) ? (
          <thead>
            <tr>
              {head.map((h, i) =>
                h ? (
                  <th key={i} scope="col">
                    {h}
                  </th>
                ) : (
                  <td key={i} />
                ),
              )}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row">
                    {rich(c)}
                  </th>
                ) : (
                  <td key={i}>{rich(c)}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The brand site's nav and footer around the guides and the client results. */
export function GuidesShell({
  active,
  page,
  children,
}: {
  active: 'services' | 'guides' | 'results'
  page: string
  children: ReactNode
}) {
  const b = brand()
  return (
    <div className={s.shell}>
      <PublicNav
        links={[
          { label: 'Home', href: '/' },
          { label: 'Services', href: '/services', active: active === 'services' },
          { label: 'Guides', href: '/guides', active: active === 'guides' },
          { label: 'Results', href: '/results', active: active === 'results' },
        ]}
        cta={{ label: 'Book a call', href: bookUrl(page) }}
      />
      <main className={s.main}>{children}</main>
      <Footer
        columns={footerColumns()}
        legalLine={`© ${new Date().getFullYear()} ${b.legalEntity}. All rights reserved.`}
      />
    </div>
  )
}

export function CtaBand({ kind, page }: { kind: Cta; page: string }) {
  const c = CTAS[kind]
  return (
    <aside className={s.cta}>
      <div>
        <h2>{c.title}</h2>
        <p>{c.text}</p>
      </div>
      <a href={c.href(page)}>
        {c.label} <span aria-hidden>↗</span>
      </a>
    </aside>
  )
}

export function ArticleList({ title, articles }: { title?: string; articles: Article[] }) {
  return (
    <section className={s.section}>
      {title ? <h2>{title}</h2> : null}
      <ul className={s.list}>
        {articles.map((a) => (
          <li key={a.slug}>
            <a href={articlePath(a)}>
              <span className={s.listTitle}>{a.title}</span>
              <span className={s.listText}>{a.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

const dateText = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** Who is behind a guide or result, where its numbers come from and where to report a mistake. */
function AboutPage() {
  return (
    <aside className={s.about} aria-label="Who made this page">
      <p>
        <strong>Who made this page.</strong> Maison d&apos;Élites. We coach people on personal branding, make content
        for them and run clipping campaigns, and we are paid for that. <a href="/services">See what we do</a>. Our
        numbers come from our campaigns, our clients and our founder&apos;s own account. Numbers from other people link
        to their source. Found a mistake? <a href={`mailto:${brand().contactEmail}`}>Tell us</a>.
      </p>
    </aside>
  )
}

export function ArticleView({ article }: { article: Article }) {
  const isResult = article.topic === 'Client results'
  const isServices = article.topic === 'What we do'
  const hub = isResult ? { label: 'Results', href: '/results' } : { label: 'Guides', href: '/guides' }
  return (
    <GuidesShell active={isServices ? 'services' : isResult ? 'results' : 'guides'} page={article.slug}>
      <article>
        {isServices ? null : (
          <nav aria-label="Breadcrumb" className={s.crumbs}>
            <a href={hub.href}>{hub.label}</a>
            {isResult ? null : <> / {article.topic}</>}
          </nav>
        )}
        <h1 className={s.title}>{article.title}</h1>
        <p className={s.byline}>
          Maison d&apos;Élites, updated <time dateTime={article.updated}>{dateText(article.updated)}</time>
        </p>
        <div className={s.body}>
          <p className={s.answer}>{rich(article.answer)}</p>
          {article.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
          {article.questions ? (
            <>
              <h2 id="questions">Questions people ask</h2>
              {article.questions.map(([q, a]) => (
                <Fragment key={q}>
                  <h3>{q}</h3>
                  <p>{rich(a)}</p>
                </Fragment>
              ))}
            </>
          ) : null}
          {article.sources ? (
            <>
              <h2 id="sources">Sources</h2>
              <ul>
                {article.sources.map(([label, href]) => (
                  <li key={href} className={s.sources}>
                    <a href={href} target="_blank" rel="noopener">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {isServices ? null : <AboutPage />}
        </div>
      </article>
      <CtaBand kind={article.cta} page={article.slug} />
      <ArticleList title="Read next" articles={article.next.map((p) => articleAt(p)!)} />
    </GuidesShell>
  )
}

export function HubView({
  active,
  title,
  lead,
  children,
}: {
  active: 'services' | 'guides' | 'results'
  title: string
  lead: string
  children: ReactNode
}) {
  return (
    <GuidesShell active={active} page={active}>
      <h1 className={s.title}>{title}</h1>
      <p className={s.lead}>{lead}</p>
      {children}
      <CtaBand kind="general" page={active} />
    </GuidesShell>
  )
}
