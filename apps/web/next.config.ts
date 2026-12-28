import type { NextConfig } from 'next'

const config: NextConfig = {
  transpilePackages: ['@mde/ui', '@mde/config', '@mde/db', '@mde/money', '@mde/campaigns'],
  poweredByHeader: false,
  // Awakening copy (owner, 2026-12-28): Awakening only gets the clipping platform, so the members
  // area (school, coaching, calls, membership) is switched off.
  async redirects() {
    return [
      { source: '/member', destination: '/campaigns', permanent: false },
      { source: '/member/:path*', destination: '/campaigns', permanent: false },
      { source: '/join', destination: '/campaigns', permanent: false },
      { source: '/admin/members/:path*', destination: '/admin', permanent: false },
      { source: '/admin/members', destination: '/admin', permanent: false },
      { source: '/admin/member-campaigns/:path*', destination: '/admin', permanent: false },
      { source: '/admin/member-campaigns', destination: '/admin', permanent: false },
      { source: '/admin/calls/:path*', destination: '/admin', permanent: false },
      { source: '/admin/calls', destination: '/admin', permanent: false },
    ]
  },
  // Project rules live in the root CLAUDE.md. Do not generate extra agent files here.
  agentRules: false,
  // No on-screen dev badge: it would show up in visual test screenshots taken against the dev server.
  devIndicators: false,
  // forbidden() renders app/forbidden.tsx with a 403 for staff-only pages.
  experimental: {
    authInterrupts: true,
    // Forms post from the public addresses while the server may see Railway's own address behind the
    // proxy; Next would refuse those saves as cross-site without this list.
    serverActions: {
      allowedOrigins: ['app.maisondelites.com', 'maisondelites.com', 'www.maisondelites.com', '*.up.railway.app', '*.awakening.example'],
    },
  },
}

export default config
