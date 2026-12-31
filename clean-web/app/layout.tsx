import type {Metadata} from 'next';
import {Toaster} from '@/components/ui/sonner';
import '@/app/globals.css';
import './clean.css';
export const metadata: Metadata = {title: {default:'出欠管理',template:'%s | 出欠管理'}};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="ja"><body>{children}<Toaster/></body></html>;
}
