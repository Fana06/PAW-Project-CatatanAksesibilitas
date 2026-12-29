document.addEventListener("DOMContentLoaded", () => {
  const badge = document.getElementById("api-badge");
  const badgeText = document.getElementById("api-badge-text");
  const desc = document.getElementById("api-status-desc");
  const metaServer = document.getElementById("meta-server");
  const metaGemini = document.getElementById("meta-gemini");
  const metaTelegram = document.getElementById("meta-telegram");
  const metaWaktu = document.getElementById("meta-waktu");
  const rawLabel = document.getElementById("status-label");
  const rawOutput = document.getElementById("status-output");
  const btnCek = document.getElementById("btn-cek-api");

  if (!badge) return;

  function setStatus(tipe, label, pesan) {
    badge.className = `api-badge api-badge--${tipe}`;
    badgeText.textContent = label;
    desc.textContent = pesan;
  }

  async function cekStatusApi() {
    if (btnCek) btnCek.disabled = true;
    setStatus("loading", "Memeriksa...", "Sedang mengecek koneksi ke /api/status...");

    try {
      const response = await fetch("/api/status", {
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const waktu = data.waktuServer
        ? new Date(data.waktuServer).toLocaleTimeString("id-ID")
        : "-";

      metaServer.textContent = `Aktif (uptime ${data.uptimeDetik ?? 0} dtk)`;
      metaWaktu.textContent = waktu;
      if (metaTelegram) {
        metaTelegram.textContent = data.telegramTerpasang ? "Aktif (Long Polling)" : "Belum diisi";
      }

      if (rawOutput) rawOutput.textContent = JSON.stringify(data, null, 2);
      if (rawLabel) {
        rawLabel.textContent = "Server berjalan";
        rawLabel.classList.remove("is-offline");
        rawLabel.classList.add("is-online");
      }

      if (data.geminiTerpasang) {
        metaGemini.textContent = `Terpasang (${data.modelAi || "aktif"})`;
        setStatus(
          "ok",
          "API Berhasil Dipasang",
          `${data.aplikasi} terhubung penuh ke REST API, Gemini AI, dan layanan pendukung.`
        );
      } else {
        metaGemini.textContent = "API Key belum diisi";
        setStatus(
          "warn",
          "REST API Aktif (AI Belum Siap)",
          "Endpoint /api/status aktif, tetapi GEMINI_API_KEY di server belum dikonfigurasi."
        );
      }
    } catch (error) {
      metaServer.textContent = "Tidak merespons";
      metaGemini.textContent = "-";
      if (metaTelegram) metaTelegram.textContent = "-";
      metaWaktu.textContent = new Date().toLocaleTimeString("id-ID");

      if (rawOutput) rawOutput.textContent = error.message;
      if (rawLabel) {
        rawLabel.textContent = "Tidak terhubung";
        rawLabel.classList.remove("is-online");
        rawLabel.classList.add("is-offline");
      }

      setStatus(
        "error",
        "API Tidak Terhubung",
        "Gagal menghubungi /api/status. Pastikan server Express sedang berjalan."
      );
    } finally {
      if (btnCek) btnCek.disabled = false;
    }
  }

  if (btnCek) {
    btnCek.addEventListener("click", cekStatusApi);
  }

  cekStatusApi();
});
