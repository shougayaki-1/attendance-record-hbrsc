import { AlertCircle } from "lucide-react";

type Props = {
    messages?: string[] | string;
};

export function FormError({ messages }: Props) {
    if (!messages || messages.length === 0) return null;

    const errorList = Array.isArray(messages) ? messages : [messages];

    return (
        <div className="flex flex-col gap-1 mt-1.5 animate-in slide-in-from-top-1 fade-in duration-200">
            {errorList.map((msg, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs font-bold text-red-500">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span>{msg}</span>
                </div>
            ))}
        </div>
    );
}