import { redirect } from "next/navigation";
import { getAllTeamsForAdmin, isSuperAdmin } from "@/actions/super-admin-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"; // ★追加
import { ShieldAlert, Activity, Users } from "lucide-react";
import { AdminTeamRow } from "./admin-team-row";
import { AuditLogsTab } from "./audit-logs-tab"; // ★追加

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
    const allowed = await isSuperAdmin();
    if (!allowed) {
        redirect("/");
    }

    // チームデータ取得（Server Side）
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
                        <p className="text-slate-500 text-sm">システム全体のチーム管理・監視</p>
                    </div>
                </div>

                <Tabs defaultValue="teams" className="w-full space-y-6">
                    <TabsList className="bg-white p-1 rounded-xl border shadow-sm">
                        <TabsTrigger value="teams" className="gap-2 rounded-lg data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900">
                            <Users className="h-4 w-4" /> チーム管理
                        </TabsTrigger>
                        <TabsTrigger value="logs" className="gap-2 rounded-lg data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900">
                            <Activity className="h-4 w-4" /> 操作ログ・監査
                        </TabsTrigger>
                    </TabsList>

                    {/* チーム一覧タブ */}
                    <TabsContent value="teams" className="space-y-6">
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
                                <Table className="min-w-[1000px]">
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
                    </TabsContent>

                    {/* 監査ログタブ */}
                    <TabsContent value="logs">
                        <AuditLogsTab />
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}