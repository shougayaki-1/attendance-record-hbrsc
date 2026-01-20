import { LandingPage } from "@/components/landing-page";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Attendanceについて | チーム管理をもっと簡単に",
    description: "ログイン不要で使えるチーム出欠管理アプリ。スポーツ少年団、部活動、サークル運営の負担を減らします。",
};

export default function AboutPage() {
    return <LandingPage />;
}