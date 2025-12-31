"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

// 型定義は next-themes の仕様に合わせる
type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>;

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
    return <NextThemesProvider {...props}>{children}</NextThemesProvider>
}