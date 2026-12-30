'use client';
import { createContext, useContext } from 'react';
import type { GlobalData } from '@/types/app';
export const TeamNavigationContext=createContext<GlobalData|null>(null);
export const useTeamNavigationData=()=>useContext(TeamNavigationContext);
