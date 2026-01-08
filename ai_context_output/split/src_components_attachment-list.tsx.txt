"use client";

import { FileText, ExternalLink } from "lucide-react";
import { AttachmentFile } from "@/types/app";

export function AttachmentList({ files }: { files: AttachmentFile[] | null }) {
    if (!files || files.length === 0) return null;

    return (
        <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-500">添付ファイル</h4>
            <div className="grid gap-2 sm:grid-cols-2">
                {files.map((file) => (
                    <a
                        key={file.id}
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-blue-300 transition-all group shadow-sm"
                    >
                        <div className="bg-blue-50 p-2 rounded-lg text-blue-600 group-hover:bg-blue-100 transition-colors">
                            <FileText className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="font-bold text-sm text-slate-700 truncate group-hover:text-blue-700">
                                {file.name}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                <ExternalLink className="h-3 w-3" /> Google Driveで開く
                            </div>
                        </div>
                    </a>
                ))}
            </div>
        </div>
    );
}