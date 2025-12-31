"use client";

import { useState, useRef } from "react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { FileDown, FileUp, Loader2, Download, Copy } from "lucide-react";
import { bulkInsertMembers } from "./csv-actions";
import { Input } from "@/components/ui/input";

type Props = {
  teamId: string;
  members: any[];
};

export function CsvManager({ teamId, members }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ email: string; url: string; names: string[] }[] | null>(null);

  // CSVエクスポート
  const handleExport = () => {
    const data = members.map(m => ({
      名前: m.name,
      生年月日: "", 
      保護者メール: "",
      _登録済み誕生月: m.birth_month,
      _登録済み卒業年度: m.graduation_year || "",
      _連携コード: m.claim_code,
      _連携状態: m.family_id ? "連携済" : "未連携"
    }));

    const csv = Papa.unparse(data);
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `members_export_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // テンプレートDL
  const handleDownloadTemplate = () => {
    const template = [
      { 名前: "佐藤 太郎", 生年月日: "2012-04-02", 保護者メール: "sato@example.com" },
      { 名前: "佐藤 次郎", 生年月日: "2014-05-05", 保護者メール: "sato@example.com" },
      { 名前: "鈴木 花子", 生年月日: "2013-12-24", 保護者メール: "" },
    ];
    const csv = Papa.unparse(template);
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "member_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // インポート処理
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results: any) => {
        try {
          const rows = results.data;
          const validMembers = rows.map((row: any) => {
            const name = row["名前"] || row["name"];
            const birthday = row["生年月日"] || row["birthday"];
            const email = row["保護者メール"] || row["parentEmail"];

            if (!name || !birthday) return null;
            if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(birthday)) return null;

            return { name, birthday, parentEmail: email };
          }).filter((m: any) => m !== null);

          if (validMembers.length === 0) {
            alert("有効なデータが見つかりませんでした。\n必須: 名前, 生年月日(YYYY-MM-DD)");
            return;
          }

          if (confirm(`${validMembers.length}件のメンバーを一括登録しますか？`)) {
            // ★修正: 第3引数に window.location.origin を渡す
            const origin = window.location.origin;
            const res = await bulkInsertMembers(teamId, validMembers, origin);
            
            if (res.success) {
              if (res.invites && res.invites.length > 0) {
                setInviteResult(res.invites);
              } else {
                alert("登録完了しました");
              }
            } else {
              alert(res.message || "エラーが発生しました");
            }
          }
        } catch (error) {
          alert("インポート処理中にエラーが発生しました");
          console.error(error);
        } finally {
          setIsImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      }
    });
  };

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    alert("URLをコピーしました");
  };

  return (
    <>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={handleExport} disabled={members.length === 0}>
          <FileDown className="mr-2 h-4 w-4" />
          CSV出力
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={isImporting}>
              {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
              一括登録
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleDownloadTemplate} className="cursor-pointer">
              <Download className="mr-2 h-4 w-4" /> テンプレートをDL
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => fileInputRef.current?.click()} className="cursor-pointer">
              <FileUp className="mr-2 h-4 w-4" /> CSVをアップロード
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <input
          type="file"
          ref={fileInputRef}
          accept=".csv"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      <Dialog open={!!inviteResult} onOpenChange={(open) => !open && setInviteResult(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>登録完了 & 招待リンク生成</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              CSV内の「保護者メール」に基づいて、まとめて招待できるリンクを生成しました。<br/>
              このリストをコピーして、メールやLINEで配布してください。
            </p>
            <div className="border rounded-md divide-y">
              {inviteResult?.map((invite, i) => (
                <div key={i} className="p-3 flex flex-col sm:flex-row sm:items-center gap-3 text-sm">
                  <div className="w-[150px] font-bold text-gray-700 truncate" title={invite.email}>
                    {invite.email || "(メールなし)"}
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-gray-500 mb-1">
                      対象: {invite.names.join(", ")}
                    </div>
                    <div className="flex gap-2">
                      <Input value={invite.url} readOnly className="h-8 text-xs bg-slate-50 font-mono" />
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => copyUrl(invite.url)}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setInviteResult(null)}>閉じる</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}