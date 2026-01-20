import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownText({ content }: { content: string | null }) {
  if (!content) return null;

  return (
    <div className="prose prose-sm max-w-none text-gray-700 break-words">
      <ReactMarkdown 
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline" />
          ),
          p: ({ node: _node, ...props }) => <p {...props} className="mb-2 last:mb-0 leading-relaxed" />,
          ul: ({ node: _node, ...props }) => <ul {...props} className="list-disc list-inside mb-2" />,
          ol: ({ node: _node, ...props }) => <ol {...props} className="list-decimal list-inside mb-2" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}