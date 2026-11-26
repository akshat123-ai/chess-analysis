import { monitorEventLoopDelay } from 'perf_hooks';
import type { EnginePool } from '@chess/engine';
import type { AnalysisCache } from '@chess/core';

export interface JobMetricsSource {
  readonly activeJobCount: number;
}

interface HistogramData {
  count: number;
  sum: number;
  buckets: Map<number, number>; // bucket threshold -> cumulative count
}

const HISTOGRAM_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

// EventLoopDelayMonitor type (Node 18+ API) - has mean, percentile, etc. directly
interface EventLoopDelayMonitor {
  enable(): void;
  disable(): void;
  reset(): void;
  mean: number;
  percentile(p: number): number;
  min: number;
  max: number;
  stddev: number;
  count: number;
}

export class MetricsRegistry {
  private jobStore: JobMetricsSource | null = null;
  private enginePool: EnginePool | null = null;
  private cache: AnalysisCache | null = null;

  private jobsTotal = {
    completed: 0,
    failed: 0,
    cancelled: 0,
  };

  private positionsAnalyzedTotal = 0;
  private sseConnectionsActive = 0;
  private importUpstreamCounts = new Map<string, number>(); // key: upstream:status
  private httpHistograms = new Map<string, HistogramData>(); // key: route:status_class

  private eventLoopMonitor: EventLoopDelayMonitor | null = null;
  private startTime = Date.now();
  private lastPositionCheckTime = Date.now();
  private lastPositionCheckCount = 0;
  private positionsPerSecondGauge = 0;

  constructor() {
    try {
      this.eventLoopMonitor = monitorEventLoopDelay({ resolution: 20 }) as EventLoopDelayMonitor;
      this.eventLoopMonitor.enable();
    } catch {
      // Fallback if not supported
    }
  }

  public bind(opts: { jobStore?: JobMetricsSource | null; enginePool?: EnginePool | null; cache?: AnalysisCache | null }) {
    if (opts.jobStore !== undefined) this.jobStore = opts.jobStore;
    if (opts.enginePool !== undefined) this.enginePool = opts.enginePool;
    if (opts.cache !== undefined) this.cache = opts.cache;
  }

  public recordJobStatus(status: 'completed' | 'failed' | 'cancelled') {
    if (this.jobsTotal[status] !== undefined) {
      this.jobsTotal[status]++;
    }
  }

  public recordPositionsAnalyzed(count: number) {
    this.positionsAnalyzedTotal += count;
    const now = Date.now();
    const elapsedSec = (now - this.lastPositionCheckTime) / 1000;
    if (elapsedSec >= 1) {
      this.positionsPerSecondGauge = (this.positionsAnalyzedTotal - this.lastPositionCheckCount) / elapsedSec;
      this.lastPositionCheckTime = now;
      this.lastPositionCheckCount = this.positionsAnalyzedTotal;
    }
  }

  public incSseConnections() {
    this.sseConnectionsActive++;
  }

  public decSseConnections() {
    this.sseConnectionsActive = Math.max(0, this.sseConnectionsActive - 1);
  }

  public getSseConnections(): number {
    return this.sseConnectionsActive;
  }

  public recordImportUpstream(upstream: string, status: number | string) {
    const key = `${upstream}:${status}`;
    const curr = this.importUpstreamCounts.get(key) || 0;
    this.importUpstreamCounts.set(key, curr + 1);
  }

  public recordHttpRequest(route: string, statusCode: number, durationSeconds: number) {
    const statusClass = `${Math.floor(statusCode / 100)}xx`;
    const key = `${route}:${statusClass}`;

    let data = this.httpHistograms.get(key);
    if (!data) {
      const buckets = new Map<number, number>();
      for (const b of HISTOGRAM_BUCKETS) {
        buckets.set(b, 0);
      }
      data = { count: 0, sum: 0, buckets };
      this.httpHistograms.set(key, data);
    }

    data.count++;
    data.sum += durationSeconds;
    for (const b of HISTOGRAM_BUCKETS) {
      if (durationSeconds <= b) {
        data.buckets.set(b, (data.buckets.get(b) || 0) + 1);
      }
    }
  }

  public reset() {
    this.jobsTotal = { completed: 0, failed: 0, cancelled: 0 };
    this.positionsAnalyzedTotal = 0;
    this.sseConnectionsActive = 0;
    this.importUpstreamCounts.clear();
    this.httpHistograms.clear();
    this.lastPositionCheckTime = Date.now();
    this.lastPositionCheckCount = 0;
    this.positionsPerSecondGauge = 0;
    if (this.eventLoopMonitor) {
      this.eventLoopMonitor.reset();
    }
  }

  public render(): string {
    const lines: string[] = [];

    // 1. Engine queue length
    const queueLen = this.enginePool ? this.enginePool.queueLength : 0;
    lines.push('# HELP chess_engine_queue_length Number of positions waiting in engine pool queue');
    lines.push('# TYPE chess_engine_queue_length gauge');
    lines.push(`chess_engine_queue_length ${queueLen}`);

    // 2. Active jobs
    const activeJobs = this.jobStore ? this.jobStore.activeJobCount : 0;
    lines.push('# HELP chess_active_jobs Number of currently running or pending analysis jobs');
    lines.push('# TYPE chess_active_jobs gauge');
    lines.push(`chess_active_jobs ${activeJobs}`);

    // 3. Jobs by final status
    lines.push('# HELP chess_jobs_total Total analysis jobs by final completion status');
    lines.push('# TYPE chess_jobs_total counter');
    lines.push(`chess_jobs_total{status="completed"} ${this.jobsTotal.completed}`);
    lines.push(`chess_jobs_total{status="failed"} ${this.jobsTotal.failed}`);
    lines.push(`chess_jobs_total{status="cancelled"} ${this.jobsTotal.cancelled}`);

    // 4. Cache metrics
    const hits = this.cache ? this.cache.hits : 0;
    const misses = this.cache ? this.cache.misses : 0;
    const evictions = this.cache ? this.cache.evictions : 0;
    const cacheSize = this.cache ? this.cache.size : 0;
    lines.push('# HELP chess_cache_hits_total Total analysis cache hits');
    lines.push('# TYPE chess_cache_hits_total counter');
    lines.push(`chess_cache_hits_total ${hits}`);
    lines.push('# HELP chess_cache_misses_total Total analysis cache misses');
    lines.push('# TYPE chess_cache_misses_total counter');
    lines.push(`chess_cache_misses_total ${misses}`);
    lines.push('# HELP chess_cache_evictions_total Total analysis cache evictions');
    lines.push('# TYPE chess_cache_evictions_total counter');
    lines.push(`chess_cache_evictions_total ${evictions}`);
    lines.push('# HELP chess_cache_size Current number of items in analysis cache');
    lines.push('# TYPE chess_cache_size gauge');
    lines.push(`chess_cache_size ${cacheSize}`);

    // 5. Engine restarts and crashes
    const restarts = this.enginePool ? this.enginePool.totalRestarts : 0;
    const crashes = this.enginePool ? this.enginePool.totalCrashes : 0;
    const invocations = this.enginePool ? this.enginePool.totalInvocations : 0;
    lines.push('# HELP chess_engine_restarts_total Total engine restarts');
    lines.push('# TYPE chess_engine_restarts_total counter');
    lines.push(`chess_engine_restarts_total ${restarts}`);
    lines.push('# HELP chess_engine_crashes_total Total engine crashes');
    lines.push('# TYPE chess_engine_crashes_total counter');
    lines.push(`chess_engine_crashes_total ${crashes}`);
    const passInvocations = this.enginePool?.invocationsByPass ?? { quick: 0, deep: 0 };
    lines.push('# HELP chess_engine_invocations_total Total engine invocations partitioned by pass');
    lines.push('# TYPE chess_engine_invocations_total counter');
    lines.push(`chess_engine_invocations_total{pass="quick"} ${passInvocations.quick}`);
    lines.push(`chess_engine_invocations_total{pass="deep"} ${passInvocations.deep}`);

    // 6. Positions analyzed and rate
    lines.push('# HELP chess_positions_analyzed_total Total chess positions analyzed');
    lines.push('# TYPE chess_positions_analyzed_total counter');
    lines.push(`chess_positions_analyzed_total ${this.positionsAnalyzedTotal}`);
    lines.push('# HELP chess_positions_analyzed_per_second Current rate of positions analyzed per second');
    lines.push('# TYPE chess_positions_analyzed_per_second gauge');
    lines.push(`chess_positions_analyzed_per_second ${this.positionsPerSecondGauge.toFixed(2)}`);

    // 7. HTTP request duration histogram by route and status class
    lines.push('# HELP chess_http_request_duration_seconds HTTP request duration in seconds');
    lines.push('# TYPE chess_http_request_duration_seconds histogram');
    for (const [key, data] of this.httpHistograms.entries()) {
      const [route, statusClass] = key.split(':');
      for (const b of HISTOGRAM_BUCKETS) {
        lines.push(`chess_http_request_duration_seconds_bucket{route="${route}",status_class="${statusClass}",le="${b}"} ${data.buckets.get(b) || 0}`);
      }
      lines.push(`chess_http_request_duration_seconds_bucket{route="${route}",status_class="${statusClass}",le="+Inf"} ${data.count}`);
      lines.push(`chess_http_request_duration_seconds_sum{route="${route}",status_class="${statusClass}"} ${data.sum.toFixed(6)}`);
      lines.push(`chess_http_request_duration_seconds_count{route="${route}",status_class="${statusClass}"} ${data.count}`);
    }

    // 8. Import upstream status counts
    lines.push('# HELP chess_import_upstream_requests_total Total upstream import API requests');
    lines.push('# TYPE chess_import_upstream_requests_total counter');
    if (this.importUpstreamCounts.size === 0) {
      lines.push('chess_import_upstream_requests_total{upstream="lichess",status="200"} 0');
      lines.push('chess_import_upstream_requests_total{upstream="chesscom",status="200"} 0');
    } else {
      for (const [key, count] of this.importUpstreamCounts.entries()) {
        const [upstream, status] = key.split(':');
        lines.push(`chess_import_upstream_requests_total{upstream="${upstream}",status="${status}"} ${count}`);
      }
    }

    // 9. SSE connections
    lines.push('# HELP chess_sse_connections_active Number of active Server-Sent Events connections');
    lines.push('# TYPE chess_sse_connections_active gauge');
    lines.push(`chess_sse_connections_active ${this.sseConnectionsActive}`);

    // 10. Process RSS
    const maybeGc = (globalThis as unknown as { gc?: () => void }).gc;
    if (typeof maybeGc === 'function') {
      try {
        maybeGc();
      } catch {
        // ignore gc failure
      }
    }
    const memory = process.memoryUsage();
    lines.push('# HELP process_resident_memory_bytes Resident memory size in bytes');
    lines.push('# TYPE process_resident_memory_bytes gauge');
    lines.push(`process_resident_memory_bytes ${memory.rss}`);
    lines.push('# HELP nodejs_heap_size_used_bytes Process heap memory used in bytes');
    lines.push('# TYPE nodejs_heap_size_used_bytes gauge');
    lines.push(`nodejs_heap_size_used_bytes ${memory.heapUsed}`);

    // 11. Event-loop lag
    let lagSeconds = 0;
    let lagP95Seconds = 0;
    if (this.eventLoopMonitor) {
      const monitor = this.eventLoopMonitor;
      if (typeof monitor.mean === 'number') {
        lagSeconds = (monitor.mean || 0) / 1e9;
      }
      if (typeof monitor.percentile === 'function') {
        lagP95Seconds = (monitor.percentile(95) || 0) / 1e9;
      }
    }
    lines.push('# HELP nodejs_eventloop_lag_seconds Current Node.js event-loop lag mean in seconds');
    lines.push('# TYPE nodejs_eventloop_lag_seconds gauge');
    lines.push(`nodejs_eventloop_lag_seconds ${lagSeconds.toFixed(6)}`);
    lines.push('# HELP nodejs_eventloop_lag_p95_seconds Current Node.js event-loop lag p95 in seconds');
    lines.push('# TYPE nodejs_eventloop_lag_p95_seconds gauge');
    lines.push(`nodejs_eventloop_lag_p95_seconds ${lagP95Seconds.toFixed(6)}`);

    // 12. Shutdown listener count
    const shutdownListeners = process.listenerCount('SIGTERM') + process.listenerCount('SIGINT');
    lines.push('# HELP process_shutdown_listeners_total Total process shutdown signal listeners');
    lines.push('# TYPE process_shutdown_listeners_total gauge');
    lines.push(`process_shutdown_listeners_total ${shutdownListeners}`);

    return lines.join('\n') + '\n';
  }
}

export const metricsRegistry = new MetricsRegistry();
