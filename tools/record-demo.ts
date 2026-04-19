import { chromium } from "playwright";
import { mkdir, rename, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { spawn } from "node:child_process";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

const URL = "http://localhost:5173";
const OUT_DIR = join(process.cwd(), "docs-public");
const OUT_FILE = join(OUT_DIR, "demo.webm");
const GIF_FILE = join(OUT_DIR, "demo.gif");

// Trim this many seconds from the start — covers the blank pre-React /
// font-loading window that otherwise opens the GIF with a white flash.
const TRIM_START_SECONDS = 1.8;

// Width/height tuned for a 3:2 README embed that shows both the grid step
// and the streaming chat cleanly.
const WIDTH = 1280;
const HEIGHT = 720;

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    recordVideo: { dir: OUT_DIR, size: { width: WIDTH, height: HEIGHT } },
  });
  const page = await context.newPage();

  console.log(`→ navigating to ${URL}`);
  await page.goto(URL, { waitUntil: "networkidle" });

  // Wait for the grid to fully paint (Cinzel font loaded + portraits rendered)
  // before we move on, so the trim-start cut lands cleanly on the grid frame.
  await page.getByRole("button", { name: "Speak with Socrates" }).waitFor();
  await page.waitForTimeout(1500);

  console.log("→ clicking Socrates");
  await page.getByRole("button", { name: "Speak with Socrates" }).click();

  // Wait for chat to be ready.
  const input = page.getByRole("textbox");
  await input.waitFor({ state: "visible" });
  await page.waitForTimeout(600);

  const prompt = "What is the measure of a life well lived?";
  console.log(`→ sending: ${prompt}`);
  await input.fill(prompt);
  await input.press("Enter");

  // Wait for the streamed reply to finish.
  // The cursor ▍ is present only while streaming; it disappears on `done`.
  await page.waitForSelector(".cursor", { state: "attached", timeout: 5000 });
  await page.waitForSelector(".cursor", { state: "detached", timeout: 30000 });

  // Let the final frame breathe.
  await page.waitForTimeout(1500);

  console.log("→ closing context to finalize video");
  await context.close();
  await browser.close();

  // Playwright names the video <random>.webm — find it and rename.
  const files = await readdir(OUT_DIR);
  const webm = files.find((f) => f.endsWith(".webm") && !f.endsWith("demo.webm"));
  if (!webm) throw new Error("Playwright did not produce a .webm file");
  await rm(OUT_FILE, { force: true });
  await rename(join(OUT_DIR, webm), OUT_FILE);
  console.log(`✓ wrote ${OUT_FILE}`);

  console.log(`→ converting to GIF (trim ${TRIM_START_SECONDS}s from start)`);
  await runFfmpeg([
    "-y",
    "-ss",
    String(TRIM_START_SECONDS),
    "-i",
    OUT_FILE,
    "-vf",
    "fps=14,scale=960:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5",
    GIF_FILE,
  ]);
  console.log(`✓ wrote ${GIF_FILE}`);
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegInstaller.path, args, { stdio: "ignore" });
    proc.on("error", reject);
    proc.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`)),
    );
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
