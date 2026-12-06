import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // ขยายเพดานเป็น 5 MB
        cleanupOutdatedCaches: true, // ลบแคชเวอร์ชันเก่าทิ้งอัตโนมัติ
        skipWaiting: true,           // บังคับใช้เวอร์ชันใหม่ทันทีไม่ต้องรอปิดแอป
        clientsClaim: true,          // ให้หน้าเว็บที่เปิดอยู่รับไฟล์ใหม่ทันที
      },
      manifest: {
        name: 'บ้านเรา',
        short_name: 'ban rao',
        description: 'ระบบบริหารชุมชน บริหารประปา, บริหารเงินกองทุน และอื่นๆ',
        theme_color: '#dc2626',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png' }
        ],
        // ทางลัดสำหรับเจ้าของร้านค้า (กดค้างที่ไอคอนแอปบนมือถือจะเด้งเข้าจัดการร้านได้ทันที)
        shortcuts: [
          {
            name: 'จัดการร้านค้าของฉัน',
            short_name: 'ร้านของฉัน',
            description: 'ดูคำสั่งซื้อและเพิ่มสินค้า',
            url: '/my-shop',
            icons: [{ src: '/icon-192x192.png', sizes: '192x192' }]
          }
        ]
      }
    })
  ]
});