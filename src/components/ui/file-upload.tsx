"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, X, FileText, Paperclip, Plus } from "lucide-react";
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

        setIsUploading(true);
        const toastId = toast.loading(`${fileList.length}件のファイルをアップロード中...`);

        // 成功したファイルを格納する配列
        const uploadedFiles: AttachmentFile[] = [];
        let errorCount = 0;

        try {
            // 順番にアップロード処理
            for (let i = 0; i < fileList.length; i++) {
                const file = fileList[i];

                // 容量チェック (50MBまで緩和)
                // ※ 注意: next.config.ts の bodySizeLimit も合わせて増やす必要があります
                if (file.size > 50 * 1024 * 1024) {
                    toast.error(`${file.name}: サイズが大きすぎます (50MB以下)`, { id: toastId });
                    errorCount++;
                    continue;
                }

                try {
                    const formData = new FormData();
                    formData.append("file", file);

                    const res = await uploadFileAction(formData, teamId);

                    if (res.success && res.file) {
                        uploadedFiles.push(res.file);
                    } else {
                        console.error(`Upload failed for ${file.name}:`, res.error);
                        errorCount++;
                    }
                } catch (error) {
                    console.error(error);
                    errorCount++;
                }
            }

            // 既存のリストに追加
            if (uploadedFiles.length > 0) {
                onChange([...files, ...uploadedFiles]);
            }

            if (errorCount > 0) {
                toast.error(`${uploadedFiles.length}件成功、${errorCount}件失敗しました`, { id: toastId });
            } else {
                toast.success("すべてアップロードしました", { id: toastId });
            }

        } catch (e) {
            toast.error("予期せぬエラーが発生しました", { id: toastId });
        } finally {
            setIsUploading(false);
            // Inputをリセット
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const removeFile = (fileId: string) => {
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
                    multiple // ★複数選択を許可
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
                    {isUploading ? "アップロード中..." : "ファイルを添付 (複数可/50MB迄)"}
                </Button>
                <p className="text-[10px] text-slate-400 mt-1 pl-1">
                    ※Google Driveに保存され、リンクを知っている全員が閲覧可能になります。
                </p>
            </div>
        </div>
    );
}