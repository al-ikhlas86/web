import Link from 'next/link';
import { House } from '@phosphor-icons/react/dist/ssr/House';
import VirtualTourCanvas from '@/components/VirtualTourCanvas';
import { getSiteContent } from '@/lib/site-content';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Virtual Tour | Al Ikhlas 86', description: 'Jelajahi perjalanan virtual tour Al Ikhlas 86.' };

export default async function VirtualTourPage() {
  const { tour } = await getSiteContent();
  return (
    <main className="tour-page">
      <Link href="/" className="tour-home-link" aria-label="Kembali ke Beranda"><span className="tour-home-ikon"><House size={16} weight="fill" aria-hidden="true" /></span><span>Kembali ke Beranda</span></Link>
      <VirtualTourCanvas titik={tour.titik} />
    </main>
  );
}
