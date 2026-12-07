import { LoadingRows } from '@mde/ui'
import { AdminPage } from '../_components/ui'

export default function MemberCallsLoading() {
  return (
    <AdminPage title="Member calls">
      <LoadingRows rows={5} label="Loading calls" />
    </AdminPage>
  )
}
