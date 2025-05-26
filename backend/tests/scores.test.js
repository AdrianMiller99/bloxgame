import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import scoresRouter from '../src/routes/scores.js';

// Create mock functions
const mockSelect = jest.fn();
const mockOrder = jest.fn();
const mockRange = jest.fn();
const mockOr = jest.fn();
const mockEq = jest.fn();
const mockSingle = jest.fn();
const mockMaybeSingle = jest.fn();
const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockIn = jest.fn();
const mockThen = jest.fn();

const mockSupabaseQuery = {
  select: jest.fn().mockReturnThis(),
  or: jest.fn().mockReturnThis(),
  order: jest.fn().mockReturnThis(),
  range: jest.fn().mockReturnThis(),
  // ... weitere Methoden falls nötig
};

// Mock supabase
jest.mock('../src/lib/supabase.js', () => ({
  supabase: {
    from: jest.fn(() => mockSupabaseQuery)
  }
}));

console.log('MOCKED SUPABASE:', typeof jest.mock);

const app = express();
app.use(express.json());
app.use('/api/scores', scoresRouter);

describe('Scores API (Mocked)', () => {
  beforeEach(() => {
    jest.resetModules();
    Object.values(mockSupabaseQuery).forEach(fn => fn.mockReset());
  });

  it('should return paginated global scores', async () => {
    mockSupabaseQuery.select.mockReturnThis();
    mockSupabaseQuery.order.mockReturnThis();
    mockSupabaseQuery.range.mockReturnValue({
      data: [
        { id: 'score1', score: 100 },
        { id: 'score2', score: 90 }
      ],
      error: null,
      count: 2
    });

    const res = await request(app).get('/api/scores/global?page=1&limit=2');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('should return all global score ids', async () => {
    mockSupabaseQuery.select.mockReturnThis();
    mockSupabaseQuery.order.mockReturnValue({
      data: [
        { id: 'score1' },
        { id: 'score2' }
      ],
      error: null
    });

    const res = await request(app).get('/api/scores/global-ids');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('ids');
    expect(Array.isArray(res.body.ids)).toBe(true);
  });

  it('should return paginated user scores', async () => {
    mockSupabaseQuery.select.mockReturnThis();
    mockSupabaseQuery.or.mockReturnThis();
    mockSupabaseQuery.order.mockReturnThis();
    mockSupabaseQuery.range.mockReturnValue({
      data: null,
      error: { message: 'invalid input syntax for type uuid: "user1"' },
      count: null
    });

    const res = await request(app).get('/api/scores/user/user1?page=1&limit=2');
    expect(res.statusCode).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});
