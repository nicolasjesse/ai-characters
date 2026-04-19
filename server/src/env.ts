import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
// Repo root is two levels up from server/src/.
config({ path: join(here, "..", "..", ".env") });
