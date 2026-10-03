import { AnalysisPosition, AnalysisLimits, AnalysisResult } from '@chess/core';
import { AnalysisOrchestrator } from '@chess/engine';
import { randomUUID } from 'crypto';

export interface JobConfig {
  positions: AnalysisPosition[];
  depth: number;
  ip?: string;
}

export interface JobEvent {
  id: string;
  type: 'start' | 'progress' | 'complete' | 'error' | 'cancelled';
  data: any;
}

export interface JobState {
  id: string;
  ip?: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  totalPositions: number;
  completedPositions: number;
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

  constructor(private orchestrator: AnalysisOrchestrator) {
    setInterval(() => this.cleanup(), 60000);
  }

  createJob(config: JobConfig): JobState {
    if (this.jobs.size >= this.maxGlobalConcurrent) {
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
    const job: JobState = {
      id,
      ip: config.ip,
      status: 'pending',
      totalPositions: config.positions.length,
      completedPositions: 0,
      results: [],
      events: [{ id: '0', type: 'start', data: { total: config.positions.length } }],
      createdAt: Date.now(),
      lastAccessed: Date.now(),
      abortController: new AbortController(),
    };
    
    this.jobs.set(id, job);
    
    // Start job in background
    this.runJob(job, config.positions, { depth: config.depth }).catch(console.error);

    return job;
  }

  private async runJob(job: JobState, positions: AnalysisPosition[], limits: AnalysisLimits) {
    job.status = 'running';
    try {
      let eventCounter = 1;
      const generator = this.orchestrator.analyzePositions(positions, limits, {}, job.abortController.signal);
      
      for await (const result of generator) {
        if (job.abortController.signal.aborted) {
          break;
        }
        
        job.completedPositions++;
        if (result.result) {
          job.results.push(result.result);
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
          }
        });
      }
      
      if (!job.abortController.signal.aborted) {
        job.status = 'completed';
        job.events.push({
          id: String(eventCounter++),
          type: 'complete',
          data: { total: job.completedPositions }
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

  private cleanup() {
    const now = Date.now();
    for (const [id, job] of this.jobs.entries()) {
      if (now - job.lastAccessed > this.jobTtl) {
        if (job.status === 'pending' || job.status === 'running') {
          this.cancelJob(id);
        }
        this.jobs.delete(id);
      }
    }
  }
}
