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
        p: 'Try this test. Ask someone who does not know you to look at your page for five seconds. Can they say who you are and who it is for? If they cannot, start with [your Instagram bio](/guides/instagram-bio).',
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
    next: ['/guides/instagram-bio', '/results/hubert', '/guides/views-but-no-sales'],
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
          'Does the first line of your profile say who you help? You can write it with our [bio builder](/guides/instagram-bio).',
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
    next: ['/guides/instagram-bio', '/guides/views-to-followers-calculator', '/results/wyde'],
    cta: 'branding',
  },
  {
    slug: 'instagram-bio',
    topic: 'Personal branding',
    title: 'What to put in your Instagram bio',
    metaTitle: 'What to Put in Your Instagram Bio (Free Bio Builder)',
    description:
      'Say who you help, why they can believe you and what to do next, in 150 characters. Write yours in the free bio builder and test it on three strangers.',
    answer:
      'Put three things in it: who you help and with what, one reason to believe you, and one next step. Use the name field for your name and your topic. Instagram gives you 150 characters, so every word that fits anyone can go.',
    published: '2026-12-23',
    updated: '2026-12-23',
    blocks: [
      { bio: true },
      { h: 'What each part has to do' },
      {
        p: 'Someone opens your profile because a video made them curious. They have one question: is this for me? Each part of the bio answers a piece of it.',
      },
      {
        table: {
          caption: 'The parts of a profile',
          head: ['Part', 'The question it answers', 'A common mistake'],
          rows: [
            ['Name field', 'Who is this, and about what?', 'Your name only, or a joke'],
            ['First line', 'Is this for me?', 'A list of everything you are'],
            ['Second line', 'Why should I believe you?', 'A big claim nobody can check'],
            ['Last line', 'What do I do now?', 'Three requests at once'],
            ['Link', 'Is this what I was promised?', 'A home page with no sign of the offer'],
          ],
        },
      },
      { h: 'Four bios, rewritten' },
      {
        p: 'We made these people up, so you can see the change without the names getting in the way. The first version could belong to thousands of pages. The second could belong to one.',
      },
      {
        table: {
          caption: 'Made-up examples, before and after',
          head: ['Who', 'Before', 'After'],
          rows: [
            [
              'A founder',
              'Entrepreneur. Dreamer. Building the future of food.',
              'Lunch for offices without a kitchen. I cooked the first 500 myself. See this week’s menu',
            ],
            [
              'A coach',
              'Passionate about helping people live their best life',
              'Run your first 10 km after 40. Former physiotherapist. Send me RUN for the plan',
            ],
            [
              'A singer',
              'Artist. Singer. Songwriter. Music is life.',
              'Slow soul songs for the drive home. New song out now, listen below',
            ],
            [
              'A podcast',
              'The podcast for curious minds. New episodes weekly!',
              'Farmers explain what your food costs to grow. New episode every Tuesday. Start with number 1',
            ],
          ],
        },
      },
      {
        p: 'Look at what left. "Entrepreneur", "passionate" and "curious minds" are gone, because they do not help a stranger decide. What came in is a person, a situation or a fact.',
      },
      { h: 'Help people find you in search' },
      {
        p: 'Instagram says its search tries to match what people type with usernames, bios, captions, hashtags and places. It advises a handle and profile name that fit what you post, and words in your bio that say who you are and what the page is about.',
      },
      {
        ul: [
          '**Put your topic in the name field.** "Sara Lind, sleep coach" says more than "Sara Lind".',
          '**Use the words your clients use.** Few people type "rest and recovery specialist" when they cannot sleep.',
          '**Name your city only if you work there.** A hairdresser needs it. An online coach does not.',
        ],
      },
      { h: 'What a bio can do, and what it cannot' },
      {
        p: 'A bio does not bring people in. Your videos do. Researchers in Portugal and Spain looked at the bios of 151 large Instagram accounts, all of Brazilian sports journalists. The links between what was in a bio and how the account did were small, and they think any effect is mostly indirect.',
      },
      {
        p: 'So do the bio once, do it well, and go back to your videos. On our founder’s own account, some reels brought 0.4 new followers for every 1,000 views and others brought 9.6. It was the same account each time. You can work out your own rate with the [views to followers calculator](/guides/views-to-followers-calculator).',
      },
      {
        p: 'Being clear about who is talking does seem to matter. In an experiment, 810 people saw a health post. When it came from one clear sender, such as a doctor or a parent, 13 to 17 percentage points more people said they would follow the advice than when it came from an AI chatbot or Wikipedia. That was about health advice and not about bios. It is still a good reason to say plainly who you are.',
      },
      { h: 'Test it on three strangers' },
      {
        p: 'You know too much about yourself to judge your own bio. Show your profile for five seconds to three people who do not know what you do. Then take the phone back and ask:',
      },
      {
        ol: [
          'What does this person do?',
          'Who is it for?',
          'Why would you believe them, or not?',
          'What would you tap next?',
        ],
      },
      {
        p: 'Write down their exact words. If two of the three get the first or second question wrong, change the first line. If they get the last one wrong, change the last line. Leave the rest alone, so you know what helped.',
      },
      { h: 'Before you save it' },
      {
        ul: [
          'The first line still makes sense if you cover the rest.',
          'You can prove every number and every name in it.',
          'There is one next step, and the first link leads to it.',
          'The last three videos on your page are about the topic in your bio.',
          'The profile is public. Instagram only recommends public accounts to new people.',
        ],
      },
      {
        p: 'Then follow your own link on your phone, as if you had never seen it. If the page does not show what the bio promised, fix that first. Our guide on [views but no sales](/guides/views-but-no-sales) helps with the rest of the way.',
      },
    ],
    questions: [
      [
        'How long can an Instagram bio be?',
        'Instagram allows up to 150 characters. The builder above counts spaces and new lines too.',
      ],
      [
        'How many links can I add?',
        'Instagram lets you add up to five. One is usually better, because it makes the choice for the visitor. If you need more, put the most important one first.',
      ],
      [
        'Should I use emojis or hashtags in my bio?',
        'Use an emoji if it replaces words. In the study of 151 accounts nearly everyone used them, so they do not make you stand out. Only five accounts had hashtags, which is too few to learn from.',
      ],
      [
        'Does a blue check make more people follow me?',
        'Do not count on it. In an experiment with 534 people, a post by a medical expert on X did not make people more likely to follow when it had the check. It was another platform and one kind of post, so take it as a hint.',
      ],
      [
        'What do I write if I have no results yet?',
        'Say what you are doing and since when, for example "Learning to bake bread, one loaf a day". That is true, people can follow it, and it gets stronger with time. Do not borrow a claim you cannot prove.',
      ],
      [
        'How often should I change my bio?',
        'Change the next step when your offer changes. Leave the first line alone unless the test with strangers fails or your topic changes.',
      ],
    ],
    sources: [
      ['Instagram Help: bio length', 'https://help.instagram.com/728994388226960/'],
      ['Instagram Help: links in your profile', 'https://help.instagram.com/362497417173378'],
      [
        'Instagram: how search works (2021)',
        'https://about.instagram.com/blog/announcements/break-down-how-instagram-search-works',
      ],
      [
        'Instagram: who can be recommended to new people',
        'https://creators.instagram.com/blog/instagram-recommendations-eligibility-tips-creators',
      ],
      ['Marques-Martins and Sixto-García: the bios of 151 accounts (2026)', 'https://www.mdpi.com/2673-5172/7/2/123'],
      ['Li and Shi: who do we follow online? (2025)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12597950/'],
      [
        'Neely and Witkowski: does a verification check matter? (2024)',
        'https://pmc.ncbi.nlm.nih.gov/articles/PMC11267113/',
      ],
    ],
    next: [
      '/guides/views-but-no-sales',
      '/guides/how-to-build-a-personal-brand',
      '/guides/views-to-followers-calculator',
    ],
    cta: 'branding',
  },
]
