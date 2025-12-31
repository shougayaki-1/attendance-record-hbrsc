"use client";

import { deleteAnnouncement } from "@/actions/announcement-actions";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

export function DeleteAnnouncementButton({ id }: { id: string }) {
    const handleDelete = async () => {
        if (confirm("このお知らせを削除しますか？\nこの操作は取り消せません。")) {
            await deleteAnnouncement(id);
        }
    };

    return (
        <Button
            variant="ghost"
            size="sm"
            onClick={handleDelete}
            className="text-red-500 hover:text-red-600 hover:bg-red-50"
        >
            <Trash2 className="h-4 w-4 mr-1" />
            削除
        </Button>
    );
}