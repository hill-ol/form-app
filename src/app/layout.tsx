import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { SessionProvider } from 'next-auth/react'
import './globals.css'
import ErrorBoundary from '@/components/ErrorBoundary'

const inter = Inter({
    subsets: ['latin'],
    weight: ['400', '500', '600', '700', '900'],
    variable: '--font-inter',
    display: 'swap',
})

export const metadata: Metadata = {
    title: 'FORM.',
    description: 'Personal life tracker',
    manifest: '/manifest.json',
    appleWebApp: {
        capable: true,
        statusBarStyle: 'black-translucent',
        title: 'FORM.',
    },
    other: {
        'apple-mobile-web-app-capable': 'yes',
    }
}

export const viewport: Viewport = {
    themeColor: '#FAF7F0',
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={inter.variable}>
        <head>
            <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        </head>
        <body className="min-h-screen">
        <SessionProvider>
            <ErrorBoundary>
                {children}
            </ErrorBoundary>
        </SessionProvider>
        </body>
        </html>
    )
}