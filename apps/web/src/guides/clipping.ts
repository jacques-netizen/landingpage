import type { Article } from './types'

const day = '2026-12-22'

export const CLIPPING: Article[] = [
  {
    slug: 'clipping-campaign-cost',
    topic: 'Clipping campaigns',
    title: 'What does a clipping campaign cost?',
    metaTitle: 'Clipping Campaign Cost: Real Prices and Calculator',
    description:
      'Real prices from finished campaigns, from $0.48 to $2.30 per 1,000 views, a calculator for your own budget, and the questions to ask before you pay.',
    answer:
      'Most clipping campaigns pay between $1 and $5 for every 1,000 views. In our own finished campaigns the price was between $0.48 and $2.30. Our campaigns start at $3,000, because a smaller budget runs out before enough pages have posted.',
    published: day,
    updated: day,
    blocks: [
      { calculator: true },
      { h: 'What real campaigns paid' },
      {
        table: {
          caption: 'Finished campaigns by Maison d’Élites',
          head: ['Campaign', 'Views', 'Price per 1,000 views'],
          rows: [
            ['[Wale and Mannywellz](/results/wale-mannywellz)', '4.6 million', '$0.48'],
            ['[Kojo Blak](/results/kojo-blak)', '2 million', '$1.30'],
            ['[Walmart beauty box](/results/walmart)', '3 million', '$2.30'],
          ],
        },
      },
      { p: 'The same work, three very different prices. That is normal. This is what moves the price:' },
      {
        ul: [
          '**How well people know you.** A known name gets views more easily, so each view costs less.',
          '**How good the material is.** Strong moments give clippers something to work with.',
          '**How strict the rules are.** Fewer allowed edits means fewer clips.',
          '**Which countries you want.** Views from one chosen country cost more than views from anywhere.',
          '**A clip that takes off.** When clips have a limit on what they can earn, every view above that limit is free for you.',
        ],
      },
      { h: 'Why very small budgets do not work' },
      {
        p: 'In our campaigns about 10 of every 100 clips bring in around 80 percent of the views. You need enough clips to find those ten. With a few hundred dollars the money is gone before that happens, and you judge the whole idea on bad luck.',
      },
      { h: 'Questions to ask before you pay anyone' },
      {
        ol: [
          'When do the clippers get paid, and for what exactly?',
          'Who checks the views, and what happens when views are fake?',
          'Is there a limit on what one clip can earn?',
          'Does the price include running the campaign, or does that come on top?',
          'What do I get to see while it runs?',
          'What happens to money that is not used?',
        ],
      },
      {
        p: 'If someone is paid the same whether people watch or not, you carry all the risk. That one question tells you most of what you need to know.',
      },
    ],
    questions: [
      [
        'Is clipping cheaper than ads?',
        'Per 1,000 views it often is, but the two do different jobs. Ads let you choose exactly who sees something and when. Read [clipping or paid ads](/guides/clipping-vs-paid-ads).',
      ],
      [
        'Can I test with a small amount first?',
        'A very small test cannot tell you much, because one good or bad clip decides the result. If your budget is under $3,000, put it into better content first.',
      ],
      [
        'Can you guarantee a number of views?',
        'We can estimate. The campaign runs until the budget is used, and you pay for views that were counted and checked.',
      ],
    ],
    next: ['/guides/clipping-vs-paid-ads', '/guides/how-to-spot-fake-views', '/results/wale-mannywellz'],
    cta: 'campaign',
  },
  {
    slug: 'what-is-a-clipping-agency',
    topic: 'Clipping campaigns',
    title: 'What is a clipping agency, and how do you choose one?',
    metaTitle: 'What Is a Clipping Agency? How to Choose One',
    description:
      'A clipping agency gets many people to post short clips of your content and pays them for views. See how it works, who it suits and seven checks before you sign.',
    answer:
      'A clipping agency gives your content to many editors, called clippers. They cut it into short videos and post them on their own pages. They are paid for views, not for posting. The agency writes the brief, checks every clip and reports to you.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'You have seen it work, even if you did not notice. You know a streamer’s best moments although you do not follow him. You saw them on five different pages. Those pages were clippers.',
      },
      { h: 'How a campaign runs' },
      {
        ol: [
          '**You hand over the content.** A podcast, a show, a music video, a launch. Usually you do not need to film anything new.',
          '**The brief is written.** What must be in the clip, what is not allowed, which countries and which kind of page.',
          '**Clippers post.** Each of them makes a version and posts it on their own page on TikTok, Instagram or YouTube Shorts.',
          '**Every clip is checked.** Does it follow the brief? Do the views look real?',
          '**Clippers are paid for the views that count.** You see the results clip by clip.',
        ],
      },
      {
        p: 'The way of paying matters most. If nobody watches a clip, nobody earns from it. The clipper wants the same thing as you.',
      },
      { h: 'When clipping is a good idea' },
      {
        table: {
          caption: 'Is it right for you now?',
          head: ['Good time', 'Too early'],
          rows: [
            [
              'You have long videos, shows or music that people already like',
              'Your content gets no reaction from the people who do see it',
            ],
            [
              'People can find, follow or buy something after they see you',
              'There is no page, no link and no offer yet',
            ],
            [
              'You want many people to know a name, a release or a launch',
              'You need an exact number of sales by a fixed date',
            ],
          ],
        },
      },
      {
        p: 'If you are in the second column, more reach will only show more people what is missing. Start with [your personal brand](/guides/how-to-build-a-personal-brand) and come back to clipping later.',
      },
      { h: 'Seven checks before you sign' },
      {
        ol: [
          'They can name finished campaigns and give the price per 1,000 views.',
          'They pay clippers for views and not for posts.',
          'A person looks at the clips, not only a tool.',
          'There is a limit on what one clip can earn, so one video cannot eat the budget.',
          'You choose which pages fit. A gospel song on a random meme page is wasted money.',
          'You can follow the campaign while it runs.',
          'They do not promise sales, streams or a viral hit. Nobody can.',
        ],
      },
      { h: 'Do the pages belong to you?' },
      {
        p: 'No. The clippers built those pages and they keep them. What stays with you is what the clips sent your way: people who follow you, look up your name or save your song. The clips stay online as well, so they can keep bringing people for months.',
      },
    ],
    questions: [
      [
        'What is the difference with an influencer?',
        'An influencer is paid to post once to their own fans. In a clipping campaign many smaller pages post many versions and are paid for the views.',
      ],
      [
        'Is clipping allowed on TikTok and Instagram?',
        'Posting clips is allowed when the owner of the content agrees. The platforms also have rules for paid content, so a good brief tells clippers how to mark their posts.',
      ],
      [
        'Can you reach one country only?',
        'You can aim for it by choosing pages with an audience there. [Kojo Blak](/results/kojo-blak) started with one city, Accra.',
      ],
    ],
    next: ['/guides/clipping-campaign-cost', '/guides/how-to-spot-fake-views', '/results/walmart'],
    cta: 'campaign',
  },
  {
    slug: 'music-clipping-campaigns',
    topic: 'Clipping campaigns',
    title: 'Music clipping campaigns: how to push a song with short clips',
    metaTitle: 'Music Clipping Campaigns: How They Really Work',
    description:
      'How artists and labels promote a song with clips on TikTok and Reels. Real campaigns, what to prepare before release day, and what you should not expect.',
    answer:
      'In a music clipping campaign, many pages post short videos with your song under them. It works best when you know the ten seconds people will remember, when you start in one place where people already like you, and when your profile is ready for new listeners.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'A song needs to be heard more than once. One video on your own page reaches some of your own followers. Fifty videos on pages your listeners already follow is how a sound starts to feel familiar.',
      },
      { h: 'Three real campaigns' },
      {
        table: {
          caption: 'Music campaigns by Maison d’Élites',
          head: ['Artist', 'What happened', 'What we take from it'],
          rows: [
            [
              '[Wale and Mannywellz](/results/wale-mannywellz)',
              '4.6 million views at $0.48 per 1,000',
              'One post alone got 1.4 million. You need enough clips to find that one',
            ],
            [
              '[Kojo Blak](/results/kojo-blak)',
              '2 million views. Monthly listeners went from about 300,000 to 800,000',
              'Start in one city and with pages made only for the artist',
            ],
            [
              '[Winner Man with Davido](/results/winner-man-davido)',
              '10,000 to 180,000 monthly listeners in a month',
              'Clips and playlists together did more than one of them alone could',
            ],
          ],
        },
      },
      { h: 'Before release day' },
      {
        ol: [
          '**Find the ten seconds.** Play the song to five people and watch which part they sing back.',
          '**Give clippers something to work with.** Live moments, studio moments, a dance, a joke or a story. A cover image is not enough.',
          '**Choose one place first.** One city or one country where people already react to you.',
          '**Clean up your profile.** New listeners look at your bio, your picture and your last post before they press play.',
          '**Write down today’s numbers.** Monthly listeners, saves, followers and Shazams. You need them to see what changed.',
        ],
      },
      { h: 'Which clips work for music' },
      {
        ul: [
          'a live moment where the crowd sings along',
          'a scene or a meme that fits the words of the song',
          'the story behind one line',
          'fans or dancers doing their own version',
        ],
      },
      {
        p: 'Let clippers make different versions. When everybody posts the same edit, people see it once and scroll past the next one.',
      },
      { h: 'What you should not expect' },
      {
        p: 'Views do not turn into streams by themselves. A video can get 50,000 views and bring in 20 followers, and that is normal. Be careful with anyone who promises a number of streams. Real people hearing your song again and again is what you can pay for. What they do next depends on the song and on what they find when they look you up.',
      },
      { video: { id: 'n140a7k9fQ4', title: 'Kojo Blak on working with us (2 minutes)' } },
    ],
    questions: [
      [
        'I have no budget. What can I do?',
        'Do the same thing small. Make ten different videos around the same ten seconds of your song and post them as [trial reels](/guides/instagram-trial-reels). You will learn which idea is worth money later.',
      ],
      [
        'When should a campaign start?',
        'Prepare the material before the release and start posting around release day, when people can save and stream the song. A song that is already out can work too, if one part of it gets a reaction.',
      ],
      [
        'Does this work for a small artist?',
        'It can. ItzDanielMichael had never passed 500 views on a song, and his campaign got about 2 million. A small artist does need good material and a profile that is ready.',
      ],
    ],
    next: ['/results/kojo-blak', '/results/wale-mannywellz', '/guides/clipping-campaign-cost'],
    cta: 'campaign',
  },
  {
    slug: 'how-to-spot-fake-views',
    topic: 'Clipping campaigns',
    title: 'How to spot fake views before you pay for them',
    metaTitle: 'How to Spot Fake Views on TikTok and Instagram',
    description:
      'Five signs that views are bought, with real numbers next to suspicious ones, and what to ask a promo service, clipper or influencer before you pay.',
    answer:
      'Look at five things together: likes compared to views, the comments, the age of the account, how long people watched and which countries they come from. One strange number means little. Three strange numbers on the same video is a clear sign.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'We pay clippers for views, so we have to catch the fake ones. These are the signs we use.',
      },
      {
        table: {
          caption: 'Real views next to suspicious ones',
          head: ['Look at', 'Usually real', 'Suspicious'],
          rows: [
            ['Likes compared to views', 'A few percent', 'Far below one percent'],
            ['Comments', 'Many, and about the video', 'Almost none, or only emojis'],
            ['Age of the account', 'A year or more', 'A few days or weeks'],
            ['Average watch time', 'More than half of a short video', 'A few percent'],
            ['Countries', 'They fit the language and the topic', 'They have nothing to do with it'],
          ],
        },
      },
      { h: 'Look at the shape of the growth' },
      {
        p: 'Bought views often come in one big jump and then stop. A real video grows, slows down and often gets a second push a day or two later. Ask for a screenshot of the views over time and not only of the total.',
      },
      { h: 'Do the sum on one video' },
      {
        p: 'Take a video with 100,000 views and 90 likes. That is 0.09 percent. Compare it with a real trial reel from our founder’s page: 23,876 views and 221 likes, which is 0.9 percent, and that was an ordinary one. The first video is ten times lower.',
      },
      {
        p: 'Be fair about it too. Some real videos get few likes, for example when a strange clip travels to people who only watch. That is why you check all five signs.',
      },
      { h: 'Ask for the insights as a recording' },
      {
        p: 'A screenshot is easy to change. Ask for a screen recording in which the person opens the app, goes to the video and scrolls through the insights. Someone with real views can do that in a minute.',
      },
      { h: 'The question that prevents most of it' },
      {
        p: 'Before you pay for any promotion, ask: **when do you get paid, and for what?** Someone who is paid before anything happens has no reason to care about what happens next. Someone who is paid after the views are checked does.',
      },
      { h: 'How we handle it' },
      {
        ul: [
          'A system flags strange growth and then a person looks at it. Clippers are paid after a person approves the clip.',
          'Every campaign has a limit on what one clip can earn, so one bad video can never take the budget.',
          'Clippers who cheat are banned.',
        ],
      },
    ],
    questions: [
      [
        'Can fake views hurt my account?',
        'Yes. The platforms remove fake activity, and people who never watch your videos make your numbers worse. Your next real post pays for it.',
      ],
      [
        'I paid for promotion and got almost nothing. What now?',
        'Work out which of two things happened. Did they disappear, or did they deliver something other than you were promised? In both cases, write down what you paid for and when, and ask for your money back in writing.',
      ],
    ],
    next: ['/guides/clipping-campaign-cost', '/guides/what-is-a-clipping-agency', '/guides/clipping-vs-paid-ads'],
    cta: 'campaign',
  },
  {
    slug: 'clipping-vs-paid-ads',
    topic: 'Clipping campaigns',
    title: 'Clipping or paid ads: which one first?',
    metaTitle: 'Clipping vs Paid Ads: Which Should You Use First?',
    description:
      'Clips find out what people like. Ads push what already works. Compare price, control and what is left afterwards, and see which one fits you right now.',
    answer:
      'Use clipping when you want many people to get to know you and you do not yet know which message works. Use ads when a message already works and you want to show it to a chosen group. Many brands do well with clips first and ads second.',
    published: day,
    updated: day,
    blocks: [
      {
        table: {
          caption: 'The main differences',
          head: ['', 'Clipping', 'Paid ads'],
          rows: [
            ['You pay for', 'Views that were counted and checked', 'Showing the ad'],
            ['It looks like', 'A normal post on someone’s page', 'An ad'],
            ['Choosing who sees it', 'Roughly, by choosing pages and countries', 'Very exactly'],
            ['When you stop paying', 'The clips stay online', 'It stops the same day'],
            [
              'Good at',
              'Making a name known and finding out what works',
              'Bringing back visitors and selling a clear offer',
            ],
            ['Weak at', 'An exact number of sales by a fixed date', 'Making something boring interesting'],
          ],
        },
      },
      { h: 'Why ads feel expensive at the start' },
      {
        p: 'An ad pushes what you give it. If you do not know yet what people like about you, you pay to find out, and that is the most expensive moment to learn it. In a clipping campaign many people try many ideas on your behalf, and you only pay for the ones that get watched.',
      },
      { h: 'Use both, in this order' },
      {
        ol: [
          'Let clippers try different openings and moments from your content.',
          'Look at which clips people shared, not only which got views.',
          'Take the best two or three to your ads, with permission from the clipper.',
          'Show the ads to people who already visited your page or your site.',
        ],
      },
      { h: 'Which one fits you now?' },
      {
        ul: [
          '**New song, show or launch:** clipping. You need many people to notice it in a short time.',
          '**Shop with a product that already sells:** ads, and clips to keep giving you new material.',
          '**App or service:** start with clips to find the message. For [WYDE](/results/wyde), clips brought in thousands of sign-ups at about $1 each.',
          '**Local business with one address:** ads, or good content on your own page. Clipping reaches too many people outside your area.',
        ],
      },
    ],
    questions: [
      [
        'Can clipping replace ads completely?',
        'For some launches it does. If you need to reach one exact group, such as people who left something in their cart, you still need ads.',
      ],
      [
        'What does each one cost?',
        'Our finished campaigns were between $0.48 and $2.30 per 1,000 views. What you pay for ads depends on your country and your field, so take the number from your own ad account and compare it. More in [what a clipping campaign costs](/guides/clipping-campaign-cost).',
      ],
    ],
    next: ['/guides/clipping-campaign-cost', '/results/wyde', '/guides/views-but-no-sales'],
    cta: 'campaign',
  },
  {
    slug: 'how-to-start-clipping',
    topic: 'For clippers',
    title: 'How to start clipping and get paid for views',
    metaTitle: 'How to Start Clipping and Get Paid for Views',
    description:
      'What clippers do, how the pay works, a sum with real rules, and how to avoid rejected clips. You need a phone, a page and patience. You never pay to join.',
    answer:
      'Choose a campaign, read the rules, make a clip, post it on your own page and send in the link. You earn an amount for every 1,000 views that count. You do not need many followers for most campaigns, and you should never pay to join one.',
    published: day,
    updated: day,
    blocks: [
      { h: 'How the pay works' },
      { p: 'Every campaign has a page with four numbers. Read them before you make anything:' },
      {
        ul: [
          '**The rate:** what you earn per 1,000 views.',
          '**The minimum:** how many views a clip needs before it earns.',
          '**The limit per clip:** the most one clip can earn.',
          '**The budget left:** when it is used up, the campaign closes.',
        ],
      },
      {
        table: {
          caption: 'An example with a rate of $2, a minimum of 10,000 views and a limit of $300',
          head: ['Your clip gets', 'You earn'],
          rows: [
            ['4,000 views', '$0, it is under the minimum'],
            ['25,000 views', '$50'],
            ['120,000 views', '$240'],
            ['1,000,000 views', '$300, the limit'],
          ],
        },
      },
      {
        p: 'Be realistic. In our campaigns about 10 of every 100 clips bring in around 80 percent of the views. Most of your clips will earn little or nothing, and a few will make up for it. Clipping is not a salary.',
      },
      { h: 'Your first week' },
      {
        ol: [
          '**Pick one kind of page.** Music, sport, business or comedy. A page about one thing is shown to the right people.',
          '**Post a few clips without a campaign.** A page that was made yesterday and only posts paid clips looks strange, to people and to reviewers.',
          '**Choose one campaign that fits your page.** One you understand is better than five you do not.',
          '**Look at clips that already did well in that campaign.** Write down how they open.',
          '**Make three clips that really differ.** Change the opening, not only the caption.',
        ],
      },
      { h: 'Why clips get rejected' },
      {
        ul: [
          'The tag, the caption or the sound from the brief is missing.',
          'The video is too short, or uses something the brief does not allow.',
          'The link was sent in too late.',
          'The post was deleted or set to private.',
          'The views do not look real. Buying views gets you banned, and you lose what you earned.',
        ],
      },
      { h: 'How to get better quickly' },
      {
        p: 'Spend most of your time on the first two seconds. Start in the middle of the action, with a face, a movement or a sentence that makes people want the next one. Our guide on [how to go viral](/guides/how-to-go-viral) shows how to study a clip that worked.',
      },
      { h: 'How to recognise a scam' },
      {
        ul: [
          'You have to pay to join or to get your money out faster.',
          'Nobody can show you the rate and the rules before you start.',
          'They ask for the password of your account. Never give it.',
          'They promise a fixed income.',
        ],
      },
    ],
    questions: [
      [
        'How many followers do I need?',
        'For most campaigns, none. Some set a minimum, and it says so on the campaign page. Short videos are mostly shown to people who do not follow you anyway.',
      ],
      [
        'What do I need to edit clips?',
        'A phone and a free editing app are enough to start. A good opening matters more than effects.',
      ],
      [
        'How old do I have to be?',
        'Our own platform is for adults. You also have to follow the age rules of TikTok, Instagram and YouTube.',
      ],
    ],
    next: ['/guides/how-to-go-viral', '/guides/how-to-spot-fake-views', '/guides/what-is-a-clipping-agency'],
    cta: 'clipper',
  },
]
