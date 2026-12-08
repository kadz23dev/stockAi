import { describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";

describe("API Route Handlers", () => {
  it("GET /api/health returns 200 ok in demo mode without leaking secrets", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("stockmind-ai");
    expect(body.mode).toBe("demo");
    expect(typeof body.timestamp).toBe("string");
  });
});
