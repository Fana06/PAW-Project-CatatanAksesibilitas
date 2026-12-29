const metricsService = require("../../../services/metricsService");

describe("Unit Test - metricsService", () => {
  beforeEach(() => {
    metricsService.resetMetrics();
  });

  it("menghitung persentil p50, p95, p99 dan rata-rata durasi request dengan akurat", () => {
    for (let ms = 1; ms <= 100; ms += 1) {
      metricsService.recordRequest({ statusCode: 200, durationMs: ms });
    }
    metricsService.recordRequest({ statusCode: 404, durationMs: 120 });
    metricsService.recordRequest({ statusCode: 500, durationMs: 250 });

    const snapshot = metricsService.getMetricsSnapshot();

    expect(snapshot.totalRequests).toBe(102);
    expect(snapshot.error5xx).toBe(1);
    expect(snapshot.statusCounts["2xx"]).toBe(100);
    expect(snapshot.statusCounts["4xx"]).toBe(1);
    expect(snapshot.statusCounts["5xx"]).toBe(1);
    expect(snapshot.latencyMs.min).toBe(1);
    expect(snapshot.latencyMs.max).toBe(250);
    expect(snapshot.latencyMs.p50).toBe(51);
    expect(snapshot.latencyMs.p95).toBe(97);
    expect(snapshot.latencyMs.p99).toBe(120);
    expect(snapshot.memoryUsage.rssMb).toBeGreaterThan(0);
  });

  it("mengembalikan nol secara aman saat belum ada sampel", () => {
    const snapshot = metricsService.getMetricsSnapshot();

    expect(snapshot.totalRequests).toBe(0);
    expect(snapshot.error5xx).toBe(0);
    expect(snapshot.latencyMs).toEqual({
      sampleCount: 0,
      min: 0,
      avg: 0,
      p50: 0,
      p95: 0,
      p99: 0,
      max: 0
    });
  });
});
