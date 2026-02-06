"use client";

import { useState, useEffect } from "react";
import { getAuditLogs } from "@/actions/super-admin-actions";
import { AuditLog } from "@/types/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Loader2, RefreshCw, Search, FileJson } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function AuditLogsTab() {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [filterUser, setFilterUser] = useState("");
    const [filterAction, setFilterAction] = useState("");

    const fetchLogs = async () => {
        setIsLoading(true);
        try {
            const data = await getAuditLogs({
                userId: filterUser || undefined,
                action: filterAction || undefined,
                limit: 100
            });
            setLogs(data);
        } catch (e) {
            console.error(e);
            toast.error("ログの取得に失敗しました");
        } finally {
            setIsLoading(false);
        }
    };

    // 初回ロード
    useEffect(() => {
        fetchLogs();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'success': return "bg-green-100 text-green-700 hover:bg-green-100 border-green-200";
            case 'failure': return "bg-red-100 text-red-700 hover:bg-red-100 border-red-200";
            case 'warning': return "bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-yellow-200";
            default: return "bg-slate-100 text-slate-700 hover:bg-slate-100 border-slate-200";
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center justify-between bg-white p-4 rounded-xl border shadow-sm">
                <div className="flex gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-48">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                        <Input 
                            placeholder="User ID..." 
                            value={filterUser} 
                            onChange={(e) => setFilterUser(e.target.value)}
                            className="pl-9 bg-slate-50"
                        />
                    </div>
                    <div className="relative flex-1 sm:w-48">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                        <Input 
                            placeholder="Action..." 
                            value={filterAction} 
                            onChange={(e) => setFilterAction(e.target.value)}
                            className="pl-9 bg-slate-50"
                        />
                    </div>
                </div>
                <Button onClick={fetchLogs} disabled={isLoading} className="gap-2">
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    更新
                </Button>
            </div>

            <div className="border rounded-xl bg-white overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <Table className="min-w-[800px]">
                        <TableHeader className="bg-slate-50">
                            <TableRow>
                                <TableHead className="w-[180px]">日時</TableHead>
                                <TableHead>Action</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>User / IP</TableHead>
                                <TableHead className="text-right">Details</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {logs.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-24 text-center text-slate-500">
                                        ログがありません
                                    </TableCell>
                                </TableRow>
                            ) : (
                                logs.map((log) => (
                                    <TableRow key={log.id} className="hover:bg-slate-50">
                                        <TableCell className="font-mono text-xs">
                                            {format(new Date(log.timestamp), "yyyy/MM/dd HH:mm:ss")}
                                        </TableCell>
                                        <TableCell>
                                            <span className="font-bold text-slate-700">{log.action}</span>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className={cn("border", getStatusColor(log.status))}>
                                                {log.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col text-xs">
                                                <span className="font-mono text-slate-600">{log.user_id || "Guest"}</span>
                                                <span className="text-slate-400">{log.ip_address}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                                        <FileJson className="h-4 w-4 text-slate-500" />
                                                    </Button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                                                    <DialogHeader>
                                                        <DialogTitle>Log Details</DialogTitle>
                                                    </DialogHeader>
                                                    <div className="space-y-2 mt-2">
                                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                                            <div>
                                                                <span className="font-bold block text-slate-500">Timestamp</span>
                                                                {log.timestamp}
                                                            </div>
                                                            <div>
                                                                <span className="font-bold block text-slate-500">ID</span>
                                                                {log.id}
                                                            </div>
                                                            <div>
                                                                <span className="font-bold block text-slate-500">Team ID</span>
                                                                {log.team_id || "-"}
                                                            </div>
                                                            <div>
                                                                <span className="font-bold block text-slate-500">Env</span>
                                                                {log.environment}
                                                            </div>
                                                        </div>
                                                        <div className="mt-4">
                                                            <span className="font-bold block text-slate-500 text-sm mb-1">JSON Payload</span>
                                                            <pre className="bg-slate-900 text-slate-50 p-4 rounded-lg text-xs overflow-x-auto font-mono">
                                                                {JSON.stringify(JSON.parse(log.details), null, 2)}
                                                            </pre>
                                                        </div>
                                                    </div>
                                                </DialogContent>
                                            </Dialog>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </div>
    );
}