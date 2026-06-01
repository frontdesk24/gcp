import { createApp } from "./app";
import { createInMemoryRepositories } from "./repositories/in-memory";

const PORT = Number(process.env.PORT) || 3000;

const repos = createInMemoryRepositories();
const app = createApp({ repos });

app.listen(PORT, () => {
  console.log(`Cockpit Service listening on http://localhost:${PORT}`);
});
