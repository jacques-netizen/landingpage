import type { Article } from './types'

const day = '2026-12-22'

export const BRANDING: Article[] = [
  {
    slug: 'how-to-build-a-personal-brand',
    topic: 'Personal branding',
    title: 'How to build a personal brand from scratch',
    metaTitle: 'How to Build a Personal Brand From Scratch',
    description:
      'A plain plan for founders, coaches and creatives: know your why, know who it is for, pick a few topics, post for 60 days and turn attention into clients.',
    answer:
      'Start with two answers: why you do this, and who it is for. Choose three topics you want to be known for. Study videos that already work, make your own versions, and post for at least 60 days. Give people one clear next step from the first day.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'Most people post when they have an idea or when they have time. They get stuck under 10,000 views. When one video finally does well, nobody follows and nobody buys. The missing part is a plan.',
      },
      { h: '1. Answer the two questions' },
      {
        p: '**Why do you do this, and why should anyone follow you?** "To get clients" is your reason, not theirs. A good answer has something you went through that your viewer is going through now.',
      },
      {
        p: '**Who are you talking to?** Describe one person. If your audience is 50 year old motorcycle riders, dance trends will not bring them to you.',
      },
      {
        p: 'Try this test. Ask someone who does not know you to look at your page for five seconds. Can they say who you are and who it is for?',
      },
      { h: '2. Pick three topics' },
      {
        p: 'Think of how you introduce yourself to a stranger. You say two or three main things. You do not list what you ate this week. A page works the same way. There is room for extras, but people should meet your main topics again and again.',
      },
      {
        table: {
          caption: 'Examples of three topics',
          head: ['You are', 'Topic 1', 'Topic 2', 'Topic 3'],
          rows: [
            [
              'A founder',
              'The problem your product solves',
              'What building it is really like',
              'How your customers changed',
            ],
            ['A coach', 'The mistake most people make', 'Your method, step by step', 'Stories of people you helped'],
            ['A creative', 'How you made it', 'Work by others that you break down', 'Working with clients'],
          ],
        },
      },
      { h: '3. Learn from videos that already work' },
      {
        p: 'You do not need to invent a format. Study people close to your own size and find out why their best video worked. Our guide on [how to go viral](/guides/how-to-go-viral) shows how to take a video apart.',
      },
      { h: '4. Post for 60 days before you judge it' },
      {
        p: 'Our founder posted every day for 60 days with almost nothing to show for it. The idea for the video that changed things came on day 59. That is one story and not a rule. The lesson is that two weeks tells you nothing.',
      },
      {
        ul: [
          'Your phone is good enough. Sound and light matter more than the camera.',
          'Keep track of two things: how many videos you posted and your views per month.',
          'When something works, make it again in a new version.',
        ],
      },
      { h: '5. Build the next step before you need it' },
      {
        p: 'Attention without a next step is wasted. Before you chase views, decide where someone goes after watching: a free guide, a message or a call. Then say it in the video. Read more in [views but no sales](/guides/views-but-no-sales).',
      },
      { h: 'What this looks like in real life' },
      {
        p: 'Hubert is an AI creative director. He says his reels used to get around 500 views, because he only made what he liked. He learned to study the best people in his field and to post for an audience. One of his reels has now passed 62 million views, and he does this full time. Read [the full story](/results/hubert).',
      },
      { video: { id: 'VHNt8ZRDwlE', title: 'The full course: how to start a personal brand (18 minutes)' } },
    ],
    questions: [
      [
        'How long does it take to build a personal brand?',
        'Plan for months. Give it at least 60 days of steady posting before you decide what works. Some people see a jump sooner, and nobody can promise you when.',
      ],
      [
        'Which platform should I start on?',
        'Start where your one person already spends time. For creatives and consumer brands that is often Instagram or TikTok. For company buyers it is often LinkedIn. You can post the same short video in more than one place.',
      ],
      [
        'I am an introvert. Can I still do this?',
        'Yes. Our founder used to be very shy. You can start with your voice over what you are making, or answer one question per video. People follow a clear idea more than a loud person.',
      ],
      [
        'Should I hire someone or do it myself?',
        'Do it yourself first if you have more time than money. Get help when you know who it is for and cannot keep up, or when you have posted for months and do not know why it is not working.',
      ],
    ],
    next: ['/results/hubert', '/guides/how-to-go-viral', '/guides/views-but-no-sales'],
    cta: 'branding',
  },
  {
    slug: 'views-but-no-sales',
    topic: 'Personal branding',
    title: 'You get views, but no sales. What is missing?',
    metaTitle: 'Views but No Sales? Fix What Happens After',
    description:
      'A view is a few seconds of attention, not a decision. See the three things that turn viewers into followers, leads and buyers, with a sum you can do today.',
    answer:
      'Views do not sell by themselves. People act when the video makes them curious about you, when there is one clear next step, and when they see you more than once. Check these three before you try to get more views.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'A clip of our founder in Thailand once got millions of views and was picked up by big pages. It made him nothing. Business videos with 200,000 views brought in clients and good contacts. The second group had somewhere to go after the video.',
      },
      { h: 'Three things that make a viewer act' },
      {
        ol: [
          '**They are curious about you, not only about the moment.** A funny clip gets a laugh. A clip that shows what you know gets a visit to your page.',
          '**There is one clear next step.** A word to comment, a link or a name to search. One, not four.',
          '**They see you more than once.** Few people buy the first time they see someone.',
        ],
      },
      { h: 'Do the sum backwards' },
      {
        p: 'Across our own campaigns, between half a percent and one percent of viewers usually do something, such as follow, click or sign up. It is what we have seen and not a promise. It still helps you plan:',
      },
      {
        table: {
          caption: 'An example, if 0.5 percent act and one in ten of those books a call',
          head: ['Views', 'People who act', 'Calls booked'],
          rows: [
            ['10,000', '50', '5'],
            ['100,000', '500', '50'],
            ['1,000,000', '5,000', '500'],
          ],
        },
      },
      {
        p: 'Put your own numbers in. If you want 500 sales and have never had more than 20 in a month, the first job is to find out where people drop out.',
      },
      { h: 'The topic decides who comes' },
      {
        p: 'We compared three reels from the same account that offered the same free guide.',
      },
      {
        table: {
          caption: 'Three reels with the same offer',
          head: ['Reel', 'Views', 'People who asked for the guide', 'Per 1,000 views'],
          rows: [
            ['Two people everyone likes', '288,000', 'About 3,100', '11'],
            ['One popular streamer', '347,000', 'About 850', '2'],
            ['A person who divides opinion', '762,000', 'About 400', '0.5'],
          ],
        },
      },
      {
        p: 'The reel with the most views brought in the fewest leads. Big numbers can hide a weak video, so count what people do and not only how many watched.',
      },
      { h: 'Check your own page' },
      {
        ul: [
          'Does the first line of your profile say who you help?',
          'Is there one link, and does it lead to what the video promised?',
          'Do you answer when someone writes to you, on the same day?',
          'Did you write down your numbers before you started? Without a before, you cannot prove an after.',
        ],
      },
    ],
    questions: [
      [
        'Can anyone guarantee sales from views?',
        'No. You control who sees it and what is waiting for them. If someone promises you a number of sales, ask what that promise is based on.',
      ],
      [
        'Should I get more views or fix my page first?',
        'Fix the page first. It costs little, and every view after that is worth more.',
      ],
    ],
    next: ['/guides/views-to-followers-calculator', '/guides/how-to-build-a-personal-brand', '/results/wyde'],
    cta: 'branding',
  },
]
