// Desenha o ícone do Piphin Finanças: icons/financas.png (256). Uso: npm run icon (usa o Electron do Piphin Hub).
const { app, BrowserWindow } = require("electron");
const fs = require("fs");
const path = require("path");

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL("about:blank");
  const b64 = await win.webContents.executeJavaScript(`(() => {
    const s = 256, c = document.createElement("canvas"); c.width = c.height = s;
    const g = c.getContext("2d");
    g.beginPath(); g.roundRect(8, 8, 240, 240, 56);
    const bg = g.createLinearGradient(0, 0, s, s); bg.addColorStop(0, "#33280a"); bg.addColorStop(1, "#0c0b08");
    g.fillStyle = bg; g.fill();
    g.lineWidth = 3; g.strokeStyle = "rgba(234,179,8,.6)"; g.stroke();
    const gold = g.createLinearGradient(50, 200, 200, 60); gold.addColorStop(0, "#a16207"); gold.addColorStop(.5, "#eab308"); gold.addColorStop(1, "#fde68a");
    // colunas de gráfico subindo
    g.save(); g.globalAlpha = .9;
    [[62, 70, "#0d9488"], [98, 104, "#0d9488"], [134, 82, "#e11d48"], [170, 132, "#0d9488"]].forEach(([x, h, col]) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, 206 - h, 26, h, 6); g.fill(); });
    g.restore();
    // moeda dourada na frente
    g.save(); g.shadowColor = "#eab308"; g.shadowBlur = 26; g.fillStyle = gold;
    g.beginPath(); g.arc(150, 104, 52, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = "rgba(120,80,0,.55)"; g.lineWidth = 4; g.beginPath(); g.arc(150, 104, 42, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#3b2a00"; g.font = "800 54px Segoe UI, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", 150, 107);
    return c.toDataURL("image/png").split(",")[1];
  })()`);
  fs.mkdirSync(path.join(__dirname, "..", "icons"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "icons", "financas.png"), Buffer.from(b64, "base64"));
  console.log("ícone: icons/financas.png");
  app.quit();
});
