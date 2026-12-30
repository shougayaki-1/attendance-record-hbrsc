'use client';
import { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { SidebarContent, type NavigationProps } from './sidebar-content';
import { MobileNav } from './mobile-nav';
import { MobileHeader } from './mobile-header';
import { RealtimeTracker } from './realtime-tracker';
import { ContextCreateActions } from './context-create-actions';
import { TeamNavigationContext } from '@/features/attendance-navigation/team-context';
export function AppShell({children,...props}: NavigationProps & {children:React.ReactNode}) {
  const pathname = usePathname();
  if (pathname === '/about') return <>{children}</>;
  return <TeamNavigationContext.Provider value={props.globalData}><div className="flex min-h-screen w-full bg-background">
    <aside className="fixed inset-y-0 hidden w-56 border-r bg-white lg:block"><Suspense fallback={null}><SidebarContent {...props}/></Suspense></aside>
    <div className="flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pl-56 lg:pb-0">
      <Suspense fallback={null}><MobileHeader {...props}/></Suspense>
      <main className="w-full min-w-0 flex-1 mx-auto max-w-7xl" id="main-content"><Suspense fallback={null}><ContextCreateActions key={pathname} data={props.globalData}/></Suspense>{children}</main>
    </div>
    <Suspense fallback={null}><MobileNav {...props}/></Suspense><RealtimeTracker/>
  </div></TeamNavigationContext.Provider>;
}
