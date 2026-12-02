import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MCUBES | Luxury Perfumes',
  description: 'Signature Fragrances & Extrait de Parfum',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased selection:bg-amber-500 selection:text-black">
        {children}
      </body>
    </html>
  );
}
