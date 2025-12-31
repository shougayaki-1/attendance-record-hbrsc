"use client";

import { useState } from "react";
import { updateAnnouncement } from "@/actions/announcement-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Edit, Loader2 } from "lucide-react";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Textarea } from "@/components/ui/textarea"; // ★追加

type Props = {
  announcement: {
    id: string;
    title: string;
    content: string;
    importance: string;
  };
};

export function EditAnnouncementDialog({ announcement }: Props) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [content, setContent] = useState(announcement.content);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      await updateAnnouncement(formData);
      setOpen(false);
    } catch (error) {
      alert("更新に失敗しました");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-gray-500 hover:text-blue-600">
          <Edit className="h-4 w-4 mr-1" />
          編集
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>お知らせ編集</DialogTitle>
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
                <RadioGroupItem value="high" id="edit-high" />
                <Label htmlFor="edit-high" className="font-normal cursor-pointer text-red-600">重要</Label>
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
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">本文</Label>
            <Textarea
              id="content"
              name="content"
              defaultValue={announcement.content}
              className="min-h-[200px]"
              required
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              更新する
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}