import {requireAccount} from '../../../../data/account';
import {CreateTeam} from '../../../../ui/mutations';
import {backFromCreate,homeHref} from '../../../../ui/routes';
export const metadata={title:'チームを作成'};
export default async function NewTeam({searchParams}:{searchParams:Promise<{fromTeam?:string|string[]}>}) {
  const account=await requireAccount();
  const back=backFromCreate((await searchParams).fromTeam);
  return <><a className="aw-back" href={back}>{back===homeHref?'‹ ホーム':'‹ 名簿'}</a>
    <header className="aw-title"><h1>チームを作成</h1></header><section className="aw-surface"><p>参加者は後から追加できます。</p><CreateTeam account={account} cancel={back}/></section></>;
}
