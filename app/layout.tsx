import type { Metadata, Viewport } from 'next';
import './globals.css';
import RegisterSw from '@/components/RegisterSw';

export const metadata: Metadata = {
  title: 'RAAS Airsoft Team',
  description: 'Manual de boas-vindas, carteirinha, jogos, ranking, armas e painel ADM do RAAS Airsoft Team.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'RAAS',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <RegisterSw />
        {children}
      </body>
    </html>
  );
}
