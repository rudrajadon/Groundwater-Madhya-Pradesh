import { Html, Head, Main, NextScript } from 'next/document'

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <title>MPGW Monitor</title>
        <link rel="icon" href="/mpgroundwater/favicon.svg" type="image/svg+xml" />
        <meta name="description" content="MPGW Monitor - Real-time groundwater level forecasting and analysis for Madhya Pradesh" />
        <meta name="theme-color" content="#f7fbef" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Sora:wght@400;500;600;700;800&display=swap"
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
