/* VMTM desktop shell: one window that loads the built React app. */
const { app, BrowserWindow, ipcMain, shell, Menu } = require("electron");
const fs = require("fs");
const path = require("path");

const CONFIG = () => path.join(app.getPath("userData"), "config.json");

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG(), "utf8")); } catch { return {}; }
}

function writeConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG()), { recursive: true });
  fs.writeFileSync(CONFIG(), JSON.stringify(cfg, null, 2));
}

ipcMain.on("vmtm:get-server", (e) => { e.returnValue = readConfig().server || ""; });
ipcMain.on("vmtm:set-server", (e, url) => {
  writeConfig({ ...readConfig(), server: String(url || "") });
  e.returnValue = true;
});
ipcMain.on("vmtm:version", (e) => { e.returnValue = app.getVersion(); });

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: "#F7F6F3",
    title: "VMTM — Virtual Material Testing Machine",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  Menu.setApplicationMenu(null);
  win.once("ready-to-show", () => { win.maximize(); win.show(); });
  // Links to other sites open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("file://")) e.preventDefault();
  });
  if (process.env.VMTM_DEV_URL) win.loadURL(process.env.VMTM_DEV_URL);
  else win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
