const form = document.getElementById("login-form");
const errorBox = document.getElementById("login-error");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.hidden = true;
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;
  const response = await fetch("/home/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ username, password }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    errorBox.textContent = payload.error || "登录失败。";
    errorBox.hidden = false;
    return;
  }
  window.location.href = "/home/";
});
