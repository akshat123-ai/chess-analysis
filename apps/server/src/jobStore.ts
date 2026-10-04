import { AnalysisPosition, AnalysisLimits, AnalysisResult } from '@chess/core';
import { AnalysisOrchestrator } from '@chess/engine';
import { randomUUID } from 'crypto';

export interface JobConfig {
  positions: AnalysisPosition[];
  depth?: number;
  quickDepth?: number;
  deepDepth?: number;
  ip?: string;
}

export interface JobEvent {
  id: string;
  type: 'start' | 'progress' | 'complete' | 'done' | 'error' | 'cancelled';
  data: any;
}

export interface JobState {
  id: string;
  ip?: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  totalPositions: number;
  completedPositions: number;
  hasPartialFailure?: boolean;
  results: AnalysisResult[];
  events: JobEvent[];
  createdAt: number;
  lastAccessed: number;
  abortController: AbortController;
}

export class JobStore {
  private jobs = new Map<string, JobState>();
  private ipCounts = new Map<string, number>();
  private readonly maxGlobalConcurrent = 20;
  private readonly maxPerIpConcurrent = 5;
  private readonly jobTtl = 5 * 60 * 1000; // 5 mins
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(private orchestrator: AnalysisOrchestrator) {
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
    if (this.cleanupInterval && typeof this.cleanupInterval.unref === 'function') {
      this.cleanupInterval.unref();
    }
  }

  dispose() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.clear();
  }

  clear() {
    for (const job of this.jobs.values()) {
      job.abortController.abort();
    }
    this.jobs.clear();
    this.ipCounts.clear();
  }

  createJob(config: JobConfig): JobState {
    let activeJobCount = 0;
    for (const job of this.jobs.values()) {
      if (job.status === 'pending' || job.status === 'running') {
        activeJobCount++;
      }
    }
    if (activeJobCount >= this.maxGlobalConcurrent) {
      throw new Error('SERVER_BUSY');
    }
    if (config.ip) {
      const currentIpJobs = this.ipCounts.get(config.ip) || 0;
      if (currentIpJobs >= this.maxPerIpConcurrent) {
        throw new Error('RATE_LIMIT');
      }
      this.ipCounts.set(config.ip, currentIpJobs + 1);
    }

    const id = randomUUID();
    const isTwoPass = Boolean(config.quickDepth && config.deepDepth);
    const totalCount = isTwoPass ? config.positions.length * 2 : config.positions.length;

    const job: JobState = {
      id,
      ip: config.ip,
      status: 'pending',
      totalPositions: totalCount,
      completedPositions: 0,
      hasPartialFailure: false,
      results: [],
      events: [{ id: '0', type: 'start', data: { total: totalCount } }],
      createdAt: Date.now(),
      lastAccessed: Date.now(),
      abortController: new AbortController(),
    };
    
    this.jobs.set(id, job);
    
    // Start job in background
    this.runJob(job, config).catch(console.error);

    return job;
  }

  private async runJob(job: JobState, config: JobConfig) {
    job.status = 'running';
    try {
      let eventCounter = 1;
      let generator;

      if (config.quickDepth && config.deepDepth) {
        generator = this.orchestrator.analyzePositionsTwoPass(
          config.positions,
          { depth: config.quickDepth },
          { depth: config.deepDepth },
          {},
          job.abortController.signal
        );
      } else {
        const depth = config.depth || 12;
        generator = this.orchestrator.analyzePositions(
          config.positions,
          { depth },
          {},
          job.abortController.signal
        );
      }
      
      for await (const result of generator) {
        if (job.abortController.signal.aborted) {
          break;
        }
        
        job.completedPositions++;
        if (result.result) {
          job.results.push(result.result);
        }
        if (result.error) {
          job.hasPartialFailure = true;
        }
        
        job.events.push({
          id: String(eventCounter++),
          type: 'progress',
          data: {
            current: job.completedPositions,
            total: job.totalPositions,
            position: result.position,
            result: result.result,
            error: result.error,
            pass: result.pass,
            swing: result.swing,
            hasPartialFailure: job.hasPartialFailure,
          }
        });
      }
      
      if (!job.abortController.signal.aborted) {
        job.status = 'completed';
        job.events.push({
          id: String(eventCounter++),
          type: 'complete',
          data: {
            total: job.completedPositions,
            hasPartialFailure: job.hasPartialFailure,
          }
        });
        job.events.push({
          id: String(eventCounter++),
          type: 'done',
          data: {
            total: job.completedPositions,
            hasPartialFailure: job.hasPartialFailure,
          }
        });
      }
    } catch (err: any) {
      if (!job.abortController.signal.aborted) {
        job.status = 'failed';
        job.events.push({
          id: String(job.events.length),
          type: 'error',
          data: { message: err.message || 'Job failed' }
        });
      }
    } finally {
      if (job.ip) {
        const count = this.ipCounts.get(job.ip);
        if (count && count > 0) {
          this.ipCounts.set(job.ip, count - 1);
        }
      }
    }
  }

  getJob(id: string): JobState | undefined {
    const job = this.jobs.get(id);
    if (job) {
      job.lastAccessed = Date.now();
    }
    return job;
  }

  cancelJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job || job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      return false;
    }
    
    job.abortController.abort();
    job.status = 'cancelled';
    job.events.push({
      id: String(job.events.length),
      type: 'cancelled',
      data: { message: 'Job cancelled by user' }
    });
    return true;
  }

  cleanup(customTtl?: number) {
    const ttl = customTtl !== undefined ? customTtl : this.jobTtl;
    const now = Date.now();
    for (const [id, job] of this.jobs.entries()) {
      if (now - job.lastAccessed > ttl) {
        if (job.status === 'pending' || job.status === 'running') {
          this.cancelJob(id);
        }
        this.jobs.delete(id);
      }
    }
  }
}
