const { spawn } = require("node:child_process");

function escapeForPowerShell(value) {
  return String(value).replace(/'/g, "''");
}

function injectText(text) {
  return new Promise((resolve, reject) => {
    const safeText = escapeForPowerShell(text);
    const script = [
      "Add-Type -AssemblyName System.Windows.Forms",
      `$text = '${safeText}'`,
      "[System.Windows.Forms.Clipboard]::SetText($text)",
      "Start-Sleep -Milliseconds 120",
      "[System.Windows.Forms.SendKeys]::SendWait('^v')"
    ].join("; ");

    const child = spawn("powershell.exe", ["-NoProfile", "-STA", "-Command", script], {
      windowsHide: true
    });

    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(stderr || "Windows paste injection failed."));
    });
  });
}

module.exports = {
  injectText
};
