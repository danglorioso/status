import type { Metadata, Viewport } from "next";
import { Sora } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const sora = Sora({ variable: "--font-sora", subsets: ["latin"] });

export const metadata: Metadata = {
    title: "Dan Glorioso's System Status",
    description: "Live status, uptime and outage history for Dan Glorioso's projects",
    icons: { icon: "/favicon.ico" },
};

export const viewport: Viewport = { themeColor: "#0a1230", colorScheme: "dark" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en">
            <body className={sora.variable}>
                {children}
                <Analytics />
            </body>
        </html>
    );
}
