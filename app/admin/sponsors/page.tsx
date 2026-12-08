import { AdminPageShell } from '../_components/AdminPageShell';
import { SponsorAdminView } from '@/components/admin/SponsorAdminView';
export default function AdminSponsorsPage(){
  return <AdminPageShell title="Scene partners" description="Independent advertising, outside charts and voting."><SponsorAdminView/></AdminPageShell>;
}
