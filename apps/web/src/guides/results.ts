import type { Article } from './types'

const day = '2026-12-22'
const topic = 'Client results' as const

export const RESULTS: Article[] = [
  {
    slug: 'hubert',
    topic,
    title: 'Hubert: from about 500 views to 62 million on one reel',
    metaTitle: 'Personal Brand Case Study: Hubert, 62M Views',
    description:
      'Hubert is an AI creative director nobody knew. See what he changed in his content, the numbers from 30 days, and how views became clients.',
    answer:
      'Hubert was good at his work, but nobody saw it. By his own account his reels got around 500 views. He stopped posting only what he liked, learned why other videos worked, and added a clear next step. One reel has passed 62 million views.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'Hubert’s page in numbers',
          head: ['', ''],
          rows: [
            ['Views on a reel before', 'About 500'],
            ['Best reel since', 'More than 62 million views'],
            ['Views in one period of 30 days', '86 million'],
            ['New followers in those 30 days', '22,028, which brought him to 53,015'],
            ['Brand deals', 'With names like CapCut'],
          ],
        },
      },
      { h: 'The problem' },
      {
        p: 'Hubert makes films and images with AI. He was good at it, but he only posted what he liked himself, and he did not know how to get attention.',
      },
      { h: 'What changed' },
      {
        ol: [
          '**The question.** He went from "what do I want to make?" to "what would make a stranger stop?"',
          '**The research.** He studied the best people in his field and worked out why their videos worked.',
          '**The next step.** We set up a simple way for people to get in touch, so that attention could become work.',
        ],
      },
      { h: 'What came out of it' },
      {
        p: 'In his own words, views became leads, leads became clients and clients became income. He now works as an AI creative director full time.',
      },
      { h: 'What you can take from it' },
      {
        ul: [
          'Being good at something is not enough. People have to understand it in two seconds.',
          'You can keep your style and still choose topics that people care about.',
          'A big reel is worth much more when the next step is already there.',
          'Very big views bring fewer followers for each view than you might think. Work out your own number with our [views to followers calculator](/guides/views-to-followers-calculator).',
        ],
      },
      { p: 'Reach like this is rare, and nobody can promise it. The method behind it is something you can copy.' },
    ],
    next: ['/guides/how-to-build-a-personal-brand', '/guides/personal-branding-coach', '/guides/how-to-go-viral'],
    cta: 'branding',
  },
  {
    slug: 'wale-mannywellz',
    topic,
    title: 'Wale and Mannywellz: 4.6 million views at $0.48 per 1,000',
    metaTitle: 'Music Clipping Case Study: Wale and Mannywellz',
    description:
      'One release, 4.6 million views, $0.48 per 1,000 views, and a single post with 1.4 million. See why this campaign cost so little for every view.',
    answer:
      'For a release by Mannywellz with Wale, clippers brought in 4.6 million views. The price came out at $0.48 per 1,000 views, our best price so far.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'The campaign in numbers',
          head: ['', ''],
          rows: [
            ['Views', '4.6 million'],
            ['Price per 1,000 views', '$0.48'],
            ['Best single post', '1.4 million views'],
          ],
        },
      },
      { h: 'What kept the price low' },
      {
        p: 'One post got almost a third of all the views. Each clip can only earn up to a limit. When a clip goes far past that limit, the extra views cost nothing, and the average price drops.',
      },
      {
        p: 'You cannot plan for one post to do this. You can give yourself more chances with enough clippers and enough different ideas.',
      },
      { h: 'Not every clip was accepted' },
      {
        p: 'Some clips were rejected because they did not follow the brief, or because the views looked like they came from bots. Read [how we recognise fake views](/guides/how-to-spot-fake-views).',
      },
      { h: 'What artists and labels can take from it' },
      {
        ul: [
          'A known name helps. People stop for a voice they recognise.',
          'Set a limit per clip, so that one hit works in your favour.',
          'Judge a campaign on all the clips together and not on the first five.',
        ],
      },
    ],
    next: ['/guides/music-clipping-campaigns', '/guides/clipping-campaign-cost', '/results/kojo-blak'],
    cta: 'campaign',
  },
  {
    slug: 'kojo-blak',
    topic,
    title: 'Kojo Blak: start in one city, then grow',
    metaTitle: 'Music Marketing Case Study: Kojo Blak in Ghana',
    description:
      'Kojo Blak’s team wanted more reach at home. Fan pages, one market and 2 million views at $1.30 per 1,000. Monthly listeners grew from 300,000 to 800,000.',
    answer:
      'Kojo Blak’s label and management wanted more people in Ghana to know him. We started with one market, Accra, and with fan pages made only for him. The campaign got about 2 million views, and his monthly listeners grew from about 300,000 to 800,000.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'The campaign in numbers',
          head: ['', ''],
          rows: [
            ['Views', 'About 2 million'],
            ['Price per 1,000 views', '$1.30'],
            ['Monthly listeners', 'From about 300,000 to 800,000'],
            ['Largest fan page', 'Almost 70,000 followers'],
          ],
        },
      },
      { video: { id: 'n140a7k9fQ4', title: 'Kojo Blak on working with us (2 minutes)' } },
      { h: 'Why one city' },
      {
        p: 'Views from everywhere look good in a report. They do not fill a room. When people in the same city see the same artist on several pages in the same week, they start to talk about him.',
      },
      { h: 'Why fan pages' },
      {
        p: 'Clippers made pages that were only about Kojo Blak. A page like that keeps its audience between releases. When new music came out, it went first to people who already followed because of him.',
      },
      { h: 'What happened after' },
      {
        p: 'After the campaign, Kojo Blak won Best New Artist in Ghana. That award belongs to him, his music and his team.',
      },
      { h: 'What you can take from it' },
      {
        ul: [
          'Choose the place where people already react to you.',
          'Build pages that stay useful after the first song.',
          'Note your monthly listeners before you start.',
        ],
      },
    ],
    next: ['/guides/music-clipping-campaigns', '/results/winner-man-davido', '/guides/clipping-campaign-cost'],
    cta: 'campaign',
  },
  {
    slug: 'winner-man-davido',
    topic,
    title: 'Winner Man and Davido: 10,000 to 180,000 monthly listeners',
    metaTitle: 'Song Promotion Case Study: Winner Man x Davido',
    description:
      'How Winner Man’s release with Davido went from 10,000 to 180,000 monthly listeners in a month, and what clips and playlists each did for it.',
    answer:
      'Around his release with Davido, Winner Man went from 10,000 to 180,000 monthly listeners in one month. Clips made people hear the song in their feed. Playlists helped as well.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'The release in numbers',
          head: ['', ''],
          rows: [
            ['Monthly listeners', 'From 10,000 to 180,000 in a month'],
            ['Views on the clips', 'About 1.5 million'],
            ['Likes on the clips', '97,700'],
            ['Shazams', '15,000'],
          ],
        },
      },
      { h: 'Look at the Shazams' },
      {
        p: 'Someone who opens Shazam hears a song and wants to know what it is. That is a stronger sign than a view. If you promote a song, write down your Shazam number before you start and check it every week.',
      },
      { h: 'The likes tell a story too' },
      {
        p: 'The clips got 97,700 likes on about 1.5 million views. That is more than 6 percent, and it means people enjoyed what they heard.',
      },
      { h: 'Clips and playlists do different jobs' },
      {
        p: 'Clips make people curious about ten seconds of a song. Playlists put the whole song in front of people who are already listening. With this release both happened in the same weeks, so we cannot say which part of the growth belongs to which. If you can do both, plan them together.',
      },
      { h: 'What you can take from it' },
      {
        ul: [
          'A big name on the song opens the door. The clips give people a reason to look up the other name.',
          'Track more than views: listeners, Shazams and saves.',
          'Have the artist’s own page ready before the first clip goes out.',
        ],
      },
    ],
    next: ['/guides/music-clipping-campaigns', '/results/wale-mannywellz', '/guides/clipping-campaign-cost'],
    cta: 'campaign',
  },
  {
    slug: 'wyde',
    topic,
    title: 'WYDE: thousands of sign-ups at about $1 each',
    metaTitle: 'Clipping Case Study: WYDE Sign-ups at About $1',
    description:
      'WYDE wanted people to sign up and help fight hunger. Clippers spread the message, and thousands signed up in the first weeks at about $1 each.',
    answer:
      'WYDE is a nonprofit that fights hunger through creator content. Clippers spread its message, and thousands of people signed up in the first weeks, at about $1 for each sign-up.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'The campaign in numbers',
          head: ['', ''],
          rows: [
            ['Sign-ups in the first weeks', 'Thousands'],
            ['Price per sign-up', 'About $1'],
            ['Clippers taking part', 'Thousands'],
          ],
        },
      },
      { h: 'Why this one is different' },
      {
        p: 'Most campaigns are measured in views. This one was measured in what people did after watching. For an app, a service or a cause, that is the number that matters.',
      },
      { h: 'Why we think people signed up' },
      {
        ul: [
          '**A message people want to pass on.** Helping people eat is easy to understand and easy to share.',
          '**One thing to do.** The clips led to a sign-up and to nothing else.',
          '**Many voices.** Clippers told it in their own way, on pages people already followed.',
        ],
      },
      { p: 'The project also made USA Today, and a second round is under way.' },
      { h: 'What you can take from it' },
      {
        ul: [
          'Decide on the one action before you write the brief.',
          'Make sure the page after the click says the same thing as the clip.',
          'Work out what a sign-up is worth to you, so you know what you can pay for one.',
        ],
      },
    ],
    next: ['/guides/views-but-no-sales', '/guides/clipping-vs-paid-ads', '/guides/clipping-campaign-cost'],
    cta: 'campaign',
  },
  {
    slug: 'walmart',
    topic,
    title: 'Walmart beauty box: influencers first, then clips',
    metaTitle: 'Brand Clipping Case Study: Walmart Beauty Box',
    description:
      'Influencers posted about the Walmart beauty box, and clippers turned those videos into many more. 3 million extra views at $2.30 per 1,000.',
    answer:
      'For the Walmart beauty box, influencers made the first videos. Clippers then cut those videos into new ones for other pages. The clips brought in 3 million views at $2.30 per 1,000.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'The clipping part in numbers',
          head: ['', ''],
          rows: [
            ['Views from clips', '3 million'],
            ['Price per 1,000 views', '$2.30'],
          ],
        },
      },
      { h: 'The idea' },
      {
        p: 'An influencer video is often posted once, seen by the followers of that person and then forgotten. The brand has already paid for it. Clipping gives the same video a second life on other pages.',
      },
      { h: 'Why brands pay more per view than artists' },
      {
        p: 'A brand usually has more rules about what can be said and shown. That leaves fewer possible edits, so clippers need a better rate to take part. That is one reason why $2.30 is higher than [our music campaigns](/results/wale-mannywellz).',
      },
      { h: 'How to do this with your own influencer videos' },
      {
        ol: [
          'Put the right to cut and repost the video in the agreement with the influencer, before you pay.',
          'Ask for the original file without text or music on it.',
          'Mark the three strongest moments for the clippers.',
          'Write down what nobody may say about the product.',
          'Tell clippers how to mark the post as paid content.',
        ],
      },
    ],
    next: ['/guides/clipping-vs-paid-ads', '/guides/clipping-campaign-cost', '/guides/what-is-a-clipping-agency'],
    cta: 'campaign',
  },
]
