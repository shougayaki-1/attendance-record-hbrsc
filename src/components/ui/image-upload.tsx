"use client";

import { useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";

type Props = {
    currentUrl?: string | null;
    onUploadComplete: (url: string) => void;
    folder?: "teams" | "members";
};

export function ImageUpload({ currentUrl, onUploadComplete, folder = "teams" }: Props) {
    const [uploading, setUploading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(currentUrl || null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const supabase = createClient();

    // URLからパスを抽出して削除するヘルパー
    const deleteOldImage = async (url: string) => {
        try {
            // Supabase Storage URL: .../storage/v1/object/public/images/folder/filename.ext
            const path = url.split("/images/")[1];
            if (path) {
                await supabase.storage.from("images").remove([path]);
            }
        } catch (e) {
            console.error("Delete image error", e);
        }
    };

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

            // 4. 古い画像があれば削除
            if (currentUrl) {
                await deleteOldImage(currentUrl);
            }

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
        if (!confirm("画像を削除しますか？")) return;

        setUploading(true);
        try {
            await deleteOldImage(previewUrl);
            setPreviewUrl(null);
            onUploadComplete("");
            if (fileInputRef.current) fileInputRef.current.value = "";
            toast.success("画像を削除しました");
        } catch (error) {
            toast.error("削除に失敗しました");
        } finally {
            setUploading(false);
        }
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