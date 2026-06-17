"use client";

import { useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";

type Props = {
    currentUrl?: string | null;
    onUploadComplete: (url: string) => void;
    folder?: "teams" | "members";
};

export function ImageUpload({ currentUrl, onUploadComplete, folder = "teams" }: Props) {
    const confirm = useConfirm();
    const [uploading, setUploading] = useState(false);
    // previewUrlは「現在表示すべき画像（元画像 or 新規アップロード画像）」
    const [previewUrl, setPreviewUrl] = useState<string | null>(currentUrl || null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const supabase = createClient();

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        try {
            const file = event.target.files?.[0];
            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                toast.error("ファイルサイズは5MB以下にしてください");
                return;
            }

            setUploading(true);

            // 1. ファイル名を生成
            const fileExt = file.name.split('.').pop();
            const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${fileExt}`;

            // 2. アップロード
            const { error: uploadError } = await supabase.storage
                .from('images')
                .upload(fileName, file);

            if (uploadError) throw uploadError;

            // 3. 公開URL取得
            const { data } = supabase.storage.from('images').getPublicUrl(fileName);
            const newUrl = data.publicUrl;

            // ★修正: ここでの古い画像削除処理を削除。
            // 物理削除はServer Action側で保存時に行うか、定期バッチで行うべき。
            // UI操作だけで消してしまうと、保存せずに閉じた場合にデータ不整合になる。

            setPreviewUrl(newUrl);
            onUploadComplete(newUrl);
            toast.success("画像をアップロードしました");

        } catch (error) {
            console.error(error);
            toast.error("画像のアップロードに失敗しました");
        } finally {
            setUploading(false);
        }
    };

    const handleRemove = async () => {
        if (!previewUrl) return;

        // ★修正: 物理削除を行わず、プレビューと値をクリアするのみにする。
        if (!(await confirm({
            title: "画像の削除",
            description: "画像を削除しますか？（保存するまで反映されません）",
            confirmText: "削除する",
            variant: "destructive",
        }))) return;
        
        setPreviewUrl(null);
        onUploadComplete(""); // 空文字送信＝削除指示
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    return (
        <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 border-2 border-slate-100 shadow-sm">
                <AvatarImage src={previewUrl || ""} className="object-cover" />
                <AvatarFallback className="bg-slate-50 text-slate-400">
                    <Upload className="h-6 w-6" />
                </AvatarFallback>
            </Avatar>

            <div className="space-y-1">
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl font-bold h-9 border-slate-200"
                    >
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        {previewUrl ? "画像を変更" : "アップロード"}
                    </Button>

                    {previewUrl && !uploading && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={handleRemove}
                            className="text-red-400 hover:text-red-600 hover:bg-red-50 h-9 w-9 rounded-xl"
                        >
                            <X className="h-5 w-5" />
                        </Button>
                    )}
                </div>
                <p className="text-[10px] text-slate-400">推奨: 正方形 (JPG, PNG)</p>

                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileChange}
                    disabled={uploading}
                />
            </div>
        </div>
    );
}