const feedbackForm = document.querySelector("#feedback-form");
if (feedbackForm) {
  feedbackForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!feedbackForm.reportValidity()) return;

    const status = document.querySelector("#feedback-status");
    status.hidden = false;
    status.textContent = "Form berhasil divalidasi. Ini masih simulasi dan pesan belum disimpan.";
  });
}
