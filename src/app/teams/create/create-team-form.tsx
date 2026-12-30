'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Button} from '@/components/ui/button';
import {NameOperationForm} from '@/components/attendance-next/name-operation-form';
import {createNamedTeam,confirmCreatedTeam} from '@/app/attendance-next/actions';

export function CreateNamedTeamForm({cancelHref,accountScope}:{cancelHref:string;accountScope:string}) {
  const router=useRouter();
  return <NameOperationForm operationKey={accountScope?accountScope+":create":""} label="チーム名" submitLabel="作成"
    save={createNamedTeam} verify={confirmCreatedTeam}
    cancel={<Button variant="outline" asChild><Link href={cancelHref}>キャンセル</Link></Button>}
    onConfirmed={result=>{
      router.replace('/attendance-next?teamId='+encodeURIComponent(result.teamId));
      router.refresh();
    }}/>;
}
