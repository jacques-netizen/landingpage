import { LoadingRows } from '@mde/ui'
import { AdminPage } from '../_components/ui'

export default function MembersLoading() {
  return (
    <AdminPage title="Members">
      <LoadingRows rows={5} label="Loading members" />
    </AdminPage>
  )
}
