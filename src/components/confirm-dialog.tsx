"use client";

import * as React from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConfirmOptions = {
    title: string;
    /** 本文。改行（\n）はそのまま表示される。 */
    description?: string;
    confirmText?: string;
    cancelText?: string;
    /** 破壊的操作（削除など）は "destructive" で確認ボタンを赤くする。 */
    variant?: "default" | "destructive";
};

type ConfirmContextValue = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = React.createContext<ConfirmContextValue | null>(null);

/**
 * window.confirm の置き換え。Promise を返すので
 * `if (!(await confirm({ ... }))) return;` のように命令的に書ける。
 */
export function useConfirm(): ConfirmContextValue {
    const ctx = React.useContext(ConfirmContext);
    if (!ctx) {
        throw new Error("useConfirm は ConfirmProvider の内側で使用してください");
    }
    return ctx;
}

/**
 * アプリ全体で共有する確認ダイアログのプロバイダ。ルートレイアウトに一度だけ配置する。
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
    const [open, setOpen] = React.useState(false);
    const [options, setOptions] = React.useState<ConfirmOptions | null>(null);
    const resolverRef = React.useRef<((value: boolean) => void) | null>(null);

    const confirm = React.useCallback<ConfirmContextValue>((opts) => {
        setOptions(opts);
        setOpen(true);
        return new Promise<boolean>((resolve) => {
            resolverRef.current = resolve;
        });
    }, []);

    const settle = React.useCallback((result: boolean) => {
        resolverRef.current?.(result);
        resolverRef.current = null;
        setOpen(false);
    }, []);

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            <AlertDialog
                open={open}
                onOpenChange={(next) => {
                    // 外側クリック/Escで閉じた場合はキャンセル扱い
                    if (!next) settle(false);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{options?.title}</AlertDialogTitle>
                        {options?.description && (
                            <AlertDialogDescription className="whitespace-pre-line">
                                {options.description}
                            </AlertDialogDescription>
                        )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => settle(false)}>
                            {options?.cancelText ?? "キャンセル"}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className={cn(options?.variant === "destructive" && buttonVariants({ variant: "destructive" }))}
                            onClick={() => settle(true)}
                        >
                            {options?.confirmText ?? "OK"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </ConfirmContext.Provider>
    );
}
