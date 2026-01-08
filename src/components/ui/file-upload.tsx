"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, X, FileText, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AttachmentFile } from "@/types/app";
import { uploadFileAction } from "@/actions/drive-actions";

type Props = {
    teamId: string;
    files: AttachmentFile[];
    onChange: (files: AttachmentFile[]) => void;
    className?: string;
};

export function FileUpload({ teamId, files, onChange, className }: Props) {
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileList = e.target.files;
        if (!fileList || fileList.length === 0) return;

        await processUpload(fileList[0]);

        // Inputをリセット
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const processUpload = async (file: File) => {
        // 容量チェック (例: 10MB)
        if (file.size > 10 * 1024 * 1024) {
            toast.error("ファイルサイズは10MB以下にしてください");
            return;
        }

        setIsUploading(true);
        const toastId = toast.loading("Google Driveへアップロード中...");

        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await uploadFileAction(formData, teamId);

            if (res.success && res.file) {
                // ファイル情報をリストに追加
                const newFiles = [...files, res.file];
                onChange(newFiles as AttachmentFile[]);
                toast.success("アップロードしました", { id: toastId });
            } else {
                toast.error(res.error || "アップロードに失敗しました", { id: toastId });
            }
        } catch (error) {
            console.error(error);
            // ★エラーメッセージを修正
            toast.error("通信エラーが発生しました。ファイルサイズが大きすぎる可能性があります。", { id: toastId });
        } finally {
            setIsUploading(false);
        }
    };

    const removeFile = (fileId: string) => {
        // DB上の参照リストから消すだけで、Driveからは消さない（他で使われている可能性があるため）
        // ※完全に消すなら deleteFileAction を呼ぶが、今回は保存期間での自動削除に任せる方針とする
        const newFiles = files.filter(f => f.id !== fileId);
        onChange(newFiles);
    };

    return (
        <div className={cn("space-y-3", className)}>
            <div className="flex flex-wrap gap-2">
                {files.map((file) => (
                    <div key={file.id} className="flex items-center gap-2 bg-slate-50 border border-blue-100 px-3 py-2 rounded-lg text-sm max-w-full">
                        <div className="bg-blue-100 p-1.5 rounded-full text-blue-600 shrink-0">
                            <FileText className="h-3.5 w-3.5" />
                        </div>
                        <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate font-bold text-blue-700 hover:underline max-w-[150px] block"
                        >
                            {file.name}
                        </a>
                        <button
                            type="button"
                            onClick={() => removeFile(file.id)}
                            className="ml-1 text-slate-400 hover:text-red-500 transition-colors"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ))}
            </div>

            <div>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleFileChange}
                // Google Driveが受け付ける形式なら何でもOKだが、ある程度絞るなら accept を指定
                />
                <Button
                    type="button"
                    variant="outline"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-12 border-dashed border-2 border-slate-300 text-slate-500 hover:text-primary hover:border-primary hover:bg-blue-50/50 rounded-xl gap-2"
                >
                    {isUploading ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                        <Paperclip className="h-5 w-5" />
                    )}
                    {isUploading ? "アップロード中..." : "ファイルを添付 (Google Drive)"}
                </Button>
                <p className="text-[10px] text-slate-400 mt-1 pl-1">
                    ※アップロードされたファイルは「リンクを知っている全員」が閲覧可能になります。
                </p>
            </div>
        </div>
    );
}