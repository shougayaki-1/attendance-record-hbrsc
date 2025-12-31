"use client";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CalendarPlus, Download, ExternalLink } from "lucide-react";
import { getGoogleCalendarUrl, downloadICSFile } from "@/lib/calendar";

type Props = {
    event: {
        title: string;
        start_at: string;
        end_at: string | null;
        location: string | null;
        description: string | null;
    };
};

export function AddToCalendarButton({ event }: Props) {

    const handleGoogle = () => {
        const url = getGoogleCalendarUrl(event);
        window.open(url, "_blank");
    };

    const handleICS = () => {
        downloadICSFile(event);
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 text-blue-600 border-blue-200 bg-blue-50 hover:bg-blue-100">
                    <CalendarPlus className="h-4 w-4" />
                    <span className="hidden sm:inline">カレンダーに追加</span>
                    <span className="sm:hidden">追加</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleGoogle} className="cursor-pointer">
                    <ExternalLink className="mr-2 h-4 w-4 text-blue-600" />
                    Googleカレンダー
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleICS} className="cursor-pointer">
                    <Download className="mr-2 h-4 w-4 text-orange-600" />
                    Appleカレンダー(iCal)
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}