import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import supertest from 'supertest';

const BASE_URL = '/api/v1';

describe('Api v1 response cache', () => {
  let request: ReturnType<typeof supertest>;

  beforeEach(async () => {
    // the cache lives in module scope, so load a fresh app for every test
    vi.resetModules();
    request = supertest((await import('../../src/app')).default);
  });

  afterEach(() => {
    vi.doUnmock('../../src/modules/reciter/reciter.service');
    vi.restoreAllMocks();
  });

  test.each(['/ayah/random', '/ayah/random/', '/Ayah/Random', '/ayah/random?lang=id', '/ayah/random/?lang=id'])('GET %s is never cached', async (path) => {
    const random = vi.spyOn(Math, 'random');

    random.mockReturnValue(0);
    const first = await request.get(`${BASE_URL}${path}`);
    random.mockReturnValue(0.5);
    const second = await request.get(`${BASE_URL}${path}`);

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(first.body.data.sequence.quran).toBe(1);
    expect(second.body.data.sequence.quran).toBe(3119);
  });

  test('successful GET responses are served from the cache', async () => {
    const reciterService = await import('../../src/modules/reciter/reciter.service');
    const getAllReciters = vi.fn(reciterService.getAllReciters);
    vi.resetModules();
    vi.doMock('../../src/modules/reciter/reciter.service', () => ({ ...reciterService, getAllReciters }));
    request = supertest((await import('../../src/app')).default);

    const first = await request.get(`${BASE_URL}/reciters`);
    const second = await request.get(`${BASE_URL}/reciters`);

    expect(second.statusCode).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(getAllReciters).toHaveBeenCalledTimes(1);
  });

  test('a failed response is not replayed once the route recovers', async () => {
    const reciterService = await import('../../src/modules/reciter/reciter.service');
    const getAllReciters = vi.fn(reciterService.getAllReciters).mockImplementationOnce(() => {
      throw new Error('temporary failure');
    });
    vi.resetModules();
    vi.doMock('../../src/modules/reciter/reciter.service', () => ({ ...reciterService, getAllReciters }));
    request = supertest((await import('../../src/app')).default);

    const failed = await request.get(`${BASE_URL}/reciters`);
    const recovered = await request.get(`${BASE_URL}/reciters`);

    expect(failed.statusCode).toBe(500);
    expect(recovered.statusCode).toBe(200);
    expect(recovered.body.success).toBe(true);
  });

  test('only GET responses are cached', async () => {
    const other = await request.post(`${BASE_URL}/ayah/1`);
    const get = await request.get(`${BASE_URL}/ayah/1`);

    expect(other.statusCode).toBe(404);
    expect(get.statusCode).toBe(200);
    expect(get.body.data.sequence.quran).toBe(1);
  });
});
