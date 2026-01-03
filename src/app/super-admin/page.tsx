import { redirect } from "next/navigation";
import { getAllTeamsForAdmin, isSuperAdmin } from "@/actions/super-admin-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ShieldAlert, Users } from "lucide-react";
import { format } from "date-fns";
import { AdminTeamRow } from "./admin-team-row"; // クライアントコンポーネントに分離

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
    // 権限チェック
    const allowed = await isSuperAdmin();
    if (!allowed) {
        redirect("/");
    }

    const teams = await getAllTeamsForAdmin();

    return (
        <div className="min-h-screen bg-slate-50 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex items-center gap-3 mb-8">
                    <div className="bg-red-600 p-3 rounded-xl text-white">
                        <ShieldAlert className="h-8 w-8" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-extrabold text-slate-900">Super Admin Dashboard</h1>
                        <p className="text-slate-500 text-sm">システム全体のチーム管理・課金管理</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="border-0 shadow-sm">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-500">総チーム数</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">{teams.length}</div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-500">GAS有効チーム</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-blue-600">
                                {teams.filter(t => t.is_gas_enabled).length}
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-slate-500">Proプラン</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-orange-500">
                                {teams.filter(t => t.billing_plan !== 'free').length}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card className="border-0 shadow-sm overflow-hidden">
                    <CardHeader className="border-b bg-white">
                        <CardTitle>チーム一覧</CardTitle>
                    </CardHeader>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader className="bg-slate-50">
                                <TableRow>
                                    <TableHead>チーム名 / ID</TableHead>
                                    <TableHead>オーナー</TableHead>
                                    <TableHead>メンバー</TableHead>
                                    <TableHead>作成日</TableHead>
                                    <TableHead>プラン</TableHead>
                                    <TableHead>GASメール</TableHead>
                                    <TableHead></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {teams.map((team) => (
                                    <AdminTeamRow key={team.id} team={team} />
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </Card>
            </div>
        </div>
    );
}