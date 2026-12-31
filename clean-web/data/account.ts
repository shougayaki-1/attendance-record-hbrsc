import {cache} from 'react';
import {redirect} from 'next/navigation';
import {createClient} from '@/utils/supabase/server';
/** Request-scoped UI context only. Ordinary operations verify access separately. */
export const requireAccount = cache(async () => {
  const client=await createClient();
  const {data:{user},error}=await client.auth.getUser();
  if(!user) redirect('/login');
  if(error || user.is_anonymous) redirect('/session-required');
  return user.id;
});
