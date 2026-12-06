// Barrel router tipis hasil penguraian monolit (WP-5, D174-G).
// Dulu berkas ini 24.305 baris: seluruh helper/view-model kini hidup di
// server/src/lib/ (27 berkas, masing-masing < 600 baris) dan seluruh
// action terdaftar di server/src/domains/ per domain. Berkas ini hanya
// merakit Actions dari domain-domain itu dan meneruskan ekspor lib agar
// impor lama (termasuk `import type { Actions }` dari klien) tetap jalan.
import type { ActionsModule } from "@hatch/space-sdk";
import { dashboardActions } from "./domains/dashboard";
import { syncGateActions } from "./domains/syncGate";
import { diagnosticsActions } from "./domains/diagnostics";
import { chatActions } from "./domains/chat";
import { chatDirectActions } from "./domains/chatDirect";
import { loggerAndJournalActions } from "./domains/loggerAndJournal";
import { settingsAndHealthActions } from "./domains/settingsAndHealth";
import { experimentsN1Actions } from "./domains/experimentsN1";

export * from "./lib/index";

export const Actions = {
  ...dashboardActions,
  ...syncGateActions,
  ...diagnosticsActions,
  ...chatActions,
  ...chatDirectActions,
  ...loggerAndJournalActions,
  ...settingsAndHealthActions,
  ...experimentsN1Actions,
} satisfies ActionsModule;
