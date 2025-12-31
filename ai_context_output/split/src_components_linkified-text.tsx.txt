import React from 'react';

export function LinkifiedText({ content }: { content: string | null }) {
    if (!content) return null;

    // URLを検出してリンク化する正規表現
    const urlRegex = /(https?:\/\/[^\s]+)/g;

    return (
        <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {content.split(urlRegex).map((part, i) => {
                if (part.match(urlRegex)) {
                    return (
                        <a
                            key={i}
                            href={part}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline font-bold break-all"
                        >
                            {part}
                        </a>
                    );
                }
                return <React.Fragment key={i}>{part}</React.Fragment>;
            })}
        </div>
    );
}