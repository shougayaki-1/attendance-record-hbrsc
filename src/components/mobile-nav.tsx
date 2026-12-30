'use client';
import { NavLinks, type NavigationProps } from './sidebar-content';
export function MobileNav(props:NavigationProps) {
  return <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-white lg:hidden pb-[env(safe-area-inset-bottom)]"><NavLinks {...props} mobile/></div>;
}
