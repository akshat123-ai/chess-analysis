import {
  AnalysisPosition,
  AnalysisLimits,
  AnalysisResult,
  AnalysisVariation,
  ChessPosition,
  parsePgn,
  classifyMove,
  summarizeGame,
  MoveClassification,
  GameClassificationSummary,
  PositionEvalContext,
  MoveClassificationInput,
  terminalEvalWhitePerspective,
} from '@chess/core';
import { AnalysisOrchestrator } from '@chess/engine';
import { randomUUID } from 'crypto';
import { metricsRegistry } from './metrics';

export interface JobConfig {
  positions: AnalysisPosition[];
  pgn?: string;
  depth?: number;
  quickDepth?: number;
  deepDepth?: number;
  multipv?: number;
  ip?: string;
}

export interface JobEvent {
  id: string;
  type: 'start' | 'progress' | 'complete' | 'done' | 'error' | 'cancelled' | 'classification' | 'summary';
  data: unknown;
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
  classification?: MoveClassification[];
  summary?: GameClassificationSummary;
}

export interface JobLifecycleListener {
  onJobCreated?: (event: { jobId: string; totalPositions: number; quickDepth?: number; deepDepth?: number; ip?: string }) => void;
  onQuickPassDone?: (event: { jobId: string; durationMs: number; positionsCount: number }) => void;
  onDeepPassDone?: (event: { jobId: string; durationMs: number; positionsCount: number }) => void;
  onJobCancelled?: (event: { jobId: string; durationMs: number; completedPositions: number; totalPositions: number }) => void;
  onJobFailed?: (event: { jobId: string; durationMs: number; error: string }) => void;
  onJobCompleted?: (event: { jobId: string; durationMs: number; totalPositions: number }) => void;
}

export interface JobStoreOptions {
  jobTtlMs?: number;
  completedJobTtlMs?: number;
  maxCompletedJobs?: number;
}

export class JobStore {
  private jobs = new Map<string, JobState>();
  private ipCounts = new Map<string, number>();
  private readonly maxGlobalConcurrent = 20;
  private readonly maxPerIpConcurrent = 5;
  private readonly jobTtl: number;
  private readonly completedJobTtl: number;
  private readonly maxCompletedJobs: number;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(
    private orchestrator: AnalysisOrchestrator,
    private listener?: JobLifecycleListener,
    options?: JobStoreOptions
  ) {
    this.jobTtl = options?.jobTtlMs ?? 5 * 60 * 1000;
    this.completedJobTtl = options?.completedJobTtlMs ?? 60 * 1000;
    this.maxCompletedJobs = options?.maxCompletedJobs ?? 20;
    this.cleanupInterval = setInterval(() => this.cleanup(), 15000);
    if (this.cleanupInterval && typeof this.cleanupInterval.unref === 'function') {
      this.cleanupInterval.unref();
    }
  }

  public get activeJobCount(): number {
    let count = 0;
    for (const job of this.jobs.values()) {
      if (job.status === 'pending' || job.status === 'running') {
        count++;
      }
    }
    return count;
  }

  public get size(): number {
    return this.jobs.size;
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
    this.pruneCompletedJobs();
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
    
    if (this.listener?.onJobCreated) {
      this.listener.onJobCreated({
        jobId: id,
        totalPositions: totalCount,
        quickDepth: config.quickDepth,
        deepDepth: config.deepDepth,
        ip: config.ip,
      });
    }

    // Start job in background
    this.runJob(job, config).catch(console.error);

    return job;
  }

  private async runJob(job: JobState, config: JobConfig) {
    job.status = 'running';
    try {
      let eventCounter = 1;
      let generator;

      // Clamp multipv to 1..5 per spec. Game jobs default to 2 when the client
      // doesn't request a value: classification rules inspect the second-best
      // line (Great move, eval disagreement), so a single line degrades them.
      const multipv = Math.min(5, Math.max(1, config.multipv ?? 2));

      if (config.quickDepth && config.deepDepth) {
        generator = this.orchestrator.analyzePositionsTwoPass(
          config.positions,
          { depth: config.quickDepth, multipv },
          { depth: config.deepDepth, multipv },
          { MultiPV: multipv.toString() },
          job.abortController.signal
        );
      } else {
        const depth = config.depth || 12;
        generator = this.orchestrator.analyzePositions(
          config.positions,
          { depth, multipv },
          { MultiPV: multipv.toString() },
          job.abortController.signal
        );
      }
      
      const isTwoPass = Boolean(config.quickDepth && config.deepDepth);
      let quickPassDone = false;

      for await (const result of generator) {
        if (job.abortController.signal.aborted) {
          break;
        }
        
        job.completedPositions++;
        if (result.result) {
          const resWithFen: AnalysisResult = { ...result.result, fen: result.position.fen };
          const existingIdx = job.results.findIndex((r: AnalysisResult) => r.fen === result.position.fen);
          if (existingIdx !== -1) {
            job.results[existingIdx] = resWithFen;
          } else {
            job.results.push(resWithFen);
          }
        }
        if (result.error) {
          job.hasPartialFailure = true;
        }

        // When in two-pass mode, if the quick pass just finished:
        if (isTwoPass && !quickPassDone && (result.pass === 'deep' || job.completedPositions === config.positions.length)) {
          quickPassDone = true;
          if (this.listener?.onQuickPassDone) {
            this.listener.onQuickPassDone({
              jobId: job.id,
              durationMs: Date.now() - job.createdAt,
              positionsCount: config.positions.length,
            });
          }
          try {
            const data = this.computeClassificationsAndSummary(job, config, true);
            if (data) {
              job.classification = data.classifications;
              job.summary = data.summary;
              job.events.push({
                id: String(eventCounter++),
                type: 'classification',
                data: data.classifications,
              });
              job.events.push({
                id: String(eventCounter++),
                type: 'summary',
                data: data.summary,
              });
            }
          } catch (err) {
            console.error('Failed to compute provisional classification and summary:', err);
          }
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
            cached: Boolean(result.cached),
            hasPartialFailure: job.hasPartialFailure,
          }
        });
      }
      
      if (!job.abortController.signal.aborted) {
        // Compute final non-provisional classification and summary (provisional: false)
        try {
          const data = this.computeClassificationsAndSummary(job, config, false);
          if (data) {
            job.classification = data.classifications;
            job.summary = data.summary;
            job.events.push({
              id: String(eventCounter++),
              type: 'classification',
              data: data.classifications,
            });
            job.events.push({
              id: String(eventCounter++),
              type: 'summary',
              data: data.summary,
            });
          }
        } catch (err) {
          console.error('Failed to compute final classification and summary:', err);
        }

        job.status = 'completed';
        metricsRegistry.recordJobStatus('completed');
        metricsRegistry.recordPositionsAnalyzed(job.completedPositions);

        if (isTwoPass && this.listener?.onDeepPassDone) {
          this.listener.onDeepPassDone({
            jobId: job.id,
            durationMs: Date.now() - job.createdAt,
            positionsCount: config.positions.length,
          });
        }
        if (this.listener?.onJobCompleted) {
          this.listener.onJobCompleted({
            jobId: job.id,
            durationMs: Date.now() - job.createdAt,
            totalPositions: job.completedPositions,
          });
        }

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
    } catch (err: unknown) {
      if (!job.abortController.signal.aborted) {
        job.status = 'failed';
        metricsRegistry.recordJobStatus('failed');
        const error = err as Error;
        if (this.listener?.onJobFailed) {
          this.listener.onJobFailed({
            jobId: job.id,
            durationMs: Date.now() - job.createdAt,
            error: error?.message || 'Job failed',
          });
        }
        job.events.push({
          id: String(job.events.length),
          type: 'error',
          data: { message: error?.message || 'Job failed' }
        });
      }
    } finally {
      this.pruneCompletedJobs();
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

  private computeClassificationsAndSummary(job: JobState, config: JobConfig, provisional: boolean) {
    const gameMoves = config.pgn
      ? getMovesFromPgn(config.pgn)
      : inferMovesFromPositions(config.positions);

    if (gameMoves.length === 0) return null;

    const getContext = (fen: string): PositionEvalContext => {
      try {
        const pos = ChessPosition.fromFen(fen);
        const termEval = terminalEvalWhitePerspective(pos);
        if (termEval) {
          return {
            fen,
            depth: 100,
            lines: [{ multipv: 1, depth: 100, score: termEval, pv: [] }],
          };
        }
      } catch {
        /* ignore invalid fen */
      }

      const cached: AnalysisResult | undefined =
        job.results.find((r: AnalysisResult) => r.fen === fen) ||
        this.orchestrator.getCache().get(fen, 1, undefined, 2) ||
        this.orchestrator.getCache().get(fen, 1);

      if (cached?.variations && cached.variations.length > 0) {
        return {
          fen,
          depth: cached.depth || cached.evaluation?.depth || 12,
          lines: cached.variations.map((v: AnalysisVariation, idx: number) => {
            const lineMultipv = v.multipv || idx + 1;
            const lineDepth = v.depth || cached.depth || 12;
            const linePv = v.pv || [];
            return {
              multipv: lineMultipv,
              depth: lineDepth,
              score: {
                kind: v.score?.kind || 'cp',
                value: v.score?.value || 0,
                matedSide: v.score?.matedSide,
                depth: lineDepth,
                pv: linePv,
                multipv: lineMultipv,
              },
              pv: linePv,
            };
          }),
        };
      }

      if (cached?.evaluation) {
        return {
          fen,
          depth: cached.depth || cached.evaluation.depth || 12,
          lines: [
            {
              multipv: 1,
              depth: cached.evaluation.depth || 12,
              score: cached.evaluation,
              pv: cached.evaluation.pv || [],
            },
          ],
        };
      }

      return {
        fen,
        depth: 12,
        lines: [{ multipv: 1, depth: 12, score: { kind: 'cp', value: 0, depth: 12, pv: [], multipv: 1 }, pv: [] }],
      };
    };

    const classifications: MoveClassification[] = [];
    for (const m of gameMoves) {
      const input: MoveClassificationInput = {
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        before: getContext(m.fenBefore),
        after: getContext(m.fenAfter),
        playedUci: m.uci,
        color: m.color,
        legalMoveCount: m.legalMoveCount,
        provisional,
      };
      const res = classifyMove(input, m.ply);
      res.provisional = provisional;
      classifications.push(res);
    }

    const summary = summarizeGame(classifications);
    return { classifications, summary };
  }

  cancelJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job || job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      return false;
    }
    
    job.abortController.abort();
    job.status = 'cancelled';
    if (job.ip) {
      const count = this.ipCounts.get(job.ip);
      if (count && count > 0) {
        this.ipCounts.set(job.ip, count - 1);
      }
      job.ip = undefined;
    }
    metricsRegistry.recordJobStatus('cancelled');
    if (this.listener?.onJobCancelled) {
      this.listener.onJobCancelled({
        jobId: job.id,
        durationMs: Date.now() - job.createdAt,
        completedPositions: job.completedPositions,
        totalPositions: job.totalPositions,
      });
    }
    job.events.push({
      id: String(job.events.length),
      type: 'cancelled',
      data: { message: 'Job cancelled by user' }
    });
    return true;
  }

  private pruneCompletedJobs() {
    const terminalJobs: JobState[] = [];
    for (const job of this.jobs.values()) {
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        terminalJobs.push(job);
      }
    }
    if (terminalJobs.length > this.maxCompletedJobs) {
      terminalJobs.sort((a, b) => a.lastAccessed - b.lastAccessed);
      const toRemove = terminalJobs.length - this.maxCompletedJobs;
      for (let i = 0; i < toRemove; i++) {
        this.jobs.delete(terminalJobs[i].id);
      }
    }
  }

  cleanup(customTtl?: number) {
    const now = Date.now();
    for (const [id, job] of this.jobs.entries()) {
      const isTerminal = job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled';
      const ttl = customTtl !== undefined ? customTtl : (isTerminal ? this.completedJobTtl : this.jobTtl);
      if (now - job.lastAccessed > ttl) {
        if (!isTerminal) {
          this.cancelJob(id);
        }
        this.jobs.delete(id);
      }
    }
    this.pruneCompletedJobs();
  }
}

function getMovesFromPgn(pgn: string): Array<{
  ply: number;
  san: string;
  uci: string;
  color: 'w' | 'b';
  fenBefore: string;
  fenAfter: string;
  legalMoveCount: number;
}> {
  try {
    const parsed = parsePgn(pgn);
    const tree = parsed && parsed[0];
    if (!tree || !tree.root) return [];
    const moves: Array<{
      ply: number;
      san: string;
      uci: string;
      color: 'w' | 'b';
      fenBefore: string;
      fenAfter: string;
      legalMoveCount: number;
    }> = [];

    let current = tree.root;
    let ply = 1;
    while (current.children && current.children.length > 0) {
      const nextNode = current.children[0];
      let legalMoveCount = 20;
      try {
        const pos = ChessPosition.fromFen(nextNode.fenBefore);
        legalMoveCount = pos.legalMoves().length;
      } catch {
        /* fallback to default legalMoveCount */
      }

      moves.push({
        ply,
        san: nextNode.san,
        uci: nextNode.uci,
        color: nextNode.color,
        fenBefore: nextNode.fenBefore,
        fenAfter: nextNode.fenAfter,
        legalMoveCount,
      });
      current = nextNode;
      ply++;
    }
    return moves;
  } catch {
    return [];
  }
}

function inferMovesFromPositions(positions: AnalysisPosition[]): Array<{
  ply: number;
  san: string;
  uci: string;
  color: 'w' | 'b';
  fenBefore: string;
  fenAfter: string;
  legalMoveCount: number;
}> {
  const sorted = [...positions].sort((a, b) => a.ply - b.ply);
  const moves: Array<{
    ply: number;
    san: string;
    uci: string;
    color: 'w' | 'b';
    fenBefore: string;
    fenAfter: string;
    legalMoveCount: number;
  }> = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const p1 = sorted[i];
    const p2 = sorted[i + 1];
    try {
      const pos1 = ChessPosition.fromFen(p1.fen);
      const legals = pos1.legalMoves();
      let foundUci = '';
      let foundSan = '';
      for (const m of legals) {
        try {
          const applied = pos1.applyMove(m);
          if (
            applied.position.fenStr.split(' ').slice(0, 4).join(' ') ===
            p2.fen.split(' ').slice(0, 4).join(' ')
          ) {
            foundUci = applied.uci;
            foundSan = applied.san;
            break;
          }
        } catch {
          /* ignore illegal attempt */
        }
      }
      if (foundUci) {
        moves.push({
          ply: p2.ply,
          san: foundSan,
          uci: foundUci,
          color: pos1.turn(),
          fenBefore: p1.fen,
          fenAfter: p2.fen,
          legalMoveCount: legals.length,
        });
      }
    } catch {
      /* ignore invalid fen transition */
    }
  }
  return moves;
}
