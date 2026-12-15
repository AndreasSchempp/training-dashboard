// Kleiner statischer Server für die Tests. ES-Module laden nicht über file://.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const WURZEL = path.join(__dirname, "..");
const TYPEN = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
};

// Startet den Server auf einem freien Port und liefert { url, schliessen }.
function starteServer() {
  const server = http.createServer((anfrage, antwort) => {
    const pfad = path.normalize(decodeURIComponent(new URL(anfrage.url, "http://x").pathname));
    const datei = path.join(WURZEL, pfad === path.sep ? "index.html" : pfad);
    if (
      !datei.startsWith(WURZEL + path.sep) ||
      !fs.existsSync(datei) ||
      fs.statSync(datei).isDirectory()
    ) {
      antwort.writeHead(404).end();
      return;
    }
    antwort.writeHead(200, {
      "Content-Type": TYPEN[path.extname(datei)] || "application/octet-stream",
    });
    fs.createReadStream(datei).pipe(antwort);
  });
  return new Promise((fertig) =>
    server.listen(0, "127.0.0.1", () =>
      fertig({
        url: `http://127.0.0.1:${server.address().port}/index.html`,
        schliessen: () => new Promise((z) => server.close(z)),
      }),
    ),
  );
}

module.exports = { starteServer };
