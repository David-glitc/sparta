import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { PATCH as patchCopyFollow } from "@/app/api/copy/[id]/route";
import { GET as getMarket } from "@/app/api/markets/[id]/route";
import { POST as postOrder } from "@/app/api/orders/route";
import { PATCH as patchPost, POST as postPost } from "@/app/api/posts/route";
import { POST as postProfile } from "@/app/api/profile/route";
import { POST as postTip } from "@/app/api/tips/route";

// Every request below must be refused before it reaches storage or the network, so both fail loudly.
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => {
    throw new Error("a rejected request must not reach D1");
  },
}));
vi.stubGlobal("fetch", () => Promise.reject(new Error("a rejected request must not call out")));

function request(method: string, path: string, body?: unknown, raw?: string) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

async function errorOf(res: Response): Promise<unknown> {
  const body: unknown = await res.json();
  return typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
}

describe("POST /api/orders", () => {
  it.each([
    ["an outcome other than yes or no", { marketId: "m1", outcome: "maybe", amountUsd: 5 }],
    ["a negative amount", { marketId: "m1", outcome: "yes", amountUsd: -5 }],
    ["an amount sent as a string", { marketId: "m1", outcome: "yes", amountUsd: "5" }],
    ["no market", { outcome: "yes", amountUsd: 5 }],
  ])("rejects an order with %s", async (_label, body) => {
    const res = await postOrder(request("POST", "/api/orders", body));
    expect(res.status).toBe(400);
  });

  it("rejects a body that isn't JSON", async () => {
    const res = await postOrder(request("POST", "/api/orders", undefined, "not json"));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/profile", () => {
  it("requires a handle", async () => {
    const res = await postProfile(request("POST", "/api/profile", { bio: "hi" }));
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("Handle is required");
  });

  it("rejects a handle that isn't a string", async () => {
    const res = await postProfile(request("POST", "/api/profile", { handle: { x: 1 } }));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/tips", () => {
  it("requires a recipient", async () => {
    const res = await postTip(request("POST", "/api/tips", { amount: 5 }));
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("Say who the tip is for.");
  });

  it("rejects an amount that isn't a positive number", async () => {
    for (const amount of ["lots", 0, -3]) {
      const res = await postTip(request("POST", "/api/tips", { toHandle: "someone", amount }));
      expect(res.status).toBe(400);
    }
  });
});

describe("/api/posts", () => {
  it("rejects a post whose body isn't a string", async () => {
    const res = await postPost(request("POST", "/api/posts", { body: ["x", "y"] }));
    expect(res.status).toBe(400);
  });

  it("rejects a reaction it doesn't know", async () => {
    const res = await patchPost(request("PATCH", "/api/posts", { postId: "p1", action: "explode" }));
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/copy/[id]", () => {
  it("answers 400, not 500, for a status other than active, paused or stopped", async () => {
    const res = await patchCopyFollow(request("PATCH", "/api/copy/f1", { followerHandle: "ana", status: "bogus" }), {
      params: Promise.resolve({ id: "f1" }),
    });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/markets/[id]", () => {
  it("rejects a range the CLOB doesn't offer", async () => {
    const res = await getMarket(request("GET", "/api/markets/pm-1?range=5y"), {
      params: Promise.resolve({ id: "pm-1" }),
    });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("range must be one of 1h, 6h, 1d, 1w, max.");
  });
});
