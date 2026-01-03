"use client";

import { useState } from "react";
import { TeamSummary, updateTeamStatus } from "@/actions/super-admin-actions";
import { TableCell, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function AdminTeamRow({ team }: { team: TeamSummary }) {
    const [isLoading, setIsLoading] = useState(false);

    const handleToggleGas = async (checked: boolean) => {
        setIsLoading(true);
        try {
            await updateTeamStatus(team.id, { is_gas_enabled: checked });
            toast.success(`GAS送信を ${checked ? "有効" : "無効"} にしました`);
        } catch {
            toast.error("更新に失敗しました");
        } finally {
            setIsLoading(false);
        }
    };

    const handleChangePlan = async (plan: string) => {
        setIsLoading(true);
        try {
            await updateTeamStatus(team.id, { billing_plan: plan });
            toast.success(`プランを ${plan} に変更しました`);
        } catch {
            toast.error("更新に失敗しました");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <TableRow>
            <TableCell>
                <div className="font-bold text-slate-800">{team.name}</div>
                <div className="text-[10px] text-slate-400 font-mono">{team.id}</div>
            </TableCell>
            <TableCell>{team.owner_name}</TableCell>
            <TableCell>{team.member_count}名</TableCell>
            <TableCell className="text-xs text-slate-500">
                {format(new Date(team.created_at), "yyyy/MM/dd")}
            </TableCell>
            <TableCell>
                <Select defaultValue={team.billing_plan} onValueChange={handleChangePlan} disabled={isLoading}>
                    <SelectTrigger className="h-8 w-24 text-xs">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="free">Free</SelectItem>
                        <SelectItem value="pro">Pro</SelectItem>
                        <SelectItem value="enterprise">Ent</SelectItem>
                    </SelectContent>
                </Select>
            </TableCell>
            <TableCell>
                <div className="flex items-center gap-2">
                    <Switch
                        checked={team.is_gas_enabled}
                        onCheckedChange={handleToggleGas}
                        disabled={isLoading}
                    />
                    <span className="text-xs text-slate-500">
                        {team.is_gas_enabled ? "有効" : "無効"}
                    </span>
                </div>
            </TableCell>
            <TableCell>
                {isLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
            </TableCell>
        </TableRow>
    );
}