import {Navigation} from '../../ui/navigation';
import {requireAccount} from '../../data/account';
export const dynamic='force-dynamic';
export default async function WorkLayout({children}:{children:React.ReactNode}) {
  await requireAccount();
  return <div className="aw"><a className="aw-skip" href="#workspace">本文へ</a>
    <header className="aw-bar"><span className="aw-brand">出欠管理</span>
      <Navigation/>
    </header><main id="workspace" className="aw-main">{children}</main></div>;
}
