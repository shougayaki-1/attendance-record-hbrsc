import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { loadWorkspace } from './actions';
import { AttendanceWorkspace } from './workspace';

export default async function AttendanceNextPage({searchParams}:{searchParams:Promise<{teamId?:string}>}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const {teamId}=await searchParams;
  return <AttendanceWorkspace key={teamId??"default"} initial={await loadWorkspace(teamId)} accountScope={user.id} requestedTeamId={teamId}/>;
}
