// Owner addresses that moved (owner, 2026-12-18): the owner's account moved from a personal address to
// the company one (migration 0056). ADMIN_EMAIL and PAYOUT_APPROVER_EMAIL on the server may still name
// the old address, so it is read as the new one: the owner stays owner and final approver.
const MOVED: Record<string, string> = {
  'jacquesamoako@hotmail.be': 'jacques@maisondelitesagency.com',
}

export const currentAddress = (email: string) => {
  const e = email.trim().toLowerCase()
  return MOVED[e] ?? e
}
