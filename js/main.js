/*
  Forsiden: bli med i et spill med kode, eller lag et nytt spill som host.
*/

document.addEventListener("DOMContentLoaded", function() {
  const form = document.getElementById("join-form");
  const codeInput = document.getElementById("code-input");
  const hostButton = document.getElementById("host-button");
  const error = document.getElementById("landing-error");

  document.getElementById("feedback-button").addEventListener("click", () => GS.openFeedback("forside"));

  const params = new URLSearchParams(location.search);
  if (params.get("kode")) codeInput.value = params.get("kode").toUpperCase();

  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const code = codeInput.value.trim().toUpperCase();
    if (!code) return;
    error.textContent = "";
    try {
      await GS.api("/api/check", { code });
      location.href = `spill.html?kode=${encodeURIComponent(code)}`;
    } catch (e) {
      error.textContent = e.message;
    }
  });

  async function createGame(hostPlays, button) {
    button.disabled = true;
    error.textContent = "";
    try {
      const { code, hostToken } = await GS.api("/api/create", { hostPlays });
      GS.store(`gs-host-${code}`, hostToken);
      // Host som spiller: hosten blir med som spiller på denne enheten og styrer spillet herfra.
      location.href = hostPlays ? `spill.html?kode=${encodeURIComponent(code)}` : `host.html?kode=${encodeURIComponent(code)}`;
    } catch (e) {
      error.textContent = e.message;
      button.disabled = false;
    }
  }

  hostButton.addEventListener("click", () => createGame(false, hostButton));
  const hostPlayButton = document.getElementById("host-play-button");
  hostPlayButton.addEventListener("click", () => createGame(true, hostPlayButton));
});
