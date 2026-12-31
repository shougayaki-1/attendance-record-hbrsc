import {readTeamSummaries} from '../../data/workspace-actions';
import {requireAccount} from '../../data/account';
import {createHref,homeHref,rosterHref} from '../../ui/routes';
export default async function Home() {
  await requireAccount();
  const result=await readTeamSummaries();
  return <><header className="aw-title"><p>ホーム</p><h1>チーム</h1></header>
    {result.state!=='ready'?<div className="aw-surface" role="alert"><p>チーム一覧を読み込めませんでした。</p><a className="aw-secondary" href={homeHref}>再読み込み</a></div>
    :result.value.length?<ul className="aw-list" aria-label="チーム一覧">{result.value.map(team=><li key={team.id}><a href={rosterHref(team.id)}><span>{team.name}</span><span className="aw-detail">名簿を見る <span aria-hidden>›</span></span></a></li>)}</ul>
    :<section className="aw-surface"><h2>まだチームがありません</h2><p>チームに名前をつけて、名簿を作りましょう。</p><a className="aw-primary" href={createHref}>チームを作成</a></section>}</>;
}
