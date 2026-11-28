import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chiang Mai Pulse",
  description: "Hyper-local Smart City discovery & footfall platform for Chiang Mai",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "2rem", background: "#0b1020", color: "#f8fafc" }}>
        {children}
      </body>
    </html>
  );
}
