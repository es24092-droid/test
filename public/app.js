document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("overlay");
  const openBtn = document.getElementById("openBtn");
  const closeBtn = document.getElementById("closeBtn");
  const form = document.getElementById("signupForm");
  const msg = document.getElementById("confirmationMessage");

  openBtn.addEventListener("click", () => {
    overlay.style.display = "flex";
  });

  closeBtn.addEventListener("click", () => {
    overlay.style.display = "none";
  });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.style.display = "none";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const body = new URLSearchParams(new FormData(form));

    const res = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });

    if (!res.ok) {
      alert("حدث خطأ أثناء التسجيل، حاول مرة أخرى.");
      return;
    }

    overlay.style.display = "none";
    msg.style.display = "block";
    setTimeout(() => (msg.style.display = "none"), 2500);
    form.reset();
  });
});