import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function TeamLoading() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full p-4 md:p-8">
            <Card className="md:col-span-1 h-[400px] border-0 shadow-sm rounded-2xl w-full">
                <CardHeader className="border-b border-slate-50 px-4 pt-4 pb-2">
                    <Skeleton className="h-6 w-32 rounded-lg" />
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-center gap-3">
                            <Skeleton className="h-10 w-10 rounded-full" />
                            <div className="space-y-1 flex-1">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-3 w-16" />
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>

            <Card className="md:col-span-2 h-[400px] border-0 shadow-sm rounded-2xl w-full">
                <CardHeader className="border-b border-slate-50 px-4 pt-4 pb-2">
                    <Skeleton className="h-6 w-48 rounded-lg" />
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                    {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-20 w-full rounded-xl" />
                    ))}
                </CardContent>
            </Card>
        </div>
    );
}