import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { cache } from '@core/middleware/cache';

describe('cache middleware', () => {
  it('does not cache non-2xx error responses', () => {
    const url = `/test-error-cache-${Date.now()}`;

    const sent1: unknown[] = [];
    const req1 = { method: 'GET', originalUrl: url, url, path: url } as Request;
    const res1 = {
      statusCode: 500,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      send(body: unknown) {
        sent1.push(body);
        return this;
      },
      json(body: unknown) {
        sent1.push(body);
        return this;
      },
    } as unknown as Response;

    const next1 = vi.fn(() => {
      res1.status(500).send(JSON.stringify({ status: 'error' }));
    }) as unknown as NextFunction;

    cache(req1, res1, next1);
    expect(next1).toHaveBeenCalledTimes(1);

    const next2 = vi.fn() as unknown as NextFunction;
    const req2 = { method: 'GET', originalUrl: url, url, path: url } as Request;
    const res2 = {
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      send: vi.fn(),
      json: vi.fn(),
    } as unknown as Response;

    cache(req2, res2, next2);
    expect(next2).toHaveBeenCalledTimes(1);
    expect(res2.json).not.toHaveBeenCalled();
  });
});
