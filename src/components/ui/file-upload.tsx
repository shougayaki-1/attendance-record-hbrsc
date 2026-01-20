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

// サーバー側と同じ許可リスト (MIMEタイプと拡張子)
const ACCEPTED_TYPES = [
    "image/*",
    "application/pdf",
    ".pdf",
    ".csv",
    ".doc", ".docx",
    ".xls", ".xlsx",
    ".ppt", ".pptx",
    ".zip",
    "text/plain",
    "text/csv"
].join(",");

export function FileUpload({ teamId, files, onChange, className }: Props) {
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileList = e.target.files;
        if (!fileList || fileList.length === 0) return;

        setIsUploading(true);
        const toastId = toast.loading(`${fileList.length}件のファイルをアップロード中...`);

        const uploadedFiles: AttachmentFile[] = [];
        let errorCount = 0;

        try {
            for (let i = 0; i < fileList.length; i++) {
                // ★修正: item(i) または インデックスアクセス後のチェック
                const file = fileList.item(i);
                if (!file) continue;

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

            if (uploadedFiles.length > 0) {
                onChange([...files, ...uploadedFiles]);
            }

            if (errorCount > 0) {
                toast.error(`${uploadedFiles.length}件成功、${errorCount}件失敗しました`, { id: toastId });
            } else {
                toast.success("すべてアップロードしました", { id: toastId });
            }

        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("予期せぬエラーが発生しました", { id: toastId });
        } finally {
            setIsUploading(false);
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
                    multiple
                    accept={ACCEPTED_TYPES}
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
                
                {/* 警告文を赤字で強調表示 */}
                <div className="mt-2 pl-1 bg-red-50 p-2 rounded-lg border border-red-100">
                    <p className="text-[10px] font-bold text-red-600 flex items-center gap-1">
                        【重要】Google Drive設定について
                    </p>
                    <p className="text-[10px] text-red-500 leading-tight mt-1">
                        アップロードされたファイルは<strong>「リンクを知っている全員が閲覧可能」</strong>になります。<br/>
                        個人情報や機密情報を含むファイルはアップロードしないでください。
                    </p>
                </div>
            </div>
        </div>
    );
}