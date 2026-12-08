import { type Batch, type Db, stmt, write } from "@/server/db";
import { type OracleVerifier } from "../model";

export interface OracleDao {
  get(fixtureId: string): Promise<OracleVerifier | null>;
  upsert(v: OracleVerifier, tx?: Batch): Promise<void>;
}

interface OracleRow {
  fixture_id: string;
  official_source_name: string;
  official_source_url: string;
  chainlink_feed_id: string | null;
  dispute_window_secs: number;
  settlement_status: OracleVerifier["settlementStatus"];
  outcome: string | null;
  result_at: string | null;
  updated_at: string;
}

export function newOracleDao(db: Db): OracleDao {
  return {
    async get(fixtureId) {
      const rows = await db.all<OracleRow>(
        stmt(
          `SELECT fixture_id, official_source_name, official_source_url, chainlink_feed_id, dispute_window_secs,
             settlement_status, outcome, result_at, updated_at
           FROM oracle_verifiers WHERE fixture_id = ?`,
          fixtureId
        )
      );
      const r = rows.at(0);
      if (!r) return null;

      return {
        fixtureId: r.fixture_id,
        officialSourceName: r.official_source_name,
        officialSourceUrl: r.official_source_url,
        chainlinkFeedId: r.chainlink_feed_id,
        disputeWindowSecs: r.dispute_window_secs,
        settlementStatus: r.settlement_status,
        outcome: r.outcome,
        resultAt: r.result_at,
        updatedAt: r.updated_at,
      };
    },
    // Settled and void are terminal: a later provider correction must go through dispute, not overwrite.
    upsert(v, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO oracle_verifiers (fixture_id, official_source_name, official_source_url, chainlink_feed_id,
             dispute_window_secs, settlement_status, outcome, result_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(fixture_id) DO UPDATE SET
             settlement_status = excluded.settlement_status, outcome = excluded.outcome,
             result_at = COALESCE(oracle_verifiers.result_at, excluded.result_at), updated_at = excluded.updated_at
           WHERE oracle_verifiers.settlement_status NOT IN ('settled', 'void')
             AND (oracle_verifiers.settlement_status <> excluded.settlement_status
               OR oracle_verifiers.outcome IS NOT excluded.outcome)`,
          v.fixtureId,
          v.officialSourceName,
          v.officialSourceUrl,
          v.chainlinkFeedId,
          v.disputeWindowSecs,
          v.settlementStatus,
          v.outcome,
          v.resultAt,
          v.updatedAt
        ),
        tx
      );
    },
  };
}
