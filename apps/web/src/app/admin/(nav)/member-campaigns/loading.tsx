import { LoadingRows } from '@mde/ui'
import { AdminPage } from '../_components/ui'

export default function MemberCampaignsLoading() {
  return (
    <AdminPage title="Member campaigns">
      <LoadingRows rows={5} label="Loading member campaigns" />
    </AdminPage>
  )
}
