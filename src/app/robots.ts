import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://attendance-app.com';

    return {
        rules: {
            userAgent: '*',
            allow: ['/', '/login', '/privacy', '/terms'],
            disallow: [
                '/api/',      // APIルートは隠す
                '/teams/',    // チーム内部は隠す
                '/events/',   // イベント詳細も隠す
                '/profile',   // 個人設定は隠す
                '/family/',   // 家族設定は隠す
                '/information/', // お知らせ詳細は隠す
            ],
        },
        sitemap: `${baseUrl}/sitemap.xml`,
    };
}