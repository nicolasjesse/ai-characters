import "../server/src/env.js";
import Replicate from "replicate";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const OUT_DIR = join(process.cwd(), "web", "public", "portraits");

// Shared style anchor — the single paragraph every prompt appends.
// Target: Thronebreaker / Gwent merchant card art — semi-realistic oil portraits
// with chiaroscuro lighting and visible painterly brushwork.
const STYLE = [
  "Render as a highly detailed semi-realistic oil-painted character portrait,",
  "in the style of a Thronebreaker / Gwent / The Witcher trading-card illustration.",
  "Dramatic chiaroscuro lighting with a single warm key light from one side and",
  "deep umber shadows falling across the opposite half of the face. Thick visible",
  "brushstrokes, canvas texture, painterly edges — not airbrushed, not CGI, not",
  "anime, not cartoon, not cel-shaded, not pixel art. Weathered physical realism:",
  "individual strands of hair and beard, pores and fine wrinkles, realistic eye",
  "moisture, skin tonal variation. Warm muted earth-tone palette — umber, ochre,",
  "oxblood, deep olive, smoked charcoal — with a single saturated accent color.",
  "Composition: chest-up bust, three-quarter turn toward the viewer, eyes engaging",
  "the viewer directly, dignified merchant-portrait pose. Background is a deep",
  "dark atmospheric setting with heavy vignette — the figure emerges from shadow.",
  "Aspect close to 4:5 vertical. No text, no watermarks, no frames, no borders.",
].join(" ");

type Portrait = {
  id: string;
  seed: number;
  subject: string;
};

// Per-character subject prompts. Each describes the person and immediate
// setting — STYLE is appended at send time.
const portraits: Portrait[] = [
  {
    id: "socrates",
    seed: 1101,
    subject: [
      "An elderly Greek philosopher from 5th century Athens, roughly seventy years old.",
      "Bald weathered head, broad snub nose, thick unkempt gray beard, deep crow's-feet",
      "around amused knowing eyes, a slight crooked smile as if about to ask a difficult",
      "question. Wears a coarse cream wool himation draped loosely over one shoulder,",
      "bare chest showing age and sinew. Background: weathered ochre stone columns of",
      "an Athenian agora at dusk, warm torchlight from the left.",
    ].join(" "),
  },
  {
    id: "marcus-aurelius",
    seed: 1404,
    subject: [
      "Marcus Aurelius, Roman emperor-philosopher in his early fifties. Cropped graying",
      "hair, a short close-trimmed philosopher's beard with gentle curls, a stern weathered",
      "face with deep thought-lines between the brows, calm piercing gray eyes, the bearing",
      "of a man who has ruled an empire and suffered in equal measure. Wears a simple",
      "senatorial toga of undyed cream wool with a narrow deep-purple stripe at the edge,",
      "a plain gold fibula at the shoulder. Background: the dim interior of a colonnaded",
      "Roman courtyard at night, a single distant oil lamp glowing off to one side, cold stone.",
    ].join(" "),
  },
  {
    id: "nietzsche",
    seed: 1707,
    subject: [
      "Friedrich Nietzsche in his forties: a gaunt intense German philosopher with a vast",
      "walrus moustache overhanging his mouth, piercing melancholy dark eyes, deep-set and",
      "burning, a heavy brow furrowed in thought, hair swept back from a high pale forehead,",
      "pallid complexion, an expression of exultant prophetic intensity. Wears a dark formal",
      "frock coat over a stiff white collar with a dark cravat, 19th-century bourgeois dress.",
      "Background: a mountain study at twilight, suggestion of alpine peaks through a window,",
      "a single candle, deep blues and slate tones with a cold silver rim light.",
    ].join(" "),
  },
  {
    id: "lula",
    seed: 1808,
    subject: [
      "Luiz Inácio Lula da Silva in his late seventies — a warm, charismatic Brazilian",
      "former-metalworker and president. Full head of silvery-white hair, thick neatly-trimmed",
      "grey beard, deep laugh-lines around warm expressive dark eyes, a broad genuine smile",
      "of a man who has spoken to crowds all his life, the left hand missing its little finger",
      "(an old lathe accident — keep the hand out of frame or subtly obscured). Wears a plain",
      "dark suit jacket over an open-collar white shirt, a small red enamel star pin on the",
      "lapel. Background: a warm-lit rally scene in soft focus behind him — suggestion of",
      "Brazilian flags and a crowd out of focus, warm reds and ochres, golden-hour light.",
    ].join(" "),
  },
  {
    id: "bolsonaro",
    seed: 1909,
    subject: [
      "Jair Bolsonaro in his late sixties — a wiry, weathered Brazilian ex-army-captain",
      "former-president. Tall receding grey hair combed back severely, lean angular face",
      "with deep vertical furrows, stern unsmiling mouth, sharp hooded dark eyes with a",
      "combative stare directed at the viewer, a military bearing — shoulders square,",
      "chin raised. Wears a dark formal suit over a crisp white shirt with a Brazilian",
      "flag lapel pin in green and yellow. Background: a dim flag-draped interior —",
      "suggestion of green and yellow banners out of focus behind him, cold hard side-light,",
      "deep olive greens and charcoal shadows with one warm accent on the cheek.",
    ].join(" "),
  },
  {
    id: "wilde",
    seed: 2010,
    subject: [
      "Oscar Wilde in his mid-thirties at the height of his London fame. Tall heavy-set",
      "man with a soft pale face, long chestnut-brown hair center-parted and falling to his",
      "collar in casual waves, a smooth clean-shaven jaw with a hint of jowl, sensual full",
      "lips curved in an amused knowing half-smile, pale blue-grey eyes with a bored",
      "theatrical gleam. Wears a velvet peacock-green frock coat with a wide silk lapel, a",
      "lavish silk cravat loosely tied, a large green carnation in the buttonhole, a lily",
      "held languidly in one hand. Background: a dim aesthetic-movement drawing-room —",
      "peacock-feather wallpaper in muted teal and gold suggested in soft focus, one warm",
      "gas-lamp glow from the side.",
    ].join(" "),
  },
];

async function saveToDisk(item: unknown, path: string): Promise<void> {
  // Modern replicate SDK returns FileOutput objects with .url() — but also
  // handle string URLs (older SDK) and raw ReadableStream (defensive).
  if (typeof item === "string") {
    const res = await fetch(item);
    await writeFile(path, Buffer.from(await res.arrayBuffer()));
    return;
  }
  if (item && typeof (item as { url?: unknown }).url === "function") {
    const urlOrURL = await (item as { url: () => Promise<URL | string> | URL | string }).url();
    const urlStr = urlOrURL instanceof URL ? urlOrURL.toString() : String(urlOrURL);
    const res = await fetch(urlStr);
    await writeFile(path, Buffer.from(await res.arrayBuffer()));
    return;
  }
  if (item instanceof ReadableStream) {
    const reader = item.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
    await writeFile(path, Buffer.concat(chunks));
    return;
  }
  throw new Error(`Unexpected Replicate output shape: ${typeof item}`);
}

async function main() {
  if (!process.env.REPLICATE_API_TOKEN) {
    throw new Error("REPLICATE_API_TOKEN not set in .env");
  }

  await mkdir(OUT_DIR, { recursive: true });

  const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

  const only = process.argv[2]; // optional: regenerate a single character
  const queue = only ? portraits.filter((p) => p.id === only) : portraits;
  if (only && queue.length === 0) {
    throw new Error(`No character with id "${only}"`);
  }

  console.log(`Generating ${queue.length} portrait(s) → ${OUT_DIR}`);
  console.log(`Style anchor: Thronebreaker / Gwent oil-painted realism (nano-banana)\n`);

  for (const p of queue) {
    const prompt = `${p.subject} ${STYLE}`;
    console.log(`→ ${p.id}`);

    const output = await replicate.run("google/nano-banana", {
      input: {
        prompt,
        output_format: "png",
        aspect_ratio: "4:5",
      },
    });

    const items = Array.isArray(output) ? output : [output];
    const first = items[0];
    if (!first) throw new Error(`No output for ${p.id}`);

    const outPath = join(OUT_DIR, `${p.id}.png`);
    await saveToDisk(first, outPath);
    console.log(`  ✓ ${outPath}`);
  }

  console.log(`\nDone. ${queue.length} portrait(s) written.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
