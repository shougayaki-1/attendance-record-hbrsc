"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User, Share2 } from "lucide-react";
import { AccountTab } from "./account-tab";
import { FamilyTab } from "./family-tab";
import dynamic from "next/dynamic";
import Link from "next/link";
const ConnectActionDialog = dynamic(()=>import("@/components/connect-action-dialog").then(m=>m.ConnectActionDialog),{ssr:false});

type Props = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    user: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    profile: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    familyData: any;
    linkedProviders: string[];
};

export function SettingsClient({ user, profile, familyData, linkedProviders }: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();
    
    // URLパラメータから初期タブを取得
    const initialTab = searchParams.get("tab") === "family" ? "family" : "account";
    const [activeTab, setActiveTab] = useState(initialTab);

    const handleTabChange = (val: string) => {
        setActiveTab(val);
        const newParams = new URLSearchParams(searchParams.toString());
        newParams.set("tab", val);
        router.replace(`/settings?${newParams.toString()}`, { scroll: false });
    };

    useEffect(() => {
        const tab = searchParams.get("tab");
        setActiveTab(tab === "family" ? "family" : "account");
    }, [searchParams]);

    return (
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-6">
            <div className="bg-white p-1 rounded-xl border shadow-sm sticky top-0 z-10 w-full overflow-hidden">
                <TabsList className="grid w-full grid-cols-2 h-10 bg-transparent p-0">
                    <TabsTrigger 
                        value="account" 
                        className="rounded-lg text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2 transition-all"
                    >
                        <User className="h-4 w-4" />
                        自分の設定
                    </TabsTrigger>
                    <TabsTrigger 
                        value="family" 
                        className="rounded-lg text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2 transition-all"
                    >
                        <Share2 className="h-4 w-4" />
                        家族
                    </TabsTrigger>
                </TabsList>
            </div>

            <div className="w-full">
                <TabsContent value="account" className="m-0 space-y-6 focus-visible:outline-none animate-in fade-in slide-in-from-left-4 duration-300">
                    <AccountTab 
                        user={user}
                        profile={profile}
                        linkedProviders={linkedProviders}
                    />
                </TabsContent>

                <TabsContent value="family" className="m-0 space-y-6 focus-visible:outline-none animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href="/teams" className="min-h-11 content-center text-primary hover:underline text-sm">参加チーム</Link>
                        <Link href="/teams/create" className="min-h-11 content-center text-primary hover:underline text-sm">チームを作成</Link>
                        <ConnectActionDialog familyId={familyData?.id} />
                    </div>
                    <FamilyTab 
                        userId={user.id}
                        familyData={familyData}
                    />
                </TabsContent>
            </div>
        </Tabs>
    );
}