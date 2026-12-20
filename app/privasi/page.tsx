import type { Metadata } from 'next';
import SubpageShell from '@/components/SubpageShell';
import { getSiteTerpadu } from '@/lib/katalog';
import { SITE_URL } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi - Yayasan Al Ikhlas 86',
  description: 'Kebijakan privasi layanan digital Yayasan Al Ikhlas 86: data apa yang dikumpulkan, untuk apa dipakai, dan bagaimana dilindungi.',
  alternates: { canonical: '/privasi/' },
  openGraph: { title: 'Kebijakan Privasi Al Ikhlas 86', description: 'Data yang dikumpulkan layanan digital Yayasan Al Ikhlas 86 dan cara melindunginya.', url: `${SITE_URL}/privasi/`, type: 'website' },
};

const TERAKHIR = '20 Desember 2026';

export default async function HalamanPrivasi() {
  const c = await getSiteTerpadu();
  return (
    <SubpageShell content={c}>
      <section className="container section sub-section">
        <div className="section-heading">
          <h1 className="sub-title">Kebijakan Privasi</h1>
          <p>Berlaku untuk situs yayasanalikhlas86.sch.id dan layanan digital Yayasan Al Ikhlas 86 (pendaftaran siswa baru dan aplikasi layanan sekolah). Terakhir diperbarui {TERAKHIR}.</p>
        </div>

        <h2 className="daftar-judul">Data yang kami kumpulkan</h2>
        <ul className="daftar-jenjang">
          <li><strong>Pendaftaran siswa baru</strong><span>Nama orang tua/wali, nama calon siswa, alamat email, nomor WhatsApp, isian formulir pendaftaran, dan berkas yang Anda unggah (mis. akta kelahiran, kartu keluarga).</span></li>
          <li><strong>Aplikasi layanan sekolah: akun</strong><span>Nama, nomor telepon, alamat email (bila ada), dan identitas akun pengguna (orang tua, guru, pegawai) yang terdaftar di sekolah.</span></li>
          <li><strong>Aplikasi layanan sekolah: data akademik dan administrasi</strong><span>Data yang diperlukan sekolah untuk menjalankan layanan, misalnya presensi, jadwal, tugas dan materi, nilai raport, tagihan dan riwayat pembayaran siswa, serta aduan.</span></li>
          <li><strong>Foto dan berkas</strong><span>Foto profil dan berkas yang Anda unggah, misalnya lampiran tugas.</span></li>
          <li><strong>Pengenalan wajah untuk presensi</strong><span>Hanya bila Anda atau sekolah mendaftarkannya. Sejak 20 Desember 2026 server kami tidak menyimpan foto wajah Anda: foto yang dikirim saat perekaman dan saat presensi hanya diproses sesaat untuk dihitung menjadi model matematika (deretan angka), lalu dibuang. Yang tersimpan hanyalah model matematika itu (data biometrik, bukan foto), dalam keadaan terenkripsi (AES-256).</span></li>
          <li><strong>Lokasi</strong><span>Lokasi perangkat hanya saat Anda memakai fitur presensi berbasis lokasi. Aplikasi tidak melacak lokasi di latar belakang.</span></li>
          <li><strong>Komentar dan pesan</strong><span>Komentar pada berita dan tugas serta aduan yang Anda kirim lewat aplikasi.</span></li>
          <li><strong>Notifikasi</strong><span>Pengenal perangkat (token notifikasi) agar pemberitahuan dari sekolah dapat dikirim ke perangkat Anda.</span></li>
          <li><strong>Izin di perangkat</strong><span>Kamera (scan kode dan pendaftaran wajah), lokasi (presensi), dan notifikasi. Semuanya dapat Anda cabut kapan saja lewat pengaturan perangkat.</span></li>
          <li><strong>Akun Google pengirim email</strong><span>Admin sekolah dapat menghubungkan satu akun Google agar sistem dapat mengirim email pemberitahuan. Izin yang diminta hanya &quot;mengirim email&quot;. Kami tidak membaca, menyimpan, atau mengakses isi kotak masuk maupun kontak akun tersebut.</span></li>
        </ul>

        <h2 className="daftar-judul">Untuk apa data dipakai</h2>
        <ul className="daftar-jenjang">
          <li><strong>Memproses pendaftaran dan layanan</strong><span>Memverifikasi pendaftaran, menghubungi orang tua, mengirim Key formulir, tanda pembayaran, jadwal, dan pengumuman penerimaan siswa baru.</span></li>
          <li><strong>Tidak dijual atau dibagikan</strong><span>Data tidak dijual dan tidak diberikan kepada pihak ketiga untuk kepentingan iklan atau pemasaran. Data hanya dapat dilihat petugas sekolah yang berwenang pada jenjang terkait. Aplikasi tidak menampilkan iklan. Penyedia infrastruktur (server, penyimpanan berkas, dan notifikasi) hanya memproses data atas nama kami.</span></li>
        </ul>

        <h2 className="daftar-judul">Perlindungan dan penyimpanan</h2>
        <ul className="daftar-jenjang">
          <li><strong>Keamanan</strong><span>Koneksi memakai HTTPS. Berkas pendaftar disimpan terpisah dan hanya dapat dibuka petugas berwenang. Kunci akses dan token disimpan terenkripsi, begitu pula data biometrik pengenalan wajah.</span></li>
          <li><strong>Lama penyimpanan</strong><span>Data disimpan selama diperlukan untuk proses penerimaan dan administrasi sekolah, lalu dapat dihapus atas permintaan sesuai ketentuan yang berlaku.</span></li>
        </ul>

        <h2 className="daftar-judul">Hak Anda</h2>
        <p className="daftar-catatan">Anda dapat meminta untuk melihat, memperbaiki, atau menghapus data Anda (termasuk data pengenalan wajah, tanpa menghapus seluruh akun) dengan menghubungi administrasi sekolah melalui halaman Kontak atau email support@yayasanalikhlas86.sch.id. Izin akun Google yang diberikan dapat dicabut kapan saja di myaccount.google.com/permissions.</p>

        <h2 className="daftar-judul">Kontak</h2>
        <p className="daftar-catatan">Yayasan Al Ikhlas 86, Jakasetia, Bekasi Selatan. Pertanyaan tentang kebijakan ini dapat disampaikan melalui halaman <a href="/#kontak">Kontak</a> atau tombol &quot;Hubungi administrasi&quot; di halaman <a href="/pendaftaran/">Pendaftaran</a>.</p>
      </section>
    </SubpageShell>
  );
}
