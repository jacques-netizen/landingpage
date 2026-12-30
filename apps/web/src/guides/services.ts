import type { Article } from './types'

/** The page that lists everything Maison d'Élites sells. Offers and their wording come from the owner. */
export const SERVICES: Article = {
  slug: 'services',
  topic: 'What we do',
  title: 'Six ways we help you get attention',
  metaTitle: "Personal Branding, Content and Clipping | Maison d'Élites",
  description:
    'Personal branding coaching, done-for-you content, clipping campaigns, clipping teams built inside your company, and a member platform. See which one fits.',
  answer:
    'We help people and companies get attention and turn it into business. You can learn to do it with us, or we can do it for you. We work on your personal brand, on your content and on clipping.',
  published: '2026-12-22',
  updated: '2026-12-30',
  blocks: [
    {
      table: {
        caption: 'Start with your situation',
        head: ['Where you are now', 'What fits'],
        rows: [
          ['You want to learn it and post yourself, with others around you', 'Group coaching'],
          ['You want someone to look at your brand with you, one to one', 'One-to-one coaching'],
          ['You have a business to run and no time to make content', 'Done-for-you content'],
          ['You have a launch, a show or a release that many people must see', 'A clipping campaign'],
          ['You want your own clipping team, inside your company or label', 'Build and release'],
          ['You want to start small and at your own pace', 'The member platform'],
        ],
      },
    },
    {
      p: 'Not sure if you should pay for coaching at all? Our guide [do you need a personal branding coach?](/guides/personal-branding-coach) says when to keep your money, and it has a sum to do first.',
    },
    { h: 'Personal branding coaching, in a group' },
    {
      p: 'You do the work and we coach you. There are live group calls, templates to work from and feedback on your content. Founders, coaches, artists and creatives learn from each other’s pages as well as their own.',
    },
    {
      p: '**Good for you if** you are ready to post and want a clear plan, and you do not want to work it out alone.',
    },
    { h: 'Personal branding coaching, one to one' },
    {
      p: 'You work directly with our founder on what you stand for, who you talk to, what you post and what people can do after they see you. You choose two or four calls a month, and you can join the group calls too.',
    },
    {
      p: '**Good for you if** your brand is close to your income and you want personal attention. [Hubert](/results/hubert) worked with us on his personal brand and went from about 500 views a reel to 62 million on one.',
    },
    { h: 'Done-for-you content' },
    {
      p: 'We plan, script, edit and post your short videos. You show up to film and stay the face of it.',
    },
    {
      p: '**Good for you if** you run a business, a coaching programme or a brand, and content keeps falling off your list.',
    },
    { h: 'Clipping campaigns' },
    {
      p: 'Many creators cut your best moments into short videos and post them on their own pages. They are paid for the views, and every clip is checked first. It works for brands, shows, [podcasts](/guides/how-to-clip-a-podcast), apps, artists and labels.',
    },
    {
      p: '**Good for you if** people like what you make and far too few of them have seen it. Look at [Walmart](/results/walmart), [WYDE](/results/wyde) and [Wale and Mannywellz](/results/wale-mannywellz), or work out [what a campaign costs](/guides/clipping-campaign-cost).',
    },
    { h: 'Build and release: your own clipping team' },
    {
      p: 'We build a clipping team and its way of working inside your company or label, train your people and hand it over. After that it is yours to run.',
    },
    {
      p: '**Good for you if** you have content every week and would rather own the system than pay for a new campaign each time.',
    },
    { h: 'The member platform' },
    {
      p: 'Lessons on content, personal branding and clipping that you follow in your own time, group calls, and the option to start your own clipping campaign with our clippers.',
    },
    {
      p: '**Good for you if** you want to learn how to run it yourself, including your own clipping campaigns, before you spend more.',
    },
    { h: 'Learn it, or have it done?' },
    {
      table: {
        caption: 'The difference in short',
        head: ['', 'With you', 'For you'],
        rows: [
          ['Who makes the content', 'You', 'We do, and you film'],
          ['What you need most', 'A few hours every week', 'A budget'],
          ['What you keep', 'The skill', 'Your time'],
          ['Ours', 'Coaching, build and release, the platform', 'Done-for-you content, clipping campaigns'],
        ],
      },
    },
    { h: 'The order that usually works' },
    {
      p: 'First make it clear who you are and what people can do after they see you. Then make content that people react to. Then put more people in front of it. If you start with reach and the first two are missing, more people will see that something is missing. If you already have the first two, you can start with a campaign today.',
    },
  ],
  questions: [
    [
      'What does it cost?',
      'It depends on which one you need. Clipping campaigns start at $3,000. For everything else you get a price on the call, once we know your goal.',
    ],
    [
      'Can I combine them?',
      'Yes. Coaching goes well with a campaign, because the campaign then brings people to a page that is ready for them.',
    ],
    [
      'I do not know which one I need. What now?',
      'Book a call. If the answer is that you should not buy anything yet, we will tell you that.',
    ],
  ],
  next: ['/results/hubert', '/guides/how-to-build-a-personal-brand', '/guides/clipping-campaign-cost'],
  cta: 'general',
}
