'use client';
import {usePathname} from 'next/navigation';
import {createFrom,createHref,homeHref} from './routes';
export function Navigation() {
  const path=usePathname();
  return <nav aria-label="メイン"><a href={homeHref} aria-current={path===homeHref?'page':undefined}>ホーム</a>
    {path!==createHref&&<a href={createFrom(path)}>チームを作成</a>}</nav>;
}
