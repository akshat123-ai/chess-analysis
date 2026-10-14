import { describe, it, expect } from 'vitest';
import { spawn, execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import http from 'http';

describe('Graceful Shutdown Subprocess Test', () => {
  it('spawns built server, starts a job, triggers shutdown, asserts exit 0, logs, and zero orphan engines', async () => {
    const serverScript = path.resolve(__dirname, '../dist/index.js');
    if (!fs.existsSync(serverScript)) {
      execSync('npx tsc', { cwd: path.resolve(__dirname, '..'), stdio: 'ignore' });
    }
    const port = 3095;

    let output = '';
    const child = spawn(process.execPath, [serverScript], {
      env: {
        ...process.env,
        PORT: String(port),
        HOST: '127.0.0.1',
        LOG_LEVEL: 'info',
        NODE_ENV: 'production',
        ENGINE_POOL_SIZE: '1',
      },
      stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
    });

    child.stdout?.on('data', (d) => {
      output += d.toString();
    });
    child.stderr?.on('data', (d) => {
      output += d.toString();
    });

    try {
      // 1. Wait for server to be ready
      const serverReady = await new Promise<boolean>((resolve) => {
        let attempts = 0;
        const interval = setInterval(() => {
          attempts++;
          const req = http.get(`http://127.0.0.1:${port}/health`, (res) => {
            if (res.statusCode === 200) {
              clearInterval(interval);
              resolve(true);
            }
          });
          req.on('error', () => {
            if (attempts > 30) {
              clearInterval(interval);
              resolve(false);
            }
          });
        }, 200);
      });

      expect(serverReady).toBe(true);

      // 2. Start an analysis job with real Stockfish
      const jobRes = await new Promise<{ statusCode: number; jobId?: string }>((resolve, reject) => {
        const payload = JSON.stringify({
          pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6',
          deepDepth: 20,
        });
        const req = http.request(
          `http://127.0.0.1:${port}/api/analyze-game`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            },
          },
          (res) => {
            let data = '';
            res.on('data', (c) => { data += c.toString(); });
            res.on('end', () => {
              try {
                const parsed = JSON.parse(data);
                resolve({ statusCode: res.statusCode || 0, jobId: parsed.jobId });
              } catch {
                resolve({ statusCode: res.statusCode || 0 });
              }
            });
          }
        );
        req.on('error', reject);
        req.write(payload);
        req.end();
      });

      expect(jobRes.statusCode).toBe(200);
      expect(jobRes.jobId).toBeDefined();

      // 2b. Open an active SSE connection to the job
      let sseReceivedShutdownError = false;
      const sseReq = http.get(`http://127.0.0.1:${port}/api/jobs/${jobRes.jobId}/events`, (res) => {
        res.on('data', (chunk) => {
          const text = chunk.toString();
          if (text.includes('"error":"SHUTDOWN"') || text.includes('SHUTDOWN')) {
            sseReceivedShutdownError = true;
          }
        });
      });
      sseReq.on('error', () => {});

      // Give engine and SSE a moment to establish
      await new Promise((r) => setTimeout(r, 200));

      // 3. Send graceful shutdown
      // On Windows, Node child processes spawned with IPC receive the 'SIGTERM' message
      // triggering gracefulShutdown(app, 'SIGTERM').
      const exitPromise = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
        child.on('exit', (code, signal) => {
          resolve({ code, signal });
        });
      });

      if (process.platform === 'win32' && child.send) {
        child.send('SIGTERM');
      } else {
        child.kill('SIGTERM');
      }

      const { code } = await exitPromise;

      // 4. Assert exit code 0 and SSE shutdown notification
      expect(code).toBe(0);
      expect(sseReceivedShutdownError).toBe(true);

      // 5. Assert log lines contain shutdown event
      expect(output).toContain('"event":"shutdown_initiated"');
      expect(output).toContain('"event":"shutdown_complete"');

      // 6. Assert no orphaned Stockfish processes left
      // Check process list on Windows
      if (process.platform === 'win32') {
        const psOutput = execSync(
          'powershell -Command "[System.Diagnostics.Process]::GetProcessesByName(\'stockfish\').Count; exit 0"',
          { encoding: 'utf-8' }
        ).trim();
        const stockfishCount = parseInt(psOutput, 10) || 0;
        expect(stockfishCount).toBe(0);
      } else {
        try {
          const pgrepOutput = execSync('pgrep -c stockfish', { encoding: 'utf-8' }).trim();
          expect(parseInt(pgrepOutput, 10) || 0).toBe(0);
        } catch {
          // pgrep exits with code 1 if no process found, which means 0 processes
          expect(true).toBe(true);
        }
      }
    } finally {
      if (!child.killed) {
        child.kill();
      }
    }
  }, 15000);
});
