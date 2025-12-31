export function LinkifiedText({ content }: { content: string | null }) {
    if (!content) return null;

    return (
        <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
            {content.split('\n').map((line, i) => (
                <div key={i} className="min-h-[1.5em]">
                    {line.split(/(https?:\/\/[^\s]+)/g).map((part, j) => {
                        if (part.match(/https?:\/\/[^\s]+/)) {
                            return (
                                <a
                                    key={j}
                                    href={part}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 hover:underline break-all"
                                >
                                    {part}
                                </a>
                            );
                        }
                        return part;
                    })}
                </div>
            ))}
        </div>
    );
}