import type { Metadata, Viewport } from 'next';
import '@medaster/design-system/styles.css';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { Preloader } from '@/components/Preloader';

const title = 'MEDASTER — Healthcare, Connected Intelligently.';
const description =
  'MEDASTER connects emergency SOS, real-time blood availability, hospital bed status, doctor and diagnostic discovery and an AI medical assistant into one healthcare ecosystem. Built for India, designed for everyone.';

export const metadata: Metadata = {
  title: { default: title, template: '%s · MEDASTER' },
  description,
  applicationName: 'MEDASTER',
  keywords: [
    'MEDASTER',
    'emergency SOS',
    'blood bank',
    'hospital bed availability',
    'diagnostic price comparison',
    'doctor near you',
    'AI medical assistant',
    'healthcare platform India',
  ],
  openGraph: {
    title,
    description,
    siteName: 'MEDASTER',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title, description },
  icons: {
    icon: [
      { url: '/brand/symbol.svg', type: 'image/svg+xml' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/brand/app-icon.svg' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#FAF7F0',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-white font-sans text-meda-ink antialiased">
        <Preloader />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
