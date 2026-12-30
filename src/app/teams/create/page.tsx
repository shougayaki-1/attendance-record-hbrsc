import { createTeamReturnPath } from '@/lib/attendance-next/creation-route';
import { getLayoutData } from '@/lib/fetchers';
import { CreateNamedTeamForm } from './create-team-form';

export default async function CreateTeamPage({searchParams}:{searchParams:Promise<{from?:string;teamId?:string;returnTo?:string}>}) {
  const {from,teamId,returnTo}=await searchParams;
  const cancelHref=createTeamReturnPath(returnTo)??(from==='onboarding'?'/onboarding?mode=join':from==='home'?'/':
    teamId?'/attendance-next?teamId='+encodeURIComponent(teamId):'/attendance-next');
  const account=await getLayoutData();
  return <div className="mx-auto max-w-lg space-y-4 p-4 sm:p-6">
    <h1 className="text-2xl font-semibold">チームを作成</h1>
    <div className="rounded-xl border bg-white p-5">
      <CreateNamedTeamForm cancelHref={cancelHref} accountScope={account?.user?.id??""}/>
    </div>
  </div>;
}
