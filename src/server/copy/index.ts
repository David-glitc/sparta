import { getDb } from "@/server/db";
import { newFillsDao } from "./dao/fills";
import { newFollowsDao } from "./dao/follows";
import { newTraderOrdersDao } from "./dao/trader-orders";
import { ErrCopyUnavailable } from "./errors";
import { type CopyService, newCopyService } from "./service";

function newId(): string {
  return `cf_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
}

export function copyService(): CopyService {
  const db = getDb();
  if (!db) throw ErrCopyUnavailable;

  return newCopyService(
    { traderOrders: newTraderOrdersDao(db), follows: newFollowsDao(db), fills: newFillsDao(db) },
    newId,
    () => new Date()
  );
}
