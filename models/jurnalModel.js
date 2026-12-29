/**
 * Model statis ringkasan jurnal ilmiah utama (`models/jurnalModel.js`).
 *
 * Menyimpan satu sumber data tunggal (*single source of truth*) untuk ulasan jurnal
 * "Using Blended HTML-CSS-JS Semantic to Implement Web Accessibility Principles"
 * karya Daniel Dang (Proceedings: CITRENZ 2023, hlm. 70–77, DOI: 10.34074/proc.240110).
 *
 * Data ini dipakai bersama oleh:
 * 1. Halaman web `/ulasan` (`controllers/homeController.js` -> `views/ulasan.ejs`)
 * 2. AI Accessibility Assistant (`services/chatContextService.js`) sebagai data referensi
 *    agar jawaban AI tentang isi jurnal selalu faktual dan sinkron dengan website.
 */

function deepFreeze(objek) {
  Object.values(objek).forEach((nilai) => {
    if (nilai && typeof nilai === "object") deepFreeze(nilai);
  });
  return Object.freeze(objek);
}

const RINGKASAN_JURNAL = deepFreeze({
  judul: "Using Blended HTML-CSS-JS Semantic to Implement Web Accessibility Principles",
  penulis: "Daniel Dang",
  publikasi: "Proceedings: CITRENZ 2023",
  halaman: "70–77",
  doi: "10.34074/proc.240110",
  urlDoi: "https://doi.org/10.34074/proc.240110",
  sitasi:
    "Dang, D. (2024). “Using Blended HTML-CSS-JS Semantic to Implement Web Accessibility Principles.” Proceedings: CITRENZ 2023 Conference, 70–77. https://doi.org/10.34074/proc.240110",
  gambaranUmum: [
    "Artikel ini membahas pentingnya web accessibility, yaitu upaya mengurangi hambatan agar informasi dan fitur website dapat digunakan oleh lebih banyak orang. Hambatan tersebut tidak hanya berkaitan dengan disabilitas fisik, tetapi juga dapat muncul karena kondisi sementara atau situasional serta keterbatasan sosial-ekonomi.",
    "Penulis mengangkat tantangan dalam mengajarkan aksesibilitas web kepada mahasiswa dan menjelaskan bagaimana HTML, CSS, serta JavaScript yang digunakan secara tepat dapat membantu menerapkan empat prinsip aksesibilitas, yaitu Perceivable, Operable, Understandable, dan Robust (POUR)."
  ],
  intiJurnal:
    "Aksesibilitas bukan hanya membuat website terlihat baik, tetapi memastikan informasi dan fungsi website dapat dipahami serta digunakan oleh beragam pengguna.",
  fokusPembahasan: [
    {
      judul: "Prinsip aksesibilitas",
      isi: "Menjelaskan empat prinsip POUR sebagai dasar dalam membangun website yang aksesibel."
    },
    {
      judul: "Tantangan pembelajaran",
      isi: "Membahas kesulitan mengajarkan aksesibilitas web kepada mahasiswa tingkat sarjana."
    },
    {
      judul: "Penerapan teknologi",
      isi: "Menjelaskan pemanfaatan semantic HTML, CSS, dan JavaScript untuk mendukung aksesibilitas."
    }
  ],
  penerapanPour: [
    {
      prinsip: "Perceivable",
      contoh: "Teks alternatif gambar, caption media, struktur konten yang jelas.",
      tujuan: "Informasi dapat diterima melalui cara yang sesuai dengan kebutuhan pengguna."
    },
    {
      prinsip: "Operable",
      contoh: "Navigasi keyboard, indikator fokus, tombol dan tautan yang dapat digunakan.",
      tujuan: "Fungsi website dapat dioperasikan tanpa bergantung pada mouse."
    },
    {
      prinsip: "Understandable",
      contoh: "Bahasa sederhana, heading terstruktur, label form, navigasi konsisten.",
      tujuan: "Informasi dan cara menggunakan website mudah dipahami."
    },
    {
      prinsip: "Robust",
      contoh: "HTML sesuai standar, penggunaan ARIA secara tepat, pengujian dengan teknologi bantu.",
      tujuan: "Konten dapat ditafsirkan oleh berbagai browser dan assistive technology."
    }
  ],
  tantangan: [
    {
      judul: "Kompleksitas teknis",
      isi: "Materi menggabungkan banyak aspek teknis HTML, CSS, JavaScript, dan teknologi bantu."
    },
    {
      judul: "Keterbatasan waktu",
      isi: "Waktu pembelajaran perlu dibagi dengan materi pengembangan web lainnya."
    },
    {
      judul: "Keterbatasan sumber daya",
      isi: "Praktik dan pengujian membutuhkan alat serta kesempatan untuk mencoba teknologi bantu."
    },
    {
      judul: "Kurangnya kesadaran",
      isi: "Aksesibilitas dapat terlewat apabila pengembang belum memahami pentingnya kebutuhan pengguna yang beragam."
    }
  ],
  kesimpulan: [
    "Penerapan aksesibilitas perlu dilakukan sejak proses perancangan website. Penggunaan semantic HTML, CSS yang mendukung tampilan responsif dan fokus, serta JavaScript dan ARIA secara tepat dapat membantu membangun antarmuka yang lebih mudah digunakan.",
    "Namun, penulisan kode saja belum cukup. Website juga perlu diuji menggunakan alat pemeriksaan aksesibilitas dan, jika memungkinkan, melibatkan pengguna penyandang disabilitas agar hambatan nyata dapat ditemukan."
  ],
  hubunganDenganProject: [
    {
      judul: "Struktur semantic",
      isi: "Menggunakan elemen seperti header, nav, main, section, article, dan footer untuk memberi struktur halaman."
    },
    {
      judul: "Navigasi yang jelas",
      isi: "Menyediakan tautan dan tombol dengan label yang menjelaskan tujuan halaman."
    },
    {
      judul: "Form yang berlabel",
      isi: "Memberikan label pada input agar tujuan setiap kolom lebih mudah dikenali."
    },
    {
      judul: "Fokus dan responsif",
      isi: "Menyediakan indikator fokus keyboard serta tata letak yang menyesuaikan ukuran layar."
    }
  ],
  catatanProject:
    "Catatan: penerapan beberapa praktik tersebut belum berarti website otomatis 100% aksesibel. Pengujian lanjutan tetap diperlukan."
});

/**
 * Mengembalikan objek ringkasan jurnal yang bersifat read-only (deep frozen).
 *
 * @returns {typeof RINGKASAN_JURNAL}
 */
function getRingkasan() {
  return RINGKASAN_JURNAL;
}

module.exports = {
  getRingkasan
};
