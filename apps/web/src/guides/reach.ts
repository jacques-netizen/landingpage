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
    updated: '2027-01-01',
    blocks: [
      { checker: true },
      { h: 'Where to find your numbers' },
      {
        p: 'Open the reel on your phone and tap **View insights**. You need a professional account to see them. Wait three days after posting, because many reels only start to move on the second day.',
      },
      { h: 'How to read the result' },
      {
        ul: [
          '**Few views and few shares:** the opening is the first thing to change. Most people never got to your point. Our [hook builder](/guides/instagram-reel-hooks) gives you six new first lines. If many of your reels end here, see [reels stuck at 200 views](/guides/reels-stuck-at-200-views).',
          '**Few views and many shares:** the video is good and the start is weak. Keep the content and try a new first line. To see if the opening or the middle is the weak part, [compare two of your reels](/guides/instagram-reel-insights).',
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
    updated: '2027-01-02',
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
        p: 'So if you post ten trial reels and nine of them stop at 1,500, nothing is broken. That is what posting looks like, even on an account that has had reels with hundreds of thousands of views. If yours stop at a few hundred, check if it is [luck or a pattern](/guides/reels-stuck-at-200-views). You can also work out [how many posts it takes until one stands out](/guides/how-long-to-build-a-personal-brand).',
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
    slug: 'instagram-reel-hooks',
    topic: 'Reach on Instagram',
    title: 'Reel hooks: examples, and how to write your own',
    metaTitle: 'Instagram Reel Hooks: Examples and a Free Hook Builder',
    description:
      'Fill in four facts and get six opening lines for your reel. With weak hooks rewritten, real numbers from our own reels and what research says about openings.',
    answer:
      'A hook is the first thing people hear and see in a video. A good one makes clear in about three seconds who the video is for and what they will find out. Say the problem, leave one thing open, and answer it in the video. Skip the greeting.',
    published: '2026-12-26',
    updated: '2027-01-01',
    blocks: [
      { hooks: true },
      { h: 'Why the first line decides so much' },
      {
        p: 'On our founder’s account, more than half of the viewers skip a normal reel in the first seconds. On the reels that broke out, it was between 25 and 30 percent.',
      },
      {
        p: 'Here is what that does. Say 1,000 people see your reel. If half of them skip, 500 are left to hear your point. If a quarter skip, 750 are left. The video after the opening is the same, and half as many people more get to see it.',
      },
      {
        p: 'Other people measured the same thing. Researchers looked at 9.2 million video views from 347 TikTok users who shared their own data. Of all views, 24 percent stopped before a fifth of the video had played, and 45 percent reached the end. In a smaller test with 50 people and 100 YouTube Shorts, about 70 percent of the views stopped before a fifth.',
      },
      { h: 'Six kinds of hooks' },
      {
        table: {
          caption: 'When to use each kind of opening',
          head: ['Kind', 'Good for', 'What goes wrong'],
          rows: [
            [
              'Name the problem',
              'Nearly every topic. Start here',
              'The problem is too general, such as “sleep is hard”',
            ],
            [
              'Ask what they do now',
              'Things people do every day without thinking',
              'A question everyone answers with no. Then they scroll on',
            ],
            [
              'Start with the mistake',
              'Topics where most advice is the same',
              'You call people stupid, or you never say what to do instead',
            ],
            ['Show a test', 'Things you can film, with a result', 'You did not really do the test'],
            [
              'Say who it is for',
              'A small group that is rarely spoken to',
              'The group is everyone, so nobody feels meant',
            ],
            [
              'Start with your work',
              'Advice that people have to trust',
              'It turns into a list of titles, and the viewer is not in it',
            ],
          ],
        },
      },
      { h: 'Weak hooks, rewritten' },
      {
        p: 'These examples are made up. In each one, the second line says something the first line only promised.',
      },
      {
        table: {
          caption: 'The same video with a better first line',
          head: ['Who', 'Weak', 'Better'],
          rows: [
            [
              'A bakery owner',
              'Hi everyone, today I want to talk about pricing',
              'I sold this cake for $40 and lost money on it',
            ],
            [
              'A personal trainer',
              'This one tip will change your life',
              'Your knees hurt on the stairs. Try this for ten seconds',
            ],
            [
              'A designer',
              'Three secrets of good menus',
              'People read this corner of a menu first, and yours is empty',
            ],
            ['A singer', 'My new song is out now, link in bio', 'I wrote this line the night my father called me back'],
            [
              'A software founder',
              'We are excited to launch our new app',
              'You type the same address 20 times a week. Watch this',
            ],
          ],
        },
      },
      {
        p: 'Three things changed. The greetings and announcements are gone. There is something you can picture: a cake, a staircase, a corner of a page. And one question stays open, so there is a reason to keep watching.',
      },
      { h: 'How much should you leave open?' },
      {
        p: 'You often hear that a hook must hide something. Research gives a more careful answer: leave one thing open, and make the rest clear.',
      },
      {
        ul: [
          '**Too vague does not work, and too complete does not either.** Researchers at Cornell went through 8,977 headline tests from one news site. When all the headlines in a test were vague, a more specific one got more clicks. When they were already very specific, saying even more got fewer.',
          '**People want the missing piece when they already know a part.** In two experiments with 235 and 229 people, readers saw how much they already knew about a chapter. Those who knew about a third chose to read it more often than people who were shown nothing. Those who knew all of it chose it less often.',
          '**Hiding too much can cost you shares.** In a study of 19,386 articles that news sites posted on Twitter, headlines that held back information to get a click were shared and liked less, also when similar ones were compared.',
        ],
      },
      {
        p: 'These studies were about text and not about reels, so use them as a direction. For a video we would do it like this: name the subject and the person it is for, and keep only the answer for later.',
      },
      { h: 'The hook is also a picture' },
      {
        p: 'The first picture arrives before the first word does, and some viewers have the sound off. Check three things before you post.',
      },
      {
        ol: [
          '**Watch the first three seconds without sound.** Can a stranger say what the video is about? If not, put the first line on the screen as text.',
          '**Start inside the action.** Cut the part where you sit down, breathe in or reach for the camera.',
          '**Show the thing you talk about.** If the line is about a cake, the cake is in the first picture.',
        ],
      },
      { h: 'A good hook does not save a weak video' },
      {
        p: 'Two reels on our founder’s account opened with the same line. One got 117,000 views and the other 765,000. Only the part after the opening was different. A hook buys you a few seconds, and then the video has to keep its promise.',
      },
      {
        p: 'Be careful with anyone who sells you a list of hooks that always work. Researchers in Nanjing and Rotterdam measured 24 things about the words in 3,392 short videos and their titles. Together, those could not predict how many likes, shares or comments a new video would get. One small pattern was left: titles that stick to one subject got more likes. They did not measure the first picture, the music or the editing.',
      },
      { h: 'How to test a hook' },
      {
        ol: [
          'Write six openings for one video with the builder above. Say them out loud and cut every word you do not miss.',
          'Pick the two that are most different from each other.',
          'Film both and keep everything after the opening the same.',
          'Post them as [trial reels](/guides/instagram-trial-reels), so people who do not follow you see them first.',
          'After three days, compare how many people skipped at the start. Look at the views second.',
          'Keep the better opening and test a new middle part under it.',
        ],
      },
      {
        p: 'Instagram shows a number for this in the insights of a reel. It calls it the **skip rate**: the share of views that ended in the first three seconds. Lower is better. One test with two videos can still be luck, so see [how big the gap has to be](/guides/instagram-reel-insights) and look for the kind of opening that wins again and again.',
      },
    ],
    questions: [
      [
        'How long should a hook be?',
        'Short enough to make sense in about three seconds. If you speak 150 words a minute, that is seven or eight words. The sentence can go on after that, as long as the first words work alone.',
      ],
      [
        'Can I use a hook from someone else?',
        'Use the idea behind it and not the exact words. Ask what made you stop: a question, a number, a face you know. Then write your own line about your own subject. Our guide on [how to go viral](/guides/how-to-go-viral) shows how to take a video apart.',
      ],
      [
        'Should I say my name first?',
        'No. Start with the viewer, and say who you are once they have a reason to care. One short line a little later is enough.',
      ],
      [
        'Are question hooks good?',
        'They work when the viewer does not know the answer yet and wants it. “Do you want more clients?” is easy to scroll past, because the answer is always yes. “What do you say when a client asks for a discount?” makes someone think.',
      ],
      [
        'Can I use the same hook again?',
        'Yes. When an opening keeps people watching, put a new middle part under it. Do not upload the same video again.',
      ],
      ['Do you save what I type?', 'No. The lines are made on your own phone or computer. Nothing is sent to us.'],
    ],
    sources: [
      ['Zannettou and others: 9.2 million TikTok views shared by 347 users (2024)', 'https://arxiv.org/pdf/2301.04945'],
      ['Vu and others: how long 50 people watched 100 YouTube Shorts (2026)', 'https://arxiv.org/pdf/2603.22663'],
      [
        'Aubin Le Quéré and Matias, Cornell: when curiosity gaps backfire (2025)',
        'https://pmc.ncbi.nlm.nih.gov/articles/PMC11704130/',
      ],
      [
        'Frede and others: showing people what they do not know yet (2026)',
        'https://pmc.ncbi.nlm.nih.gov/articles/PMC13155094/',
      ],
      [
        'Mukherjee, Dutta and De Bruyn: clickbait, likes and shares (2022)',
        'https://pmc.ncbi.nlm.nih.gov/articles/PMC8799425/',
      ],
      [
        'Xu and Wang: do the words of a hook predict reactions? (2026)',
        'https://www.frontiersin.org/journals/communication/articles/10.3389/fcomm.2026.1863794/pdf',
      ],
      [
        'Instagram: view rate, and how new reels are tested',
        'https://creators.instagram.com/blog/helping-creators-of-all-sizes-break-through',
      ],
    ],
    next: ['/guides/how-to-go-viral', '/guides/instagram-trial-reels', '/guides/reel-checker'],
    cta: 'branding',
  },
  {
    slug: 'instagram-reel-insights',
    topic: 'Reach on Instagram',
    title: 'How to read reel insights: is it the opening or the middle?',
    metaTitle: 'Reel Insights: Skip Rate and Watch Time Explained',
    description:
      'Compare two of your reels and see if the opening or the middle made the difference. With real skip rates and the gap that can still be luck.',
    answer:
      'Read the skip rate first. It tells you if the opening works. Then look at the average watch time, but not on its own: people who skip pull it down, so a good middle part can hide behind a weak opening. The tool below takes the two apart.',
    published: '2027-01-01',
    updated: '2027-01-01',
    blocks: [
      { insights: true },
      { h: 'What the two numbers mean' },
      {
        p: '**Skip rate** is the share of views from people who left in the first three seconds. Instagram counts the first time the reel starts for someone, and not the times it plays again. A lower number is better.',
      },
      {
        p: '**Average watch time** is how long people watch on average, in seconds. Everybody is in that number, also the people who left after one second. That is why it can fool you.',
      },
      {
        p: 'You may still read about the **view rate**. That was the other side of the same number: the share of people who kept watching after three seconds. In August 2025 Instagram said that the skip rate would replace it.',
      },
      { h: 'A higher watch time can hide a weaker video' },
      {
        p: 'This is the made-up example in the tool. Both reels are 30 seconds long.',
      },
      {
        table: {
          caption: 'Two reels of 30 seconds',
          head: ['', 'First reel', 'Second reel'],
          rows: [
            ['Average watch time', '8 seconds', '10 seconds'],
            ['Skip rate', '55 percent', '28 percent'],
            ['Watched by the people who stayed', 'About 16 seconds', 'About 13 seconds'],
          ],
        },
      },
      {
        p: 'With only the first row, you would say the second reel is better and copy all of it. The last row tells another story. The second reel won at the start. Once people stayed, the first reel kept them longer.',
      },
      {
        p: 'So there are two good parts here, in two different videos. We would put the second opening on the first middle part and test that. It stays a test. A strong opening also keeps people who are only a little interested, and some of them leave a bit later. That alone can make a middle part look weaker.',
      },
      { h: 'What is a good skip rate?' },
      {
        p: 'We found no official number from Instagram. On our founder’s own account, more than half of the views on a normal reel end in the first three seconds. On the reels that broke out it was between 25 and 30 percent. That is one account about business and content, so your own last ten reels are a better measure than ours.',
      },
      { h: 'What is a good average watch time?' },
      {
        p: 'That depends mostly on the length. Researchers at the Australian National University looked at 5.3 million YouTube videos. The length alone explained more than 58 percent of the differences in how much of a video people watched. Those were mostly long videos from 2016, so the exact number is not about reels. The rule is still useful: compare a 15 second reel with other reels of 15 seconds, and never with one of 60.',
      },
      { h: 'How big does the gap have to be?' },
      {
        p: 'Two reels never have exactly the same skip rate. A part of the gap is luck, and with few views it is a large part. We worked out how far two equally good openings can lie apart by chance alone.',
      },
      {
        table: {
          caption: 'Gap in skip rate that can still be luck',
          head: ['Views on each reel', 'Gap that can be luck'],
          rows: [
            ['200', 'Up to 10 points'],
            ['500', 'Up to 6 points'],
            ['1,000', 'Up to 4 points'],
            ['5,000', 'Up to 2 points'],
          ],
        },
      },
      {
        p: 'So 50 against 44 percent says nothing at 200 views, and it says something at 5,000. The sum is for a skip rate near 50 percent and would hold in 95 of 100 cases, if the same kind of people saw both reels. That last part is never quite true, because one reel may reach more of your followers. Look for a kind of opening that wins several times.',
      },
      { h: 'Read your insights in this order' },
      {
        ol: [
          '**Wait three days.** Meta writes in its guide for developers that these numbers can be up to 48 hours behind, and many reels start slowly.',
          '**Skip rate.** If it is above your usual number, work on the opening. Nothing later in the video can fix it.',
          '**Watch time of the people who stayed.** The tool works it out. If it is low for the length, the middle does not keep the promise of the opening.',
          '**The line in the retention chart.** It always goes down. Look for the place where it drops faster, and watch what you say there.',
          '**Shares and new followers.** They tell you if the video did something for people. Our [reel checker](/guides/reel-checker) compares both with real reels.',
        ],
      },
      { h: 'What to change' },
      {
        table: {
          caption: 'Four results and the next step',
          head: ['Opening', 'Middle', 'Do this next'],
          rows: [
            ['Weak', 'Good', 'Keep the video and write [two new first lines](/guides/instagram-reel-hooks)'],
            ['Good', 'Weak', 'Keep the opening. Cut the slow part and bring the answer forward'],
            ['Good', 'Good', 'Make a new version this week. Keep the opening and change the part after it'],
            ['Weak', 'Weak', 'Leave it. Start from an idea that already worked for you'],
          ],
        },
      },
      {
        p: 'Here is what a new middle part can do. Two reels on our founder’s account opened with the same line. One got 117,000 views and the other 765,000. Only the part after the opening was different.',
      },
      { h: 'How the tool does the sum' },
      {
        p: 'Instagram does not show when exactly people skipped, only that it was in the first three seconds. We count one and a half seconds for each of them, take that out of the average, and share the rest among the people who stayed. In the example that is 8 seconds minus 0.8, divided by 45 percent, which makes about 16.',
      },
      {
        p: 'The tool then does the sum again as if everybody had left at once, and as if everybody had left after three seconds. It only names a better middle part when all three sums agree and the gap is at least one second. For the openings it wants a gap of five points, which is a little more than luck gives at 1,000 views.',
      },
    ],
    questions: [
      [
        'Where do I find the skip rate of a reel?',
        'Open the reel in the Instagram app and tap **View insights**. You need a professional account.',
      ],
      [
        'Can the average watch time be longer than the reel?',
        'Yes. Meta counts the time people spend on playing a reel again in the total watch time. A short reel that people play twice can end up above its own length.',
      ],
      [
        'Why is my skip rate high when my followers like my videos?',
        'Reels are mostly shown to people who do not follow you. They do not know you yet, so they decide faster. Say what the video is about before you say who you are.',
      ],
      [
        'Which number matters most?',
        'For reach we look at the skip rate first and the shares second. For your business neither is enough. Look at who writes to you after the video, as in our guide on [views but no sales](/guides/views-but-no-sales).',
      ],
      [
        'Does this work for TikTok and YouTube Shorts?',
        'The thinking is the same: take the people who left at the start apart from the people who stayed. The apps count in different ways, so do not compare a number from one app with a number from another.',
      ],
      ['Do you save my numbers?', 'No. The sum happens on your own phone or computer. Nothing is sent to us.'],
    ],
    sources: [
      [
        'Meta: how the skip rate and the watch time of a reel are counted (2026)',
        'https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights',
      ],
      [
        'Social Media Today: Instagram adds the retention chart and the skip rate (2025)',
        'https://www.socialmediatoday.com/news/instagram-adds-retention-insights-reels/758464/',
      ],
      [
        'Wu, Rizoiu and Xie: how length changes how much of a video people watch (2018)',
        'https://arxiv.org/pdf/1709.02541',
      ],
    ],
    next: ['/guides/instagram-reel-hooks', '/guides/reel-checker', '/guides/instagram-trial-reels'],
    cta: 'branding',
  },
  {
    slug: 'reels-stuck-at-200-views',
    topic: 'Reach on Instagram',
    title: 'Reels stuck at 200 views: is it the video or the account?',
    metaTitle: 'Reels Stuck at 200 Views? Check the Video or the Account',
    description:
      'Paste the views of your last ten reels and see if it is luck or a pattern. With the real numbers of 83 reels and the order in which to check things.',
    answer:
      'If a few of your reels stop at 200 views and others do not, the account is most likely fine and those videos did not catch on. If nearly all of them stop there, open Account Status first. On our founder’s own account, 17 of 83 reels stayed under 400 views.',
    published: '2026-12-29',
    updated: '2026-12-29',
    blocks: [
      { stuck: true },
      { h: 'What stuck looks like in real numbers' },
      {
        p: 'We wrote down the views of every reel Instagram listed for our founder’s account over 90 days, up to 22 December 2026. When we sorted them for this page, we found a gap. Not one of the 83 reels stood between 367 and 889 views.',
      },
      {
        table: {
          caption: 'Where the 83 reels stood when we counted',
          head: ['Views', 'Reels'],
          rows: [
            ['21 or fewer', '7'],
            ['128 to 366', '10'],
            ['367 to 889', '0'],
            ['890 to 4,500', '62'],
            ['5,400 or more', '4'],
          ],
        },
      },
      {
        p: 'So on this account a reel either stopped early or went on to about a thousand views and more. Some of the 17 low ones had only just been posted, so a few of them may have grown later. It is also one account about business and content. Yours can have its gap in another place, or no gap at all.',
      },
      { h: 'Is there a 200 view limit on Instagram?' },
      {
        p: 'We found no such limit in the pages Instagram has written for creators. They do explain why many reels stop early. Next to your followers, Instagram first shows a new reel to a small group of people who do not follow you. The reels that do best go to a slightly larger group, and then to a larger one again. Instagram does not say how large the first group is.',
      },
      {
        p: 'A reel that stops at 200 was probably shown to its first group and did not go further. That is a result, and not a punishment.',
      },
      {
        p: 'Low numbers are common on other apps too. Researchers at McGill University and two other universities collected more than five million TikTok videos posted within one hour in April 2024. The average was about 2,500 views, but the most common result was close to 100. A few big videos pull the average up.',
      },
      { h: 'Luck or a pattern?' },
      {
        p: 'About one in five of our reels stalled. Say that every reel has that same chance, and that one reel does not change the next. Then this is how often you would see it in ten reels:',
      },
      {
        table: {
          caption: 'Ten reels, when one in five stalls',
          head: ['Stalled reels', 'How often you would see this many or more'],
          rows: [
            ['2 of 10', '62 times in 100'],
            ['3 of 10', '32 times in 100'],
            ['4 of 10', '12 times in 100'],
            ['5 of 10', '3 times in 100'],
          ],
        },
      },
      {
        p: 'Three bad reels out of ten can simply happen. Five out of ten is a reason to look for a cause. The tool at the top does this sum with your own numbers.',
      },
      { h: 'Check these things in this order' },
      {
        ol: [
          '**The age of the reel.** Give it three days. Several of our best reels only took off on the second day.',
          '**Account Status.** You find it in your settings. It shows if Instagram may recommend your posts to people who do not follow you. Your account also has to be public.',
          '**Who made the video.** Instagram stops recommending accounts that mostly post work of other people. A border, a watermark, subtitles or a credit does not make a copied video yours. You can come back when most of your posts from the last 30 days are original.',
          '**Views from people who do not follow you.** Open the insights of the reel. If there are nearly none, go back to the two points above. If there are some, new people saw it and the video has to do better.',
          '**The first seconds.** On our founder’s normal reels, more than half of the viewers skip at the start. On his breakouts it was 25 to 30 percent.',
        ],
      },
      { h: 'What the pattern tells you' },
      {
        table: {
          caption: 'Three patterns and the next step',
          head: ['What you see', 'What it most likely means', 'Do this next'],
          rows: [
            [
              'A few stalled reels between normal ones',
              'Those videos did not catch on',
              'Test a [new first line](/guides/instagram-reel-hooks) on the best idea',
            ],
            [
              'One format always stalls',
              'The format is the problem. For us it was plain text cards with no face and no movement',
              'Stop that format for ten reels',
            ],
            [
              'Everything stalls, and it did not before',
              'Something changed in the account or in what you post',
              'Account Status first, then reused videos',
            ],
          ],
        },
      },
      {
        p: 'If your page is new, there is a fourth case. Everything is low because Instagram and your viewers do not know you yet. Then 200 is your starting point. Count the middle reel of every ten, and try to raise that number.',
      },
      { h: 'Should you delete the reel and post it again?' },
      {
        p: 'We would not. Instagram advises creators not to upload reels again that are already on Instagram, and the same video gives you the same opening. Make a new version with one clear change. You can post it as a [trial reel](/guides/instagram-trial-reels), so that only people who do not follow you see it first.',
      },
      {
        p: 'Do not buy views to get past 200 either. Bought viewers do not watch and do not share, so you learn nothing about the video. Our guide on [fake views](/guides/how-to-spot-fake-views) shows how easy they are to see.',
      },
    ],
    questions: [
      [
        'Why do my reels get 0 views?',
        'A reel that was just posted can show 0 for a while. If it still does after a day, check that your account is public, look at Account Status and ask yourself if the same video was posted before.',
      ],
      [
        'Does a reel with 200 views hurt my next one?',
        'We found no page where Instagram says so. On our founder’s account, reels that stalled and reels that did well appeared in the same 90 days.',
      ],
      [
        'Can a reel stuck at 200 views still take off?',
        'Yes, it can happen in the first days. After three days we would put the time into a new version.',
      ],
      [
        'Am I shadowbanned?',
        'Account Status is the place to check, because Instagram shows there if your posts can be recommended. If it is clear, look at the opening of your videos next.',
      ],
      [
        'I run a company page. Does this work for us?',
        'Yes. The sum is the same. Company pages often repeat one format, so look first at whether the stalled reels all have the same form.',
      ],
      ['Do you save my numbers?', 'No. The sum happens on your own phone or computer. Nothing is sent to us.'],
    ],
    sources: [
      [
        'Instagram: how new reels are shown to a small group first (2025)',
        'https://creators.instagram.com/blog/helping-creators-of-all-sizes-break-through',
      ],
      [
        'Instagram: the rule on original posts and the last 30 days (2026)',
        'https://creators.instagram.com/blog/rewarding-original-creators-on-instagram',
      ],
      [
        'Instagram: what can be recommended, and where to check it (2023)',
        'https://creators.instagram.com/blog/instagram-recommendations-eligibility-tips-creators',
      ],
      ['Steel and others: five million TikTok videos from one hour (2024 data)', 'https://arxiv.org/pdf/2504.13279v3'],
    ],
    next: ['/guides/instagram-reel-hooks', '/guides/reel-checker', '/guides/instagram-trial-reels'],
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
    updated: '2027-01-01',
    blocks: [
      {
        p: 'We hear this on many calls. Someone has 100,000 followers, and the last 20 posts barely passed 5,000 views. The first thought is a shadowban. Most of the time the reason is simpler. If your reels stop much earlier, start with [reels stuck at 200 views](/guides/reels-stuck-at-200-views).',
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
        p: 'You find this number in the insights of a reel as the **skip rate**. Our guide on [reading reel insights](/guides/instagram-reel-insights) has a tool that tells a weak opening from a weak middle part. Instagram first shows a new reel to a small group of people who do not follow you, and then shows the best ones to more people.',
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
          'Write down the first sentence of your last ten reels. Would you stop for it if you did not know yourself? If not, look at [weak hooks and better ones](/guides/instagram-reel-hooks).',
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
    next: ['/guides/reels-stuck-at-200-views', '/guides/instagram-reel-insights', '/guides/reel-checker'],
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
    updated: '2027-01-02',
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
        p: 'The hook is worth most of your time. If people leave in the first three seconds, the rest of the video does not exist for them. Our guide on [reel hooks](/guides/instagram-reel-hooks) has examples and a tool to write your own.',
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
        'More than people expect. In our count of 83 reels, the best three brought in more than a third of all the views. You cannot know in advance which three. Our sum for [how many weeks it takes](/guides/how-long-to-build-a-personal-brand) works with your own numbers.',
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
      '/guides/instagram-reel-hooks',
      '/guides/instagram-trial-reels',
      '/guides/how-long-to-build-a-personal-brand',
    ],
    cta: 'branding',
  },
]
