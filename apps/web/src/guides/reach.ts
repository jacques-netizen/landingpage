import type { Article } from './types'

const day = '2026-12-22'

export const REACH: Article[] = [
  {
    slug: 'reel-checker',
    topic: 'Reach on Instagram',
    title: 'Is your reel doing well? Check it against 83 real reels',
    metaTitle: 'Reel Checker: Is Your Instagram Reel Doing Well?',
    description:
      'Free, no sign-up. Fill in your views, likes, shares and new followers, and see how your reel compares with 83 real reels and what to change next.',
    answer:
      'Views alone do not tell you if a reel is good. Fill in four numbers from your insights. You see where the reel stands next to 83 reels from our founder’s own account, and which number to work on.',
    published: day,
    updated: day,
    blocks: [
      { checker: true },
      { h: 'Where to find your numbers' },
      {
        p: 'Open the reel on your phone and tap **View insights**. You need a professional account to see them. Wait three days after posting, because many reels only start to move on the second day.',
      },
      { h: 'How to read the result' },
      {
        ul: [
          '**Few views and few shares:** the opening is the first thing to change. Most people never got to your point.',
          '**Few views and many shares:** the video is good and the start is weak. Keep the content and try a new first line.',
          '**Many views and few new followers:** people enjoyed the moment and did not notice you. Make it clear who you are, in the video and in [your bio](/guides/instagram-bio).',
          '**Many views and many shares:** make a new version this week.',
        ],
      },
      { h: 'What we compare it with' },
      {
        p: 'The 83 reels are every reel Instagram listed for our founder’s account over 90 days, up to 22 December 2026. It is one account about business and content. A page about cooking or football can look different, so use it as a first check and then compare with your own last ten reels.',
      },
      { chart: 'reels' },
    ],
    questions: [
      ['Do you save my numbers?', 'No. The sum happens on your own phone or computer. Nothing is sent to us.'],
      [
        'Why are shares so important?',
        'Because they show that someone wanted another person to see it. On our founder’s account, the breakout reel was shared about 19 times as often per view as an ordinary good one. More in [our trial reels guide](/guides/instagram-trial-reels).',
      ],
    ],
    next: [
      '/guides/views-to-followers-calculator',
      '/guides/instagram-trial-reels',
      '/guides/instagram-followers-but-no-views',
    ],
    cta: 'branding',
  },
  {
    slug: 'views-to-followers-calculator',
    topic: 'Reach on Instagram',
    title: 'How many followers does a viral video bring?',
    metaTitle: 'Views to Followers Calculator With Real Reel Numbers',
    description:
      'Work out how many followers your views bring, and how many views your goal takes. Compared with real reels that brought 0.4 to 9.6 followers per 1,000 views.',
    answer:
      'Fewer than most people expect. On our founder’s own account, reels brought between 0.4 and 9.6 new followers for every 1,000 views. At those rates, 100,000 views bring somewhere between 40 and 960 followers. Fill in your own numbers to see where you stand.',
    published: day,
    updated: day,
    blocks: [
      { followers: true },
      {
        p: 'Take the numbers from one reel or, better, add up your last ten. The result is a sum and not a promise. Your next video can do much better or much worse.',
      },
      { h: 'What real views brought in' },
      {
        table: {
          caption: 'Views and new followers we have measured',
          head: ['', 'Views', 'New followers', 'Per 1,000 views'],
          rows: [
            ['Ordinary good reel, our founder', '23,876', '10', '0.4'],
            ['Breakout reel, our founder', '181,763', '1,311', '7.2'],
            ['Hubert, all reels in 30 days', '86 million', '22,028', '0.3'],
          ],
        },
      },
      {
        p: 'Look at the last two rows. Hubert had far more views than our founder’s breakout reel, and far fewer followers for each view. He still gained the most people, because the total was so large. Both are good results. They are just different kinds of growth. You can read [how Hubert got there](/results/hubert).',
      },
      { h: 'Why a big video can bring few followers' },
      {
        p: 'Someone follows you when they expect to want your next video too. A funny or surprising moment can be worth watching once without giving that feeling. The viewer enjoys it, scrolls on and never looks at your name.',
      },
      {
        p: 'So a low number does not always mean the video was bad. It often means the video was about the moment and not about you.',
      },
      { h: 'Do not take the average of the averages' },
      {
        p: 'This mistake is easy to make when you compare reels. Take the two reels of our founder in the table. Their rates are 0.4 and 7.2, so the middle of the two is 3.8. But together they had 205,639 views and brought in 1,321 followers. That is 6.4 for every 1,000 views.',
      },
      {
        p: 'The second number is the right one, because the bigger reel counts for more. Always add up all the views, add up all the new followers, and only then divide.',
      },
      { h: 'How to bring in more followers with the same views' },
      {
        ol: [
          '**Say who you are and what you do early in the video.** One short line is enough.',
          '**Make the video about your main topic.** A person who likes this one should also like the next five on your page.',
          '**Give a reason to come back.** Tell people what the next video is about, or make it a series.',
          '**Fix the first line of your profile.** It should say who you help. Our [bio builder](/guides/instagram-bio) helps you write it.',
          '**Make a new version of the reel with the best rate,** and not only of the one with the most views.',
        ],
      },
      { h: 'A ten minute check for your own page' },
      {
        ol: [
          'Open the insights of your last ten reels. Wait until each one has been online for at least three days.',
          'Write down the topic, the views and the new followers of each reel.',
          'Work out the followers per 1,000 views for each one.',
          'Put the best three next to the worst three. Look at the topic first, and then at how soon people learn who you are.',
          'Choose one difference and test it in your next three reels.',
        ],
      },
      { h: 'Followers are not customers' },
      {
        p: 'A follower may see you again, and that is useful. It is still one step away from a message or a sale. If you want clients, count those as well. Our guide on [views but no sales](/guides/views-but-no-sales) shows how one reel with 288,000 views brought in far more leads than another with 762,000.',
      },
    ],
    questions: [
      [
        'How many followers do 1 million views bring?',
        'At the rates we have measured on our founder’s account, between 400 and 9,600. That is a wide range, which is why your own rate is a better guide than anyone’s average.',
      ],
      [
        'Is it normal to get 50,000 views and only 20 followers?',
        'Yes. That is 0.4 followers for every 1,000 views, the same as an ordinary good reel on our founder’s account.',
      ],
      [
        'What is a good number of followers per 1,000 views?',
        'Our best reel brought 9.6, and our lowest brought 0.4. Those numbers come from one account about business and content. Compare yourself with your own last ten reels first.',
      ],
      [
        'Do reels only reach people who already follow me?',
        'No. Instagram says it first shows a new reel to a small group of people who do not follow you, and then shows the best ones to more people. That is why a small page can still get a big video.',
      ],
      ['Do you save my numbers?', 'No. The sum happens on your own phone or computer. Nothing is sent to us.'],
    ],
    sources: [
      [
        'Instagram: how small creators are shown to new people',
        'https://creators.instagram.com/blog/helping-creators-of-all-sizes-break-through',
      ],
    ],
    next: ['/guides/reel-checker', '/guides/views-but-no-sales', '/results/hubert'],
    cta: 'branding',
  },
  {
    slug: 'instagram-trial-reels',
    topic: 'Reach on Instagram',
    title: 'Instagram trial reels: what 83 real reels show',
    metaTitle: 'Instagram Trial Reels: Results From 83 Real Reels',
    description:
      'Trial reels stuck at 0 views, or stopping at 2,000? See the real numbers from 83 reels, what a breakout looks like, and what to check first.',
    answer:
      'Most trial reels stop somewhere between 1,000 and 2,500 views, and that is normal. A few carry the whole account. If yours sits at 0, wait 24 hours, check that your account can be recommended, and check that you did not reuse an old video.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'Our founder posts trial reels on his own account almost every day. We opened the insights on 22 December 2026 and wrote down every reel Instagram listed for the last 90 days: 83 reels, trial reels and normal reels together. Nothing was left out, including the ones that failed.',
      },
      { chart: 'reels' },
      {
        ul: [
          'The 83 reels brought in about 205,000 views together.',
          'The one in the middle got 1,800 views.',
          'The best three brought in 36 percent of all the views.',
          '19 of the 83 stayed under 1,000 views. Some were only just posted when we counted.',
        ],
      },
      {
        p: 'So if you post ten trial reels and nine of them stop at 1,500, nothing is broken. That is what posting looks like, even on an account that has had reels with hundreds of thousands of views.',
      },
      { h: 'Trial reels stuck at 0 views' },
      {
        p: 'A trial reel is shown to people who do not follow you. Instagram says it takes about 24 hours before the numbers show in the reel viewer. Go through this in order:',
      },
      {
        ol: [
          '**Wait a full day.** A 0 after one hour means nothing yet.',
          '**Open Account Status in your settings.** Trial reels only work on a public account that Instagram is allowed to recommend. If your account cannot be recommended, a trial has nowhere to go.',
          '**Ask if the video is new.** Uploading the same file again is the easiest way to get no reach. Change the clip, the first line or the edit.',
          '**Look at the format.** In our own tests, plain text cards with no face and no movement were the only format that kept ending near 0.',
        ],
      },
      { h: 'What a breakout looks like' },
      {
        p: 'We compared two trial reels from the same account. They have the same person on camera, the same kind of topic and about the same length.',
      },
      {
        table: {
          caption: 'Two trial reels from the same account',
          head: ['', 'Breakout reel', 'Ordinary good reel'],
          rows: [
            ['Views', '181,763', '23,876'],
            ['Shares', '3,473', '24'],
            ['Shares per 100 views', '1.9', '0.1'],
            ['New followers', '1,311', '10'],
          ],
        },
      },
      {
        p: 'The difference is in the shares. For every 100 views, the breakout was sent on about 19 times as often. The head of Instagram has said the same thing: when a post is shown to people who do not follow you, sends count a little more than likes.',
      },
      {
        p: 'The breakout also kept people at the start. One in four viewers skipped it in the first seconds. On a normal reel from that account, more than half skip.',
      },
      { h: 'Do not judge a trial reel on day one' },
      {
        p: 'Our breakouts often started on the second day, after a quiet first one. Give every trial 72 hours. Instagram uses the same window when you let it share a good trial with your followers by itself.',
      },
      { h: 'Ten copies of one reel is not a test' },
      {
        p: 'We once posted ten near-identical versions of the same reel. Nearly all of them stopped around 2,000 views. One got 4,277. That told us very little, because we could not see what had made the difference.',
      },
      { p: 'Change one thing at a time instead:' },
      {
        ul: [
          'the first line people hear',
          'the first picture they see',
          'the length',
          'the clip behind you, while the first line stays the same',
        ],
      },
      { h: 'A simple way to work' },
      {
        ol: [
          'Find one opening that makes people stop. Keep it.',
          'Put a different middle part under it for each new trial.',
          'After 72 hours, look at the shares first and the views second.',
          'When one breaks out, make the next version of that one. Do not start again from nothing.',
        ],
      },
    ],
    questions: [
      [
        'How many trial reels can I post a day?',
        'Instagram names no maximum in its own announcement. You do not need many. Three to five that are really different will teach you more than 20 that look the same.',
      ],
      [
        'Can my followers see a trial reel?',
        'Not in their feed and not on your profile, unless you share it with everyone. They can still find it in other ways, for example when someone sends it to them.',
      ],
      [
        'Is 2,000 views on a trial reel bad?',
        'No. It was slightly above the middle in our 83 reels. It means Instagram tested the video and people did not pass it on.',
      ],
    ],
    sources: [
      ['Instagram: how trial reels work', 'https://creators.instagram.com/blog/instagram-trial-reels'],
      ['Instagram Help: about trial reels', 'https://help.instagram.com/1013292530224018/'],
      [
        'Adam Mosseri on watch time, likes and sends',
        'https://www.socialmediatoday.com/news/instagram-shares-algorithm-insights-for-2025/738034/',
      ],
    ],
    next: ['/guides/reel-checker', '/guides/instagram-followers-but-no-views', '/guides/how-to-go-viral'],
    cta: 'branding',
  },
  {
    slug: 'instagram-followers-but-no-views',
    topic: 'Reach on Instagram',
    title: 'You have followers, but nobody sees your posts',
    metaTitle: 'Instagram Not Showing Your Posts? Here Is Why',
    description:
      'Followers but no views does not mean you are shadowbanned. See how Instagram chooses who sees a reel, and which four numbers to check on your last posts.',
    answer:
      'Followers no longer guarantee views. Instagram decides post by post, and it looks mostly at how long people watch, how many like it and how many send it to someone. A drop in views is nearly always about the first seconds of the video, and that is something you can fix.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'We hear this on many calls. Someone has 100,000 followers, and the last 20 posts barely passed 5,000 views. The first thought is a shadowban. Most of the time the reason is simpler.',
      },
      { h: 'How Instagram decides who sees a reel' },
      {
        p: 'Instagram does not have one algorithm. The feed, Stories, Explore and Reels each have their own. Reels are mostly shown to people who do not follow you. The head of Instagram named the three signals that count most everywhere: watch time, likes and sends.',
      },
      {
        ul: [
          '**Likes** count a little more for people who already follow you.',
          '**Sends** count a little more for people who do not know you yet.',
          '**Watch time** counts for both.',
        ],
      },
      { p: 'Your follower count is not on that list. An old success does not carry a new video.' },
      { h: 'Check these four numbers on your last ten reels' },
      {
        table: {
          caption: 'What to look at in the insights of a reel',
          head: ['Number', 'What it tells you', 'What to change'],
          rows: [
            ['People who skip at the start', 'If your opening works', 'The first line and the first picture'],
            ['Average watch time', 'If the middle keeps its promise', 'Cut the slow part. Move the proof forward'],
            [
              'Sends for every 100 views',
              'If people want to pass it on',
              'Say something a viewer would send to a friend',
            ],
            [
              'Views from people who do not follow you',
              'If Instagram is testing you on new people',
              'Post trial reels',
            ],
          ],
        },
      },
      {
        p: 'On our founder’s account, more than half of the viewers skip a normal reel in the first seconds. On the reels that broke out, it was between 25 and 30 percent. We have not seen a big reel on that account without that change at the start.',
      },
      {
        p: 'Instagram looks at the same moment from the other side. It calls it the **view rate**: the share of people who keep watching after the first three seconds. It first shows a new reel to a small group of people who do not follow you, and then shows the best ones to more people.',
      },
      { h: 'When something really is wrong' },
      {
        ul: [
          'Open **Account Status** in your settings. Instagram shows there if your account can be recommended and if a post broke a rule.',
          'Look at where your videos come from. Instagram gives more reach to the person who made a video than to the person who posts it again.',
          'Be honest about bought followers. They do not watch, so they pull every new post down.',
        ],
      },
      { h: 'What to do this week' },
      {
        ol: [
          'Write down the first sentence of your last ten reels. Would you stop for it if you did not know yourself?',
          'Find three videos in your field that did far better than the rest of that page. Study only the first three seconds.',
          'Remake your best old idea with a new opening and post it as a trial reel.',
          'Compare the skip numbers after three days.',
        ],
      },
    ],
    questions: [
      [
        'Can I reset my Instagram algorithm?',
        'You can reset what Instagram recommends to you. That does not change who sees your own posts. Better openings do.',
      ],
      [
        'Does posting more often help?',
        'It gives you more chances, and it helps you learn faster. It does not save a weak opening. Fix the start first and then post more.',
      ],
      [
        'What is the best time to post?',
        'It matters less than people think for reels, because a reel can keep going for days. Several of our best ones only took off on the second day.',
      ],
    ],
    sources: [
      [
        'Instagram: view rate, and how new reels are tested',
        'https://creators.instagram.com/blog/helping-creators-of-all-sizes-break-through',
      ],
      ['Instagram: ranking explained', 'https://about.instagram.com/blog/announcements/instagram-ranking-explained'],
      [
        'Adam Mosseri on watch time, likes and sends',
        'https://www.socialmediatoday.com/news/instagram-shares-algorithm-insights-for-2025/738034/',
      ],
    ],
    next: ['/guides/reel-checker', '/guides/instagram-trial-reels', '/guides/how-to-go-viral'],
    cta: 'branding',
  },
  {
    slug: 'how-to-go-viral',
    topic: 'Reach on Instagram',
    title: 'How to go viral: take apart a video that already worked',
    metaTitle: 'How to Go Viral by Studying Videos That Worked',
    description:
      'Nobody can promise a viral video. You can study why one worked. Learn to split any video into hook, body and call to action, and make your own version.',
    answer:
      'Find a video that did far better than the rest of that person’s page. Split it into three parts: the hook, the body and the call to action. Write down why each part worked. Then use the reasons, not the video, for your own audience.',
    published: day,
    updated: day,
    blocks: [
      {
        p: 'Nobody can tell you which video will go viral. What we can say after many campaigns is that a flop is easier to predict. A slow start, bad sound or a video that feels off will not travel. So take away the reasons to scroll past, and try often enough to get lucky.',
      },
      { h: 'Step 1: pick the right video to study' },
      {
        p: 'Do not start with the biggest name in your field. A famous person gets views for being famous. Look for a page with fewer than 200,000 followers where one video did much better than all the others. There, the video did the work and not the name.',
      },
      {
        p: 'Then look outside your field as well. A format that works for a chef or a mechanic is often still new to people who follow accountants.',
      },
      { h: 'Step 2: split it into three parts' },
      {
        table: {
          caption: 'The three parts of a short video',
          head: ['Part', 'Its job', 'What to write down'],
          rows: [
            ['Hook', 'Make people stop', 'The first words, the first picture and the text on screen'],
            ['Body', 'Make people stay', 'When the proof comes, and what makes you want to see the next part'],
            ['Call to action', 'Give people a next step', 'What they are asked to do, and what they get for it'],
          ],
        },
      },
      {
        p: 'The hook is worth most of your time. If people leave in the first three seconds, the rest of the video does not exist for them.',
      },
      {
        p: 'Researchers at Boston University and two other universities took apart 400 TikTok videos in this way. Of the ones that went viral, 67 percent had text on the screen, against 30 percent of the others. Wide shots, where the person is small in the picture, were rare in the viral group: 1 percent against 17. This does not prove that text makes a video travel. It is a cheap thing to test.',
      },
      { h: 'Step 3: use the reason, not the video' },
      {
        p: 'Copying a video gives you one post. Understanding it gives you a skill. We call it stealing like a surgeon: look under the skin.',
      },
      {
        p: 'Here is a real example. Our founder studied a video about a rich man with cars and a jet. The reason it worked was not the jet. It opened with a question about a face people recognise. So he asked who that person would be in his own field. He chose the streamer IShowSpeed and explained how that kind of attention is built. Two of the reels that came out of it got 288,000 and 347,000 views.',
      },
      { h: 'Step 4: keep the opening and change the rest' },
      {
        p: 'When an opening works, do not throw it away. Keep it and put a new middle part under it. On our founder’s account, two reels opened with the same line. One got 117,000 views and the other 765,000. Only the part after the opening was different.',
      },
      { h: 'Step 5: give before you ask' },
      {
        p: 'A good last line offers something first. "Comment GUIDE and I will send it to you" works better than "follow me", because the viewer gets something for it. The comments also show Instagram that people care about the video.',
      },
      { video: { id: 'VHNt8ZRDwlE', title: 'The full course: how to start a personal brand (18 minutes)' } },
    ],
    questions: [
      [
        'How many videos does it take?',
        'More than people expect. In our count of 83 reels, the best three brought in more than a third of all the views. You cannot know in advance which three.',
      ],
      [
        'Can you pay to go viral?',
        'You can pay for views. Fake views do nothing for you and can hurt the account. If you want more real people to see a video that already works, that is what ads and clipping are for.',
      ],
      [
        'Is going viral enough to get clients?',
        'No. A clip of our founder in Thailand got millions of views and brought in nothing, because nobody had a next step. Business videos with 200,000 views brought in real clients.',
      ],
    ],
    sources: [['Ling and others: what 400 TikTok videos have in common (2021)', 'https://arxiv.org/pdf/2111.02452v1']],
    next: [
      '/guides/views-to-followers-calculator',
      '/guides/instagram-trial-reels',
      '/guides/how-to-build-a-personal-brand',
    ],
    cta: 'branding',
  },
]
