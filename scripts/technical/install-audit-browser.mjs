import { mkdir, writeFile } from "node:fs/promises";
import {
  Browser,
  detectBrowserPlatform,
  install,
  resolveBuildId,
} from "@puppeteer/browsers";

const platform = detectBrowserPlatform();
if (!platform) throw new Error("Unsupported audit-browser platform.");

const cacheDir = "/opt/audit-browsers";
const buildId = await resolveBuildId(Browser.CHROME, platform, "stable");

const chrome = await install({
  browser: Browser.CHROME,
  buildId,
  platform,
  cacheDir,
});
const driver = await install({
  browser: Browser.CHROMEDRIVER,
  buildId,
  platform,
  cacheDir,
});

await mkdir(cacheDir, { recursive: true });
await writeFile(cacheDir + "/paths.json", JSON.stringify({
  buildId,
  chrome: chrome.executablePath,
  driver: driver.executablePath,
}, null, 2));
console.log("Installed matching Chrome and ChromeDriver:", buildId);
