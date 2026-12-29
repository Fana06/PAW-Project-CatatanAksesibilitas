const request = require("supertest");
const app = require("../../app");
const { sequelize } = require("../../models");
const metricsService = require("../../services/metricsService");

describe("Integration Test - Performance Monitoring & Health Endpoints", () => {
  beforeEach(() => {
    metricsService.resetMetrics();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /health mengembalikan status ok dan header X-Request-Id unik", async () => {
    const res = await request(app).get("/health").expect(200);

    expect(res.headers["x-request-id"]).toMatch(/^req-[a-f0-9]{12}$/);
    expect(res.body).toMatchObject({
      status: "ok",
      requestId: res.headers["x-request-id"],
      uptimeSeconds: expect.any(Number),
      timestamp: expect.any(String)
    });
  });

  it("meneruskan header X-Request-Id dari klien jika formatnya valid", async () => {
    const res = await request(app)
      .get("/health")
      .set("X-Request-Id", "e2e-trace-12345")
      .expect(200);

    expect(res.headers["x-request-id"]).toBe("e2e-trace-12345");
    expect(res.body.requestId).toBe("e2e-trace-12345");
  });

  it("GET /ready mengembalikan 200 saat PostgreSQL siap dan 503 saat DB gagal", async () => {
    vi.spyOn(sequelize, "authenticate").mockResolvedValueOnce(undefined);
    const okRes = await request(app).get("/ready").expect(200);
    expect(okRes.body).toMatchObject({
      status: "ready",
      database: "connected"
    });

    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(sequelize, "authenticate").mockRejectedValueOnce(new Error("DB down"));
    const failRes = await request(app).get("/ready").expect(503);
    expect(failRes.body).toMatchObject({
      status: "not_ready",
      database: "disconnected"
    });
  });

  it("GET /api/metrics mencatat total request, status HTTP, persentil p50/p95/p99, dan memori", async () => {
    await request(app).get("/health").expect(200);
    await request(app).get("/api/endpoint-tidak-ada").expect(404);

    const metricsRes = await request(app).get("/api/metrics").expect(200);

    expect(metricsRes.body).toMatchObject({
      sukses: true,
      totalRequests: 2,
      error5xx: 0,
      statusCounts: {
        "2xx": 1,
        "4xx": 1,
        "5xx": 0
      },
      latencyMs: {
        sampleCount: 2,
        p50: expect.any(Number),
        p95: expect.any(Number),
        p99: expect.any(Number)
      },
      memoryUsage: {
        rssMb: expect.any(Number),
        heapUsedMb: expect.any(Number)
      }
    });
  });
});
