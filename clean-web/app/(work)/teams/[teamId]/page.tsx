import {requireAccount} from '../../../../data/account';
import {readExactRoster} from '../../../../data/workspace-actions';
import {AddPerson} from '../../../../ui/mutations';
import {homeHref,rosterHref} from '../../../../ui/routes';
export const metadata={title:'名簿'};
export default async function Roster({params}:{params:Promise<{teamId:string}>}) {
  const account=await requireAccount();
  const {teamId}=await params;
  const data=await readExactRoster(teamId);
  const back=<a className="aw-back" href={homeHref}>‹ チーム一覧</a>;
  if(data.state!=='ready') return <>{back}<h1>名簿</h1><section className="aw-surface" role="alert"><p>選択したチームの名簿を確認できません。</p><a className="aw-secondary" href={rosterHref(teamId)}>同じ名簿を再読み込み</a></section></>;
  const {team,roster:page}=data.value;
  return <>{back}<header className="aw-title"><p>{team.name}</p><h1>名簿</h1></header>
    <section className="aw-surface" aria-labelledby="count"><h2 id="count">{page.nextCursor?'表示中の参加者':'参加者'} <span>{page.rows.length}名</span></h2>
    {page.rows.length?<ul className="aw-roster">{page.rows.map(row=><li key={row.participantId}>{row.name}</li>)}</ul>:<p>参加者はまだいません。</p>}
    {page.nextCursor && <p>先頭の{page.rows.length}名を表示しています。</p>}</section>
    <section className="aw-surface"><h2>参加者を追加</h2><AddPerson key={teamId} account={account} teamId={teamId}/></section></>;
}
