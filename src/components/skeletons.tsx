import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardListSkeleton() {
    return (
        <Card className="border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-full">
            <CardHeader className="border-b bg-slate-50/50 px-5 py-4">
                <Skeleton className="h-6 w-48 rounded-lg" />
            </CardHeader>
            <CardContent className="p-4 md:p-6 space-y-4">
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex gap-4 p-4 border rounded-2xl bg-white">
                        <Skeleton className="w-14 h-14 rounded-2xl flex-shrink-0" />
                        <div className="flex-1 space-y-2 py-1">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-3 w-1/2" />
                        </div>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}