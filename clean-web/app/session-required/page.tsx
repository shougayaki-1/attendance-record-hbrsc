import {signOut} from '@/actions/auth-actions';
/** Existing middleware treats anonymous sessions as signed in on /login. Do
 * not redirect in a loop or elevate them. Use the normal sign-out operation. */
export default function SessionRequired(){
  return <main className="aw"><section className="aw-main"><h1>通常ログインが必要です</h1>
    <p>名簿を使うには、現在のセッションを終了してログインしてください。</p>
    <form action={signOut}><button className="aw-primary" type="submit">ログアウトして続ける</button></form></section></main>;
}
