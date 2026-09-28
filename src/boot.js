import "./style.css";
const status = document.getElementById("load-status");
const timer = setTimeout(() => {
  if (document.documentElement.dataset.ready !== "true") {
    status.textContent =
      "Taking longer than expected. Try the lightweight mode below.";
    document.getElementById("retry-load").hidden = false;
  }
}, 12000);
window.addEventListener("ff-ready", () => clearTimeout(timer), { once: true });
import("./main.js").catch(() => {
  clearTimeout(timer);
  status.textContent =
    "The game could not download or start. Check your connection, then retry.";
  document.getElementById("retry-load").hidden = false;
  document.getElementById("begin").textContent = "Unable to start";
});

window.addEventListener("ff-failed", () => clearTimeout(timer), { once: true });
