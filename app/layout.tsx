import type { Metadata } from 'next'
import Script from 'next/script'

export const metadata: Metadata = {
  title: '8thwall Image Tracking',
  description: 'Next.js + React Three Fiber + 8thwall image tracking',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        {/* 8thwall engine (Bazel local server) */}
        <Script
          src={`https://${process.env.NEXT_PUBLIC_XR8_HOST ?? 'localhost'}:8888/reality/app/xr/js/xr.js`}
          strategy="beforeInteractive"
        />
      </head>
      <body style={{ margin: 0, overflow: 'hidden', background: '#000' }}>
        {children}
      </body>
    </html>
  )
}
