"use client";

import { useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client"; // クライアント用を使う
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, X } from "lucide-react";

type Props = {
    currentUrl?: string | null;
    onUploadComplete: (url: string) => void;
    folder?: "teams" | "members"; // 保存先フォルダ分け用
};

export function ImageUpload({ currentUrl, onUploadComplete, folder = "teams" }: Props) {
    const [uploading, setUploading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(currentUrl || null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const supabase = createClient();

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        try {
            const file = event.target.files?.[0];
            if (!file) return;

            setUploading(true);

            // 1. ファイル名をユニークにする (例: teams/12345-logo.png)
            const fileExt = file.name.split('.').pop();
            const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

            // 2. Supabase Storageにアップロード
            const { error: uploadError } = await supabase.storage
                .from('images')
                .upload(fileName, file);

            if (uploadError) {
                throw uploadError;
            }

            // 3. 公開URLを取得
            const { data } = supabase.storage
                .from('images')
                .getPublicUrl(fileName);

            // 4. 完了通知
            setPreviewUrl(data.publicUrl);
            onUploadComplete(data.publicUrl);

        } catch (error) {
            alert("画像のアップロードに失敗しました");
            console.error(error);
        } finally {
            setUploading(false);
        }
    };

    const handleRemove = () => {
        setPreviewUrl(null);
        onUploadComplete(""); // URLを空にする
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    return (
        <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 border-2 border-slate-200">
                <AvatarImage src={previewUrl || ""} className="object-cover" />
                <AvatarFallback className="bg-slate-100 text-slate-400">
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
                    >
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        画像を{previewUrl ? "変更" : "アップロード"}
                    </Button>

                    {previewUrl && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={handleRemove}
                            className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    )}
                </div>
                <p className="text-[10px] text-gray-400">推奨: 正方形の画像 (JPG, PNG)</p>

                {/* 隠しinput */}
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileChange}
                />
            </div>
        </div>
    );
}