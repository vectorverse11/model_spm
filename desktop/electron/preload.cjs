const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vmtm", {
  getServer: () => ipcRenderer.sendSync("vmtm:get-server"),
  setServer: (url) => ipcRenderer.sendSync("vmtm:set-server", url),
  version: () => ipcRenderer.sendSync("vmtm:version"),
});
