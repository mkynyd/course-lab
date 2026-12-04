import type { FileAttachment } from "./router";
import type { ReasoningEffortLevel } from "./model-catalog";
import type { ExecutionProfile } from "@/lib/models/router";

export interface LandingDraft {
  content: string;
  attachments: FileAttachment[];
  model: string;
  selectionMode: "auto" | "manual";
  executionProfile: ExecutionProfile;
  reasoningEffort: ReasoningEffortLevel;
}

const SESSION_KEY = "lumenlab:landing-chat-draft";
const MAX_AGE = 30 * 60 * 1000;
const STORE = "drafts";
type StoredDraft = LandingDraft & { expires: number };

function openDrafts(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("lumenlab-landing-chat", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Draft storage is busy"));
  });
}

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Draft transaction aborted"));
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function storeLandingDraft(draft: LandingDraft) {
  const previous = sessionStorage.getItem(SESSION_KEY);
  const id = crypto.randomUUID();
  const db = await openDrafts();
  try {
    const transaction = db.transaction(STORE, "readwrite");
    const done = complete(transaction);
    const store = transaction.objectStore(STORE);
    const expires = Date.now() + MAX_AGE;
    const cursor = store.openCursor();
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      if (item.key === previous || item.value.expires <= Date.now()) item.delete();
      item.continue();
    };
    store.put({
      ...draft,
      attachments: draft.attachments.map((attachment) => ({ ...attachment, previewUrl: undefined })),
      expires,
    } satisfies StoredDraft, id);
    await done;
    sessionStorage.setItem(SESSION_KEY, id);
  } finally {
    db.close();
  }
}

export async function loadLandingDraft() {
  const id = sessionStorage.getItem(SESSION_KEY);
  if (!id) return;
  const db = await openDrafts();
  try {
    const draft = await new Promise<StoredDraft | undefined>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!draft || draft.expires <= Date.now()) {
      await clearLandingDraft(id);
      return;
    }
    return { id, draft };
  } finally {
    db.close();
  }
}

export async function clearLandingDraft(id: string) {
  if (sessionStorage.getItem(SESSION_KEY) === id) sessionStorage.removeItem(SESSION_KEY);
  const db = await openDrafts();
  try {
    const transaction = db.transaction(STORE, "readwrite");
    const done = complete(transaction);
    transaction.objectStore(STORE).delete(id);
    await done;
  } finally {
    db.close();
  }
}
