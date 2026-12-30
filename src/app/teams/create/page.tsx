import { CreateNamedTeamForm } from './create-team-form';

export default async function CreateTeamPage({searchParams}:{searchParams:Promise<{from?:string;teamId?:string}>}) {
  const {from,teamId}=await searchParams;
  const cancelHref=from==='onboarding'?'/onboarding?mode=join':from==='home'?'/':
    teamId?'/attendance-next?teamId='+encodeURIComponent(teamId):'/attendance-next';
  return <div className="mx-auto max-w-lg space-y-4 p-4 sm:p-6">
    <h1 className="text-2xl font-semibold">チームを作成</h1>
    <div className="rounded-xl border bg-white p-5">
      <CreateNamedTeamForm cancelHref={cancelHref}/>
    </div>
  </div>;
}
