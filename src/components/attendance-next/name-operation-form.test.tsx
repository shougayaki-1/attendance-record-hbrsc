// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,vi} from 'vitest';
import {NameOperationForm} from './name-operation-form';
import type {NameWriteResult} from '@/app/attendance-next/actions';

it('accepts only a name and retains unknown input until the same operation is read back',async()=>{
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  sessionStorage.clear();
  const container=document.createElement('div'); document.body.appendChild(container);
  const root=createRoot(container);
  try {
    const save=vi.fn().mockResolvedValue({state:'unknown',message:'結果を確認してください。'} satisfies NameWriteResult);
    const verify=vi.fn().mockResolvedValue({state:'confirmed',teamId:'team-1'} satisfies NameWriteResult);
    const confirmed=vi.fn();
    act(()=>root.render(<NameOperationForm operationKey="synthetic:create" label="チーム名" submitLabel="作成" save={save} verify={verify} onConfirmed={confirmed}/>));
    const input=container.querySelector('input')!;
    expect(container.querySelectorAll('input')).toHaveLength(1);
    expect(container.querySelector('select,textarea')).toBeNull();
    expect(container.querySelector('button')?.disabled).toBe(true);
    act(()=>{
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value')!.set!.call(input,'架空チーム');
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await act(async()=>container.querySelector('button')!.click());
    expect(save).toHaveBeenCalledTimes(1);
    expect(container.querySelector('button')?.textContent).toBe('結果を確認');
    expect(input.value).toBe('架空チーム');
    // Return to the form after navigation/reload, restoring the same attempt.
    act(()=>root.render(null));
    act(()=>root.render(<NameOperationForm operationKey="synthetic:create" label="チーム名" submitLabel="作成" save={save} verify={verify} onConfirmed={confirmed}/>));
    expect(container.querySelector('input')?.value).toBe('架空チーム');
    expect(container.querySelector('button')?.textContent).toBe('結果を確認');
    await act(async()=>container.querySelector('button')!.click());
    expect(verify).toHaveBeenCalledWith('架空チーム',save.mock.calls[0]![1]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(confirmed).toHaveBeenCalledWith({state:'confirmed',teamId:'team-1'});
    expect(sessionStorage.length).toBe(0);
  }finally{
    act(()=>root.unmount());container.remove();vi.unstubAllGlobals();
  }
});
