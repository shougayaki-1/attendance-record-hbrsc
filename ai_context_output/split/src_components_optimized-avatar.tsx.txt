"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import Image from "next/image";
import { cn } from "@/lib/utils";

type Props = {
    src: string | null | undefined;
    fallback: string;
    className?: string;
    alt?: string;
};

export function OptimizedAvatar({ src, fallback, className, alt = "Avatar" }: Props) {
    return (
        <Avatar className={cn("relative overflow-hidden", className)}>
            {src ? (
                <Image
                    src={src}
                    alt={alt}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover"
                    priority={false} // 遅延読み込み有効
                />
            ) : null}
            <AvatarFallback className="bg-slate-100 text-slate-500 font-bold">
                {fallback}
            </AvatarFallback>
        </Avatar>
    );
}