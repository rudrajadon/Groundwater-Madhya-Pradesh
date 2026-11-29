import { Html, Head, Main, NextScript } from 'next/document'

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <title>MPGW Monitor</title>
        <link rel="icon" href="/mpgroundwater/favicon.svg" type="image/svg+xml" />
        <meta name="description" content="MPGW Monitor - Real-time groundwater level forecasting and analysis for Madhya Pradesh" />
        <meta name="theme-color" content="#3b82f6" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
