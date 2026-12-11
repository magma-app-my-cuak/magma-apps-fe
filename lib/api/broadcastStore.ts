import { INITIAL_OPERATIONAL_BROADCAST_BATCHES } from "@/lib/data/operatorDataset";
import type { BroadcastBatchRecord, OperatorSession } from "@/types/cuak";

interface BroadcastStoreState {
  batches: BroadcastBatchRecord[];
  clientRequestIndex: Map<string, string>;
}

const globalForStore = globalThis as typeof globalThis & {
  __cuakBroadcastStore?: BroadcastStoreState;
};

function cloneBatch(batch: BroadcastBatchRecord): BroadcastBatchRecord {
  return {
    ...batch,
    summary: { ...batch.summary },
    recipients: batch.recipients.map((recipient) => ({ ...recipient })),
    allowedKabupatenIds: batch.allowedKabupatenIds
      ? [...batch.allowedKabupatenIds]
      : undefined,
  };
}

function createSeededState(): BroadcastStoreState {
  const seededBatches = INITIAL_OPERATIONAL_BROADCAST_BATCHES.map((batch) => ({
    ...cloneBatch(batch),
    allowedKabupatenIds: ["kab-lumajang", "kab-malang"],
    operatorId: "op-sim-lmj-01",
  }));

  return {
    batches: seededBatches,
    clientRequestIndex: new Map<string, string>(),
  };
}

function getStore(): BroadcastStoreState {
  if (!globalForStore.__cuakBroadcastStore) {
    globalForStore.__cuakBroadcastStore = createSeededState();
  }
  return globalForStore.__cuakBroadcastStore;
}

export function isBatchAccessible(
  batch: BroadcastBatchRecord,
  session: OperatorSession
): boolean {
  if (batch.operatorId && batch.operatorId === session.id) {
    return true;
  }
  const allowed = batch.allowedKabupatenIds ?? [];
  return allowed.some((kabId) => session.allowedKabupatenIds.includes(kabId));
}

export function listAccessibleBatches(
  session: OperatorSession
): BroadcastBatchRecord[] {
  return getStore()
    .batches.filter((batch) => isBatchAccessible(batch, session))
    .map(cloneBatch);
}

export function getBroadcastBatchById(
  batchId: string
): BroadcastBatchRecord | undefined {
  const found = getStore().batches.find((batch) => batch.id === batchId);
  return found ? cloneBatch(found) : undefined;
}

export function getBroadcastBatchByClientRequestId(
  clientRequestId: string
): BroadcastBatchRecord | undefined {
  const store = getStore();
  const batchId = store.clientRequestIndex.get(clientRequestId);
  if (!batchId) return undefined;
  return getBroadcastBatchById(batchId);
}

export function saveBroadcastBatch(
  batch: BroadcastBatchRecord,
  clientRequestId?: string
): BroadcastBatchRecord {
  const store = getStore();
  const cloned = cloneBatch(batch);
  store.batches = [
    cloned,
    ...store.batches.filter((item) => item.id !== cloned.id),
  ];
  if (clientRequestId) {
    store.clientRequestIndex.set(clientRequestId, cloned.id);
  }
  return cloneBatch(cloned);
}

export function updateBroadcastBatch(
  updated: BroadcastBatchRecord
): BroadcastBatchRecord {
  const store = getStore();
  const cloned = cloneBatch(updated);
  const exists = store.batches.some((item) => item.id === cloned.id);
  store.batches = exists
    ? store.batches.map((item) => (item.id === cloned.id ? cloned : item))
    : [cloned, ...store.batches];
  return cloneBatch(cloned);
}

export function resetBroadcastStoreForTest(): void {
  globalForStore.__cuakBroadcastStore = createSeededState();
}
