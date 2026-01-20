"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User, Share2 } from "lucide-react";
import { AccountTab } from "./account-tab";
import { FamilyTab } from "./family-tab";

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
        if (tab === "family" || tab === "account") {
            setActiveTab(tab);
        }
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
                        アカウント
                    </TabsTrigger>
                    <TabsTrigger 
                        value="family" 
                        className="rounded-lg text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-white gap-2 transition-all"
                    >
                        <Share2 className="h-4 w-4" />
                        通知・共有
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
                    <FamilyTab 
                        userId={user.id}
                        familyData={familyData}
                    />
                </TabsContent>
            </div>
        </Tabs>
    );
}