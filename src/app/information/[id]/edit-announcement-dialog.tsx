"use client";

import { useState } from "react";
import { updateAnnouncement } from "@/actions/announcement-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Edit, Loader2, CalendarClock } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { TOAST } from "@/lib/messages";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";

type Props = {
  announcement: {
    id: string;
    title: string;
    content: string;
    importance: string;
    scheduled_at?: string;
    created_at: string;
  };
};

const toLocalISOString = (date: Date) => {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export function EditAnnouncementDialog({ announcement }: Props) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const initialScheduledAt = announcement.scheduled_at
    ? toLocalISOString(new Date(announcement.scheduled_at))
    : "";

  const [scheduledAt, setScheduledAt] = useState(initialScheduledAt);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrors({});

    try {
      const formData = new FormData(e.currentTarget);

      if (scheduledAt) {
        const date = new Date(scheduledAt);
        formData.set("scheduledAt", date.toISOString());
      } else {
        formData.set("scheduledAt", "");
      }

      const res = await updateAnnouncement(formData);

      if (res?.error || res?.fieldErrors) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
        setIsSubmitting(false);
      } else {
        toast.success(TOAST.UPDATE_SUCCESS);
        setOpen(false);
        setIsSubmitting(false);
      }
    } catch (_error) { // eslint-disable-line @typescript-eslint/no-unused-vars
      toast.error("更新に失敗しました");
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-slate-500 hover:text-primary">
          <Edit className="h-4 w-4 mr-1" />
          編集
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>お知らせ編集</DialogTitle>
          <DialogDescription>お知らせの内容を修正します。</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 py-4">
          <input type="hidden" name="id" value={announcement.id} />

          <div className="space-y-2">
            <Label>重要度</Label>
            <RadioGroup name="importance" defaultValue={announcement.importance || "normal"} className="flex gap-4">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="normal" id="edit-normal" />
                <Label htmlFor="edit-normal" className="font-normal cursor-pointer">通常</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="high" id="edit-high" className="text-red-500 border-red-500 text-red-600 focus:ring-red-500" />
                <Label htmlFor="edit-high" className="font-bold cursor-pointer text-red-600">重要</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">タイトル</Label>
            <Input
              id="title"
              name="title"
              defaultValue={announcement.title}
              required
              className={cn("rounded-xl h-10 font-bold", errors.title && "border-red-300")}
            />
            <FormError messages={errors.title} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">本文</Label>
            <Textarea
              id="content"
              name="content"
              defaultValue={announcement.content}
              className={cn("min-h-[200px] rounded-xl", errors.content && "border-red-300")}
              required
            />
            <FormError messages={errors.content} />
          </div>

          <div className="space-y-2 pt-2 border-t">
            <Label className="flex items-center gap-2 text-slate-700"><CalendarClock className="h-4 w-4" /> 予約投稿日時</Label>
            <Input
              type="datetime-local"
              className={cn("rounded-xl h-10 w-full sm:w-auto", errors.scheduledAt && "border-red-300")}
              value={scheduledAt}
              onChange={e => setScheduledAt(e.target.value)}
            />
            <FormError messages={errors.scheduledAt} />
            <p className="text-[10px] text-slate-400">設定しない（空欄の）場合は即時公開扱いになります。</p>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isSubmitting} className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              更新する
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}