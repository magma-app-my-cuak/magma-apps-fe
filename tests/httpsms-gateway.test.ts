import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  handleGetBroadcast,
  handleGetBroadcastStatus,
  handlePostBroadcast,
  handlePostBroadcastResend,
} from "@/lib/api/broadcastRouteHandlers";
import { resetBroadcastStoreForTest } from "@/lib/api/broadcastStore";
import {
  ALLOWLISTED_SMOKE_TEST_NUMBER,
  assertLiveRecipientAllowed,
  createHttpSmsClient,
  fetchHttpSmsMessageStatus,
  HttpSmsGuardError,
  mapHttpSmsStatus,
  sendHttpSmsMessage,
  SMOKE_TEST_EXACT_MESSAGE,
  type HttpSmsHttpClient,
} from "@/lib/api/external/httpsms";
import { OPERATOR_PROFILES } from "@/lib/data/simulationDataset";
import type { BroadcastBatchRecord } from "@/types/cuak";

beforeEach(() => resetBroadcastStoreForTest());

function buildReq(path: string, method: "GET" | "POST", body?: unknown): Request {
  return new Request(`http://localhost:3000${path}`, {
    method,
    headers: {
      Host: "localhost:3000",
      ...(method === "POST" ? { Origin: "http://localhost:3000", "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("httpSMS Gateway Client & Broadcast Route Handlers", () => {
  it("assertLiveRecipientAllowed permits only allowlisted number and blocks mock/general numbers before HTTP calls", async () => {
    assert.doesNotThrow(() => assertLiveRecipientAllowed(ALLOWLISTED_SMOKE_TEST_NUMBER));

    let postCalls = 0;
    const mockClient: HttpSmsHttpClient = {
      post: async () => {
        postCalls += 1;
        return { data: {} } as never;
      },
      get: async () => ({ data: {} } as never),
    };

    for (const blocked of ["+62 813-****-0102", "+6281234567890", ""]) {
      assert.throws(() => assertLiveRecipientAllowed(blocked), (e: unknown) => e instanceof HttpSmsGuardError && e.status === 403);
      await assert.rejects(
        () => sendHttpSmsMessage({ to: blocked, content: SMOKE_TEST_EXACT_MESSAGE, requestId: "req-blocked", client: mockClient, senderNumber: "+628111111111" }),
        (e: unknown) => e instanceof HttpSmsGuardError
      );
    }
    assert.equal(postCalls, 0);
  });

  it("createHttpSmsClient sets x-api-key, sendHttpSmsMessage posts payload, and fetchHttpSmsMessageStatus handles direct & fallback GET", async () => {
    const axiosClient = createHttpSmsClient("mock-httpsms-key") as unknown as {
      defaults: { baseURL?: string; headers?: Record<string, unknown> };
    };
    assert.equal(axiosClient.defaults.baseURL, "https://api.httpsms.com");
    assert.equal(axiosClient.defaults.headers?.["x-api-key"], "mock-httpsms-key");

    const calls: Array<{ method: string; url: string; data?: unknown; config?: unknown }> = [];
    const client: HttpSmsHttpClient = {
      post: async (url, data, config) => {
        calls.push({ method: "POST", url, data, config });
        return { data: { status: "success", data: { id: "msg-live-001", request_id: "req-001", status: "pending" } } } as never;
      },
      get: async (url, config) => {
        calls.push({ method: "GET", url, config });
        if (url === "/v1/messages/msg-live-001") {
          return { data: { status: "success", data: { id: "msg-live-001", request_id: "req-001", status: "delivered", delivered_at: "2026-12-11T08:30:00Z" } } } as never;
        }
        if (url === "/v1/messages/msg-missing") {
          const notFound = Object.assign(new Error("Not found"), { isAxiosError: true, response: { status: 404 } });
          throw notFound;
        }
        return { data: { status: "success", data: [{ id: "msg-fallback-002", request_id: "req-fallback-002", status: "sent", sent_at: "2026-12-11T08:31:00Z" }] } } as never;
      },
    };

    const sendRes = await sendHttpSmsMessage({
      to: ALLOWLISTED_SMOKE_TEST_NUMBER,
      content: SMOKE_TEST_EXACT_MESSAGE,
      requestId: "req-001",
      client,
      senderNumber: "+628111111111",
    });
    assert.equal(sendRes.gatewayMessageId, "msg-live-001");
    assert.equal(sendRes.state, "accepted");
    assert.deepEqual(calls[0], {
      method: "POST",
      url: "/v1/messages/send",
      data: { from: "+628111111111", to: ALLOWLISTED_SMOKE_TEST_NUMBER, content: SMOKE_TEST_EXACT_MESSAGE, request_id: "req-001" },
      config: undefined,
    });

    const direct = await fetchHttpSmsMessageStatus({ gatewayMessageId: "msg-live-001", requestId: "req-001", to: ALLOWLISTED_SMOKE_TEST_NUMBER, client, senderNumber: "+628111111111" });
    assert.equal(direct.state, "delivered");
    assert.equal(calls[1].url, "/v1/messages/msg-live-001");

    const fallback = await fetchHttpSmsMessageStatus({ gatewayMessageId: "msg-missing", requestId: "req-fallback-002", to: ALLOWLISTED_SMOKE_TEST_NUMBER, client, senderNumber: "+628111111111" });
    assert.equal(fallback.state, "sent");
    assert.equal(calls[3].url, "/v1/messages");
    assert.deepEqual(calls[3].config, { params: { owner: "+628111111111", contact: ALLOWLISTED_SMOKE_TEST_NUMBER, limit: 20 } });
  });

  it("mapHttpSmsStatus maps accepted, sent, delivered, failed, and unknown without equating accepted/sent with delivered", () => {
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "pending" }), "accepted");
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "queued" }), "accepted");
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "success" }, "success"), "accepted");
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "sent", sent_at: "2026-12-11T08:00:00Z" }), "sent");
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "delivered", delivered_at: "2026-12-11T08:01:00Z" }), "delivered");
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "failed", failed_at: "2026-12-11T08:02:00Z" }), "failed");
    assert.equal(mapHttpSmsStatus({ id: "m1", status: "expired", expired_at: "2026-12-11T08:02:00Z" }), "failed");
    assert.equal(mapHttpSmsStatus(null), "unknown");
    assert.equal(mapHttpSmsStatus({ status: "mystery" }), "unknown");
  });

  it("simulation broadcast deduplicates phones, enforces AI draft confirmation, scopes recipients, and never calls httpSMS", async () => {
    let postCalls = 0;
    const mockClient: HttpSmsHttpClient = {
      post: async () => {
        postCalls += 1;
        return { data: {} } as never;
      },
      get: async () => ({ data: {} } as never),
    };

    const unconfirmedAi = await handlePostBroadcast(
      buildReq("/api/broadcast", "POST", {
        internalTitle: "Draft AI Belum Dikonfirmasi",
        category: "hazard_info",
        messageBody: "[SIMULASI CUAK] Informasi bahaya wilayah Pronojiwo.",
        regionLabel: "Kab. Lumajang",
        recipientIds: ["usr-02"],
        includeStaleGps: false,
        isAiDraft: true,
        aiDraftConfirmed: false,
      }),
      { getSession: async () => OPERATOR_PROFILES.operator_lumajang, httpSmsClient: mockClient }
    );
    assert.equal(unconfirmedAi.status, 400);

    const simRes = await handlePostBroadcast(
      buildReq("/api/broadcast", "POST", {
        internalTitle: "Uji Deduplikasi & Scope",
        category: "checkin_request",
        messageBody: "Mohon konfirmasi keselamatan keluarga di Pronojiwo.",
        regionLabel: "Kab. Lumajang",
        recipientIds: ["usr-02", "usr-02", "usr-03", "usr-04", "usr-10"],
        includeStaleGps: false,
        isAiDraft: true,
        aiDraftConfirmed: true,
      }),
      { getSession: async () => OPERATOR_PROFILES.operator_lumajang, httpSmsClient: mockClient }
    );
    assert.equal(simRes.status, 201);
    assert.equal(postCalls, 0);
    const { batch } = (await simRes.json()) as { batch: BroadcastBatchRecord };
    assert.equal(batch.gatewayMode, "simulation");
    assert.equal(batch.isSimulated, true);
    assert.equal(batch.targetCount, 2);
    assert.deepEqual(batch.recipients.map((r) => r.recipientId), ["usr-02", "usr-03"]);
  });

  it("smoke test broadcast enforces allowlist, exact message, clientRequestId idempotency, status polling, and failed-only resend", async () => {
    let sendCalls = 0;
    let shouldFailPoll = false;
    const mockClient: HttpSmsHttpClient = {
      post: async (_url, data) => {
        sendCalls += 1;
        const payload = data as { request_id: string };
        return { data: { status: "success", data: { id: `msg-smoke-${sendCalls}`, request_id: payload.request_id, status: "pending" } } } as never;
      },
      get: async () => {
        if (shouldFailPoll) throw new Error("Transient gateway timeout");
        return { data: { status: "success", data: { id: "msg-smoke-1", request_id: "smoke-idemp-001", status: "delivered", delivered_at: "2026-12-11T08:45:00Z" } } } as never;
      },
    };
    const deps = { getSession: async () => OPERATOR_PROFILES.operator_lumajang, httpSmsClient: mockClient, senderNumber: "+628111111111" };

    const badPhone = await handlePostBroadcast(
      buildReq("/api/broadcast", "POST", {
        internalTitle: "Smoke Test Ditolak",
        category: "hazard_info",
        messageBody: SMOKE_TEST_EXACT_MESSAGE,
        regionLabel: "Allowlist",
        recipientIds: [],
        includeStaleGps: false,
        smokeTest: true,
        smokeTestPhone: "+6281234567890",
        clientRequestId: "smoke-bad-phone",
      }),
      deps
    );
    assert.equal(badPhone.status, 403);
    assert.equal(sendCalls, 0);

    const badMsg = await handlePostBroadcast(
      buildReq("/api/broadcast", "POST", {
        internalTitle: "Smoke Test Pesan Salah",
        category: "hazard_info",
        messageBody: "Pesan tidak sesuai ketentuan smoke test resmi.",
        regionLabel: "Allowlist",
        recipientIds: [],
        includeStaleGps: false,
        smokeTest: true,
        smokeTestPhone: ALLOWLISTED_SMOKE_TEST_NUMBER,
        clientRequestId: "smoke-bad-msg",
      }),
      deps
    );
    assert.equal(badMsg.status, 400);
    assert.equal(sendCalls, 0);

    const smokePayload = {
      internalTitle: "Uji Terbatas httpSMS",
      category: "hazard_info",
      messageBody: SMOKE_TEST_EXACT_MESSAGE,
      regionLabel: "Allowlist Uji Terbatas",
      recipientIds: [],
      includeStaleGps: false,
      smokeTest: true,
      smokeTestPhone: ALLOWLISTED_SMOKE_TEST_NUMBER,
      clientRequestId: "smoke-idemp-001",
    };

    const firstRes = await handlePostBroadcast(buildReq("/api/broadcast", "POST", smokePayload), deps);
    assert.equal(firstRes.status, 201);
    const { batch: created } = (await firstRes.json()) as { batch: BroadcastBatchRecord };
    assert.equal(created.gatewayMode, "httpsms_live");
    assert.equal(created.isSimulated, false);
    assert.equal(created.recipients[0].gatewayMessageId, "msg-smoke-1");
    assert.equal(created.recipients[0].requestId, "smoke-idemp-001");
    assert.equal(created.recipients[0].state, "accepted");

    const dupRes = await handlePostBroadcast(buildReq("/api/broadcast", "POST", smokePayload), deps);
    assert.equal(dupRes.status, 200);
    assert.equal(sendCalls, 1);
    assert.equal(((await dupRes.json()) as { batch: BroadcastBatchRecord }).batch.id, created.id);

    const listRes = await handleGetBroadcast({ getSession: deps.getSession });
    assert.equal(listRes.status, 200);
    assert.equal(((await listRes.json()) as { batches: BroadcastBatchRecord[] }).batches.some((b) => b.id === created.id), true);

    const pollOk = await handleGetBroadcastStatus(buildReq(`/api/broadcast/status?batchId=${encodeURIComponent(created.id)}`, "GET"), deps);
    assert.equal(pollOk.status, 200);
    assert.equal(((await pollOk.json()) as { batch: BroadcastBatchRecord }).batch.recipients[0].state, "delivered");

    shouldFailPoll = true;
    const pollFail = await handleGetBroadcastStatus(buildReq(`/api/broadcast/status?batchId=${encodeURIComponent(created.id)}`, "GET"), deps);
    assert.equal(pollFail.status, 200);
    const pollFailJson = (await pollFail.json()) as { batch: BroadcastBatchRecord; pollError?: string };
    assert.equal(pollFailJson.batch.recipients[0].state, "delivered");
    assert.equal(typeof pollFailJson.pollError, "string");

    const outScopeResend = await handlePostBroadcastResend(
      buildReq("/api/broadcast/resend", "POST", { batchId: "BATCH-SIM-002", recipientIds: ["usr-07"] }),
      { getSession: async () => OPERATOR_PROFILES.operator_sleman }
    );
    assert.equal(outScopeResend.status, 403);

    const nonFailedResend = await handlePostBroadcastResend(
      buildReq("/api/broadcast/resend", "POST", { batchId: "BATCH-SIM-002", recipientIds: ["usr-02", "usr-03"] }),
      { getSession: deps.getSession }
    );
    assert.equal(nonFailedResend.status, 400);

    const validResend = await handlePostBroadcastResend(
      buildReq("/api/broadcast/resend", "POST", { batchId: "BATCH-SIM-002", recipientIds: ["usr-03", "usr-07"] }),
      { getSession: deps.getSession }
    );
    assert.equal(validResend.status, 200);
    const { batch: resentBatch } = (await validResend.json()) as { batch: BroadcastBatchRecord };
    assert.equal(resentBatch.recipients.find((r) => r.recipientId === "usr-07")?.state, "sent");
    assert.equal(resentBatch.recipients.find((r) => r.recipientId === "usr-03")?.state, "sent");
    assert.equal(resentBatch.summary.failed, 0);
  });
});
