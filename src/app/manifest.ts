import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Attendance Record',
    short_name: 'Attendance',
    description: 'Team attendance management application',
    start_url: '/',
    scope: '/', // ★追加: これによりアプリ全体がPWAの範囲内であると明示します
    display: 'standalone',
    orientation: 'portrait', // ★追加: 基本的に縦画面で固定
    background_color: '#F8F9FA',
    theme_color: '#2255CC',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}