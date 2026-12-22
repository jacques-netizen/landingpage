import { REEL_VIEWS } from './reels'

type Reel = { views: number; likes: number; shares: number; follows: number }
type Reading = { label: string; value: string; text: string }

const one = (v: number) => (v > 0 && v < 0.05 ? 'under 0.1' : v.toLocaleString('en-US', { maximumFractionDigits: 1 }))

/**
 * Reads one reel against the founder's own numbers: 83 reels in 90 days, a breakout reel
 * (181,763 views, 3,473 shares) and an ordinary good one (23,876 views, 221 likes, 24 shares).
 */
export function checkReel({ views, likes, shares, follows }: Reel): { beaten: number; readings: Reading[] } | null {
  if (!views) return null
  const share = (100 * shares) / views
  const like = (100 * likes) / views
  const follow = (1000 * follows) / views
  return {
    beaten: REEL_VIEWS.filter((v) => v < views).length,
    readings: [
      {
        label: 'Shares per 100 views:',
        value: one(share),
        text:
          share >= 1
            ? 'This is what our breakout reels looked like. Make a new version of this reel now.'
            : share >= 0.3
              ? 'People are passing it on. Our breakout reel had 1.9 and an ordinary good one had 0.1.'
              : 'People watch it, but they do not send it to anyone. Say something a viewer would want to show a friend.',
      },
      {
        label: 'Likes per 100 views:',
        value: one(like),
        text:
          like >= 3
            ? 'People clearly enjoy this one.'
            : like >= 0.5
              ? 'This is a normal number. An ordinary good reel of ours had 0.9.'
              : 'This is low. With only a few hundred views it says little. With many views, check who is watching.',
      },
      {
        label: 'New followers per 1,000 views:',
        value: one(follow),
        text:
          follow >= 5
            ? 'This is near the top of what we have seen. This topic brings the right people to you.'
            : follow >= 0.4
              ? 'This is inside the range of our own reels, which goes from 0.4 to 9.6.'
              : 'People liked the video more than they noticed you. Show who you are and why they should come back.',
      },
    ],
  }
}
