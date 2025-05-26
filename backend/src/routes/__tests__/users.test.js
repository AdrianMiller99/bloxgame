import request from 'supertest';
import { describe, it, expect, beforeAll } from '@jest/globals';

// Set test environment
process.env.NODE_ENV = 'test';

let app;
const mockUserId = '123e4567-e89b-12d3-a456-426614174000'; // Valid UUID
const nonExistentId = '00000000-0000-0000-0000-000000000000'; // Valid UUID format for non-existence
const newUserId = '999e7890-e89b-12d3-a456-426614174999'; // Valid UUID for new user test (different from lobby tests)
const getUserId = '789e0123-e89b-12d3-a456-426614174002'; // Valid UUID for get user test

beforeAll(async () => {
  // Import app
  const appModule = await import('../../app.js');
  app = appModule.default;
});

describe('Users API', () => {
  describe('POST /api/users', () => {
    it('should return 400 if user ID is not provided', async () => {
        const response = await request(app)
            .post('/api/users')
            .send({ email: 'test@example.com', username: 'testuser' })
            .expect('Content-Type', /json/)
            .expect(400);
        expect(response.body.error).toBe('User ID is required');
    });

    it('should return 400 for invalid username (too short)', async () => {
        const userData = { id: mockUserId, username: 'a', email: 'test@example.com' };

        const response = await request(app)
            .post('/api/users')
            .send(userData)
            .expect('Content-Type', /json/)
            .expect(400);
        expect(response.body.error).toMatch(/Username must be 3-20 characters long/);
    });

    it('should return 400 for username with invalid characters', async () => {
        const userData = { id: mockUserId, username: 'test!user', email: 'test@example.com' };
        
        const response = await request(app)
            .post('/api/users')
            .send(userData)
            .expect('Content-Type', /json/)
            .expect(400);
        expect(response.body.error).toMatch(/contain only letters, numbers, _ and -/);
    });

    it('should return 400 if username is profane', async () => {
        const userData = { id: mockUserId, username: 'shithead', email: 'test@example.com' };
        
        const response = await request(app)
            .post('/api/users')
            .send(userData)
            .expect('Content-Type', /json/)
            .expect(400);
        expect(response.body.error).toBe('This username is not allowed.');
    });

    it('should accept valid user data', async () => {
        const userData = { id: mockUserId, username: 'validuser', email: 'test@example.com' };
        
        const response = await request(app)
            .post('/api/users')
            .send(userData)
            .expect('Content-Type', /json/);
            
        // Should either create (201) or update (200) the user
        expect([200, 201]).toContain(response.status);
        expect(response.body.id).toBe(mockUserId);
        expect(response.body.username).toBe('validuser');
    });

    it('should generate username from email if username not provided', async () => {
        const userData = { id: newUserId, email: 'newuser@example.com' };
        
        const response = await request(app)
            .post('/api/users')
            .send(userData)
            .expect('Content-Type', /json/);
            
        // Should either create (201) or update (200) the user
        expect([200, 201]).toContain(response.status);
        expect(response.body.id).toBe(newUserId);
        expect(response.body.username).toBe('newuser');
    });
  });

  describe('GET /api/users/:id', () => {
    it('should return 404 for non-existent user', async () => {
      const response = await request(app)
        .get(`/api/users/${nonExistentId}`)
        .expect('Content-Type', /json/)
        .expect(404);

      expect(response.body.error).toBe('User not found');
    });

    it('should return user data for existing user', async () => {
      // First create a user
      const userData = { id: getUserId, username: 'getuser', email: 'getuser@example.com' };
      
      await request(app)
        .post('/api/users')
        .send(userData)
        .expect('Content-Type', /json/);

      // Then try to get the user
      const response = await request(app)
        .get(`/api/users/${getUserId}`)
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.id).toBe(getUserId);
      expect(response.body.username).toBe('getuser');
      expect(response.body.email).toBe('getuser@example.com');
    });
  });
}); 