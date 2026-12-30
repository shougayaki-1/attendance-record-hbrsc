import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { loadWorkspace } from './actions';
import { AttendanceWorkspace } from './workspace';

export default async function AttendanceNextPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  return <AttendanceWorkspace initial={await loadWorkspace()}/>;
}
