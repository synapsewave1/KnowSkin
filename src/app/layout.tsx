import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { Shell } from "@/components/shell";
import "./globals.css";

const fig = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
});

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KnowSkin",
  description:
    "KnowSkin is a scrolling feed that challenges dermatology misinformation. Vote LEGIT or FAKE. On the sample claims, FAKE is the scored answer and earns 1 point.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`dark ${fig.variable} ${display.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full bg-black text-white">
        <AuthProvider>
          <Shell>{children}</Shell>
        </AuthProvider>
      </body>
    </html>
  );
}
