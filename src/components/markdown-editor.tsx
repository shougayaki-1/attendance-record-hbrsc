"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Bold, List, Link as LinkIcon, Heading1 } from "lucide-react";
import { useRef } from "react";

type Props = {
    value: string;
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
    name?: string;
    placeholder?: string;
    className?: string;
};

export function MarkdownEditor({ value, onChange, name, placeholder, className }: Props) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const insertText = (before: string, after: string = "") => {
        const textarea = textareaRef.current;
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = textarea.value;
        const selection = text.substring(start, end);

        const newText = text.substring(0, start) + before + selection + after + text.substring(end);

        // ReactのonChangeイベントを発火させるための擬似イベント作成
        const event = {
            target: { value: newText, name: name || "" }
        } as React.ChangeEvent<HTMLTextAreaElement>;

        onChange(event);

        // カーソル位置を戻す
        setTimeout(() => {
            textarea.focus();
            textarea.setSelectionRange(start + before.length, end + before.length);
        }, 0);
    };

    return (
        <div className="space-y-2">
            <div className="flex gap-1">
                <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => insertText("**", "**")} title="太字">
                    <Bold className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => insertText("# ")} title="見出し">
                    <Heading1 className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => insertText("- ")} title="リスト">
                    <List className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => insertText("[", "](url)")} title="リンク">
                    <LinkIcon className="h-4 w-4" />
                </Button>
            </div>
            <Textarea
                ref={textareaRef}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className={className}
            />
        </div>
    );
}