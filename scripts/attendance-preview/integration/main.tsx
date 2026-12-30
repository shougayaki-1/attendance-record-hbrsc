import { createRoot } from 'react-dom/client';
import { Workspace } from '@/features/attendance-workspace/Workspace';
import { browserWorkspaceStorage,createWorkspaceStore } from '@/features/attendance-integration/workspace-store';
import '@/app/globals.css';

const root=document.getElementById('root');
if(!root) throw new Error('preview root missing');
try {
  const store=createWorkspaceStore(browserWorkspaceStorage(window.localStorage));
  createRoot(root).render(<Workspace store={store}/>);
} catch {
  root.textContent='合成データの読込みに失敗しました。元の保存内容は変更していません。';
}
