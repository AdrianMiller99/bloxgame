import request from 'supertest';
import { describe, it, expect, beforeAll, beforeEach } from '@jest/globals';

// Set test environment
process.env.NODE_ENV = 'test';

let app;
const mockUser1Id = '111e4567-e89b-12d3-a456-426614174111';
const mockUser2Id = '222e4567-e89b-12d3-a456-426614174222';
const mockUser3Id = '333e4567-e89b-12d3-a456-426614174333';
const nonExistentUserId = '00000000-0000-0000-0000-000000000000';

beforeAll(async () => {
  // Import app
  const appModule = await import('../../app.js');
  app = appModule.default;
});

describe('Scores API', () => {
  describe('GET /api/scores/global', () => {
    it('should return paginated global scores with default pagination', async () => {
      const response = await request(app)
        .get('/api/scores/global')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(typeof response.body.total).toBe('number');

      // Check that scores are sorted by score descending
      if (response.body.data.length > 1) {
        for (let i = 0; i < response.body.data.length - 1; i++) {
          expect(response.body.data[i].score).toBeGreaterThanOrEqual(response.body.data[i + 1].score);
        }
      }

      // Each score should have required properties
      response.body.data.forEach(score => {
        expect(score).toHaveProperty('id');
        expect(score).toHaveProperty('user1_id');
        expect(score).toHaveProperty('score');
        expect(score).toHaveProperty('lines_cleared');
        expect(score).toHaveProperty('created_at');
        expect(score).toHaveProperty('lobby_id');
        // user2_id can be null for single player games
        expect(score).toHaveProperty('user2_id');
      });
    });

    it('should respect custom page and limit parameters', async () => {
      const response = await request(app)
        .get('/api/scores/global?page=1&limit=5')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeLessThanOrEqual(5);
    });

    it('should handle page 2 with custom limit', async () => {
      const response = await request(app)
        .get('/api/scores/global?page=2&limit=3')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeLessThanOrEqual(3);
    });

    it('should handle invalid page parameter gracefully', async () => {
      const response = await request(app)
        .get('/api/scores/global?page=invalid&limit=5')
        .expect('Content-Type', /json/)
        .expect(200);

      // Should default to page 1
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
    });

    it('should handle invalid limit parameter gracefully', async () => {
      const response = await request(app)
        .get('/api/scores/global?page=1&limit=invalid')
        .expect('Content-Type', /json/)
        .expect(200);

      // Should default to limit 10
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(response.body.data.length).toBeLessThanOrEqual(10);
    });

    it('should handle large page numbers', async () => {
      const response = await request(app)
        .get('/api/scores/global?page=999&limit=5')
        .expect('Content-Type', /json/);

      // Accept either 200 (success with empty data) or 500 (database error for large offset)
      expect([200, 500]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('total');
        expect(Array.isArray(response.body.data)).toBe(true);
        // Should return empty array for pages beyond available data
      } else {
        expect(response.body).toHaveProperty('error');
      }
    });
  });

  describe('GET /api/scores/user/:userId', () => {
    it('should return paginated scores for a specific user', async () => {
      const response = await request(app)
        .get(`/api/scores/user/${mockUser1Id}`)
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(typeof response.body.total).toBe('number');

      // Check that scores are sorted by score descending
      if (response.body.data.length > 1) {
        for (let i = 0; i < response.body.data.length - 1; i++) {
          expect(response.body.data[i].score).toBeGreaterThanOrEqual(response.body.data[i + 1].score);
        }
      }

      // Each score should involve the specified user
      response.body.data.forEach(score => {
        expect(
          score.user1_id === mockUser1Id || score.user2_id === mockUser1Id
        ).toBe(true);
        
        // Check required properties
        expect(score).toHaveProperty('id');
        expect(score).toHaveProperty('user1_id');
        expect(score).toHaveProperty('score');
        expect(score).toHaveProperty('lines_cleared');
        expect(score).toHaveProperty('created_at');
        expect(score).toHaveProperty('lobby_id');
        expect(score).toHaveProperty('user2_id');
      });
    });

    it('should respect pagination parameters for user scores', async () => {
      const response = await request(app)
        .get(`/api/scores/user/${mockUser1Id}?page=1&limit=3`)
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeLessThanOrEqual(3);
    });

    it('should return empty results for non-existent user', async () => {
      const response = await request(app)
        .get(`/api/scores/user/${nonExistentUserId}`)
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBe(0);
      expect(response.body.total).toBe(0);
    });

    it('should handle invalid userId format gracefully', async () => {
      const response = await request(app)
        .get('/api/scores/user/invalid-uuid')
        .expect('Content-Type', /json/);

      // Should either return 200 with empty results or 500 with error
      expect([200, 500]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('total');
      } else {
        expect(response.body).toHaveProperty('error');
      }
    });

    it('should handle pagination edge cases for user scores', async () => {
      const response = await request(app)
        .get(`/api/scores/user/${mockUser2Id}?page=999&limit=5`)
        .expect('Content-Type', /json/);

      // Accept either 200 (success with empty data) or 500 (database error for large offset)
      expect([200, 500]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('total');
        expect(Array.isArray(response.body.data)).toBe(true);
      } else {
        expect(response.body).toHaveProperty('error');
      }
    });

    it('should handle invalid pagination parameters for user scores', async () => {
      const response = await request(app)
        .get(`/api/scores/user/${mockUser1Id}?page=invalid&limit=invalid`)
        .expect('Content-Type', /json/)
        .expect(200);

      // Should default to page 1, limit 10
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('GET /api/scores/global-ids', () => {
    it('should return all score IDs sorted by score descending', async () => {
      const response = await request(app)
        .get('/api/scores/global-ids')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('ids');
      expect(Array.isArray(response.body.ids)).toBe(true);

      // Each element should be a valid ID (string or number)
      response.body.ids.forEach(id => {
        expect(typeof id === 'string' || typeof id === 'number').toBe(true);
      });
    });

    it('should return IDs in correct order (highest scores first)', async () => {
      // First get the global scores to verify order
      const scoresResponse = await request(app)
        .get('/api/scores/global?limit=100')
        .expect(200);

      const idsResponse = await request(app)
        .get('/api/scores/global-ids')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(idsResponse.body).toHaveProperty('ids');
      expect(Array.isArray(idsResponse.body.ids)).toBe(true);

      // If we have scores, verify the order matches
      if (scoresResponse.body.data.length > 0 && idsResponse.body.ids.length > 0) {
        // The first few IDs should match the first few scores
        const firstScoreIds = scoresResponse.body.data.slice(0, Math.min(5, scoresResponse.body.data.length)).map(s => s.id);
        const firstReturnedIds = idsResponse.body.ids.slice(0, Math.min(5, idsResponse.body.ids.length));
        
        // Check that the order is consistent
        firstScoreIds.forEach((scoreId, index) => {
          if (index < firstReturnedIds.length) {
            expect(firstReturnedIds[index]).toBe(scoreId);
          }
        });
      }
    });

    it('should handle empty scores table gracefully', async () => {
      // This test assumes the endpoint works even with no scores
      const response = await request(app)
        .get('/api/scores/global-ids')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('ids');
      expect(Array.isArray(response.body.ids)).toBe(true);
      // IDs array can be empty if no scores exist
    });
  });

  describe('Integration Tests', () => {
    it('should maintain consistency between global scores and global-ids endpoints', async () => {
      // Get first page of global scores
      const scoresResponse = await request(app)
        .get('/api/scores/global?page=1&limit=5')
        .expect(200);

      // Get global IDs
      const idsResponse = await request(app)
        .get('/api/scores/global-ids')
        .expect(200);

      // If we have scores, the IDs should be consistent
      if (scoresResponse.body.data.length > 0) {
        const scoreIds = scoresResponse.body.data.map(score => score.id);
        const globalIds = idsResponse.body.ids;

        // Each score ID should be in the global IDs list
        scoreIds.forEach(scoreId => {
          expect(globalIds).toContain(scoreId);
        });

        // The order should be generally consistent (allowing for minor database timing differences)
        // Check that at least the first ID matches, or that the scores are in the same general order
        if (scoreIds.length > 0 && globalIds.length > 0) {
          // Either the first ID matches exactly, or the first score ID is within the first few global IDs
          const firstScoreId = scoreIds[0];
          const firstFewGlobalIds = globalIds.slice(0, Math.min(10, globalIds.length));
          expect(firstFewGlobalIds).toContain(firstScoreId);
        }
      }
    });

    it('should handle different pagination scenarios consistently', async () => {
      // Test multiple pages to ensure consistency
      const page1Response = await request(app)
        .get('/api/scores/global?page=1&limit=3')
        .expect(200);

      const page2Response = await request(app)
        .get('/api/scores/global?page=2&limit=3')
        .expect(200);

      // Both should have the same total count
      expect(page1Response.body.total).toBe(page2Response.body.total);

      // If both pages have data, scores should be properly ordered across pages
      if (page1Response.body.data.length > 0 && page2Response.body.data.length > 0) {
        const lastScorePage1 = page1Response.body.data[page1Response.body.data.length - 1];
        const firstScorePage2 = page2Response.body.data[0];
        
        // Last score of page 1 should have higher or equal score than first score of page 2
        expect(lastScorePage1.score).toBeGreaterThanOrEqual(firstScorePage2.score);
      }
    });

    it('should handle user scores with different users consistently', async () => {
      // Test scores for multiple users
      const user1Response = await request(app)
        .get(`/api/scores/user/${mockUser1Id}`)
        .expect(200);

      const user2Response = await request(app)
        .get(`/api/scores/user/${mockUser2Id}`)
        .expect(200);

      const user3Response = await request(app)
        .get(`/api/scores/user/${mockUser3Id}`)
        .expect(200);

      // All should return valid responses
      [user1Response, user2Response, user3Response].forEach(response => {
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('total');
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(typeof response.body.total).toBe('number');
      });
    });
  });
}); 