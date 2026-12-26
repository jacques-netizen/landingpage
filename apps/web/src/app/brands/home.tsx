import { brand } from '@mde/config'
import { Footer, PublicNav } from '@mde/ui'
import { footerColumns } from '@/components/public-page'
import { ReelsChart } from '@/guides/reels-chart'
import { bookUrl, rich } from '@/guides/view'
import { HomeVideo } from './home-video'
import s from './home.module.css'

// The home page of maisondelites.com, rebuilt on 2026-12-26 from docs/seo/homepage-research.md. Every number is
// also on /results, /guides or the page it replaced. The earlier page is still in src/designed/brands.tsx and
// comes back with BRAND_HOME=classic.

const BOOK = bookUrl('home')

const OFFERS = [
  {
    title: 'We do it with you',
    items: [
      [
        'Group coaching',
        'personal-branding-coaching-in-a-group',
        'You build your personal brand with live group calls, templates and feedback on what you post.',
      ],
      [
        'One-to-one coaching',
        'personal-branding-coaching-one-to-one',
        'You work directly with our founder on your brand and your content, with two or four calls a month.',
      ],
      [
        'Build and release',
        'build-and-release-your-own-clipping-team',
        'We build a clipping team inside your company or label, train your people and hand it over.',
      ],
      [
        'The member platform',
        'the-member-platform',
        'Lessons on content, personal branding and clipping that you follow at your own pace.',
      ],
    ],
  },
  {
    title: 'We do it for you',
    items: [
      [
        'Done-for-you content',
        'done-for-you-content',
        'We plan, script, edit and post your short videos. You only show up to film.',
      ],
      [
        'Clipping campaigns',
        'clipping-campaigns',
        'Many creators cut your best moments into short videos and post them on their own pages. They are paid for the views.',
      ],
    ],
  },
] as const

const RESULTS = [
  [
    'Winner Man and Davido',
    '10,000 to 180,000',
    'monthly listeners in one month. Clips and playlists did it together.',
    '/results/winner-man-davido',
  ],
  ['Wale and Mannywellz', '4.6 million', 'views on one release, at $0.48 per 1,000.', '/results/wale-mannywellz'],
  ['Walmart', '3 million', 'views on clips of the beauty box, at $2.30 per 1,000.', '/results/walmart'],
  ['WYDE', 'About $1', 'for each sign-up, with thousands of sign-ups in the first weeks.', '/results/wyde'],
] as const

const PRICES = [
  ['First campaign', '$3K to $10K'],
  ['Campaigns that keep running', '$10K to $50K'],
  ['Several markets or large volume', 'Custom'],
] as const

const QUESTIONS = [
  [
    'Do I need a big following first?',
    'No. Hubert’s reels got around 500 views when he started. What you need is something you are good at, and the will to look at what people react to.',
  ],
  [
    'Can you promise me views, followers or sales?',
    'No, and be careful with anyone who does. We can show you what happened for other clients and tell you what we would try first for you.',
  ],
  [
    'How do I know the views are real?',
    'Every clip is checked before its views count, and you see a link to every approved post. This is [how we recognise fake views](/guides/how-to-spot-fake-views).',
  ],
  [
    'I do not know which one I need. What now?',
    'Book a call and tell us where you want to go. If you should not buy anything yet, we will tell you that.',
  ],
] as const

const TOOLS = [
  ['Check a reel', 'See how your reel did next to 83 of ours.', '/guides/reel-checker'],
  ['Views to followers', 'Work out how many views your follower goal takes.', '/guides/views-to-followers-calculator'],
  ['Write your Instagram bio', 'Fill in three lines and see what is missing.', '/guides/instagram-bio'],
  ['Get clients from Instagram', 'Find the step where you lose people.', '/guides/get-clients-from-instagram'],
  ['Write a clipping brief', 'Answer a few questions and copy the brief.', '/guides/clipping-campaign-brief'],
] as const

export function BrandHome({ creatorHomeHref }: { creatorHomeHref: string }) {
  const b = brand()
  return (
    <div className={s.page}>
      <PublicNav
        links={[
          { label: 'Services', href: '/services' },
          { label: 'Results', href: '/results' },
          { label: 'Guides', href: '/guides' },
          { label: 'Creators', href: creatorHomeHref },
        ]}
        cta={{ label: 'Book a call', href: BOOK }}
      />
      <main>
        <header className={s.hero}>
          <h1>Get seen by the people you want to reach</h1>
          <div className={s.heroText}>
            <p>
              We help founders, coaches, brands, artists and labels with their personal brand, their short videos and
              clipping campaigns. Learn it with us, or have it done for you.
            </p>
            <a className={s.button} href={BOOK}>
              Book a call to get seen
            </a>
            <p className={s.small}>500M+ views so far, for names like Walmart, Davido and Wale.</p>
          </div>
          <figure className={s.heroFigure}>
            <HomeVideo id="n140a7k9fQ4" title="Kojo Blak on working with us" label="Hear it from Kojo Blak, 2 min" />
            <figcaption>
              Our founder with Kojo Blak, who went from about 300,000 to 800,000 monthly listeners.{' '}
              <a href="/results/kojo-blak">How that happened</a>
            </figcaption>
          </figure>
        </header>

        <section className={s.logos} aria-label="Campaigns for">
          <img src="/home/walmart.webp" alt="Walmart" width={507} height={120} style={{ height: 30 }} />
          <img src="/home/sony.webp" alt="Sony" width={682} height={120} style={{ height: 22 }} />
          <img src="/home/defjam.webp" alt="Def Jam" width={153} height={120} style={{ height: 56 }} />
          <img src="/designed/logos/wyde.svg" alt="WYDE" width={64} height={64} style={{ height: 64 }} />
        </section>

        <section className={s.section} id="services">
          <h2>Six ways to work with us</h2>
          <div className={s.offers}>
            {OFFERS.map((g) => (
              <div key={g.title}>
                <h3>{g.title}</h3>
                <ul>
                  {g.items.map(([name, id, text]) => (
                    <li key={id}>
                      <a href={`/services#${id}`}>{name}</a>
                      <p>{text}</p>
                    </li>
                  ))}
                </ul>
                {g.title === 'We do it for you' ? (
                  <div className={s.unsure}>
                    <p>
                      Not sure which one fits? Tell us where you want to go, and we will tell you what we would start
                      with.
                    </p>
                    <a className={s.button} href={BOOK}>
                      Book a call
                    </a>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className={s.dark} id="case-studies">
          <div className={s.inner}>
            <h2>What changed for our clients</h2>
            <div className={s.lead}>
              <p className={s.shift}>
                <span className={s.from}>500 views, then</span>
                <span className={s.to}>62 million</span>
              </p>
              <div>
                <p>
                  Hubert is an AI creative director whose reels got around 500 views. He changed what he posted, and one
                  reel has now passed 62 million. In 30 days he gained 22,028 followers. Brand deals followed, with
                  names like CapCut.
                </p>
                <a href="/results/hubert">Read what Hubert changed</a>
              </div>
            </div>
            <ul className={s.results}>
              {RESULTS.map(([name, number, text, href]) => (
                <li key={href}>
                  <a href={href}>
                    <span className={s.who}>{name}</span>
                    <span className={s.number}>{number}</span>
                    <span className={s.what}>{text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${s.section} ${s.advice}`}>
          <div>
            <h2>Something you can use today</h2>
            <p>
              Look at your last ten videos together before you judge any of them. Our founder posted 83 reels in 90
              days. Three of them brought 36 percent of all the views, and the one in the middle got 1,800.
            </p>
            <p>
              So a weak video says very little. Find the one people reacted to most, work out why, and make the next few
              from that idea.
            </p>
            <a href="/guides/how-to-go-viral">More on how videos spread</a>
          </div>
          <ReelsChart />
        </section>

        <section className={`${s.section} ${s.split}`}>
          <h2>What happens when you book</h2>
          <ol className={s.steps}>
            <li>
              <strong>You pick a time.</strong> The calendar opens straight away.
            </li>
            <li>
              <strong>Someone from our team calls you.</strong> It is a short call to hear what you are building and
              what fits your budget.
            </li>
            <li>
              <strong>We plan it with you on the main call.</strong> We look at where you are now and tell you what we
              would do first.
            </li>
          </ol>
        </section>

        <section className={`${s.section} ${s.split}`} id="pricing">
          <h2>What it costs</h2>
          <div>
            <table className={s.prices}>
              <caption>Clipping campaigns</caption>
              <tbody>
                {PRICES.map(([what, price]) => (
                  <tr key={what}>
                    <th scope="row">{what}</th>
                    <td>{price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Only views that pass our check are paid for. See{' '}
              <a href="/guides/clipping-campaign-cost">what your budget could bring</a>.
            </p>
            <p>For coaching, content and everything else you get a price on the call, once we know your goal.</p>
          </div>
        </section>

        <section className={`${s.section} ${s.split}`}>
          <h2>Questions people ask first</h2>
          <div className={s.questions}>
            {QUESTIONS.map(([q, a]) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{rich(a)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={`${s.section} ${s.split}`}>
          <div>
            <h2>Free tools and guides</h2>
            <p>
              <a href="/guides">See all guides</a>
            </p>
          </div>
          <ul className={s.tools}>
            {TOOLS.map(([name, text, href]) => (
              <li key={href}>
                <a href={href}>{name}</a>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={s.close}>
          <div className={s.inner}>
            <h2>Get seen by the people you want to reach</h2>
            <div>
              <a className={s.buttonLight} href={BOOK}>
                Book a call to get seen
              </a>
              <p>
                Rather write? <a href={`mailto:${b.contactEmail}`}>{b.contactEmail}</a>
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer
        columns={footerColumns()}
        legalLine={`© ${new Date().getFullYear()} ${b.legalEntity}. All rights reserved.`}
      />
    </div>
  )
}
