import { jest } from '@jest/globals';

// Create a mock that properly handles Supabase's chaining pattern
const createMockChain = () => {
  const mockChain = {
    from: jest.fn(() => mockChain),
    select: jest.fn(() => mockChain),
    eq: jest.fn(() => mockChain),
    neq: jest.fn(() => mockChain),
    gt: jest.fn(() => mockChain),
    gte: jest.fn(() => mockChain),
    lt: jest.fn(() => mockChain),
    lte: jest.fn(() => mockChain),
    like: jest.fn(() => mockChain),
    ilike: jest.fn(() => mockChain),
    is: jest.fn(() => mockChain),
    in: jest.fn(() => mockChain),
    contains: jest.fn(() => mockChain),
    containedBy: jest.fn(() => mockChain),
    range: jest.fn(() => mockChain),
    delete: jest.fn(() => mockChain),
    update: jest.fn(() => mockChain),
    insert: jest.fn(() => mockChain),
    // Terminal methods that return promises
    single: jest.fn(),
    maybeSingle: jest.fn(),
    rpc: jest.fn(),
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
      getUser: jest.fn(),
      setSession: jest.fn(),
      onAuthStateChange: jest.fn(() => {
        return {
          data: { subscription: { unsubscribe: jest.fn() } },
        };
      }),
    },
    storage: {
      from: jest.fn(() => mockChain.storage),
      upload: jest.fn(),
      download: jest.fn(),
      getPublicUrl: jest.fn(),
    },
    __resetMocks: () => {
      // Reset all the mock functions
      Object.keys(mockChain).forEach(key => {
        if (typeof mockChain[key] === 'function' && mockChain[key].mockReset) {
          mockChain[key].mockReset();
        }
      });
      
      // Reset auth mocks
      Object.keys(mockChain.auth).forEach(key => {
        if (typeof mockChain.auth[key] === 'function' && mockChain.auth[key].mockReset) {
          mockChain.auth[key].mockReset();
        }
      });
      
      // Reset storage mocks
      Object.keys(mockChain.storage).forEach(key => {
        if (typeof mockChain.storage[key] === 'function' && mockChain.storage[key].mockReset) {
          mockChain.storage[key].mockReset();
        }
      });
      
      // Restore chainable behavior
      mockChain.from.mockImplementation(() => mockChain);
      mockChain.select.mockImplementation(() => mockChain);
      mockChain.eq.mockImplementation(() => mockChain);
      mockChain.neq.mockImplementation(() => mockChain);
      mockChain.gt.mockImplementation(() => mockChain);
      mockChain.gte.mockImplementation(() => mockChain);
      mockChain.lt.mockImplementation(() => mockChain);
      mockChain.lte.mockImplementation(() => mockChain);
      mockChain.like.mockImplementation(() => mockChain);
      mockChain.ilike.mockImplementation(() => mockChain);
      mockChain.is.mockImplementation(() => mockChain);
      mockChain.in.mockImplementation(() => mockChain);
      mockChain.contains.mockImplementation(() => mockChain);
      mockChain.containedBy.mockImplementation(() => mockChain);
      mockChain.range.mockImplementation(() => mockChain);
      mockChain.delete.mockImplementation(() => mockChain);
      mockChain.update.mockImplementation(() => mockChain);
      mockChain.insert.mockImplementation(() => mockChain);
      
      // Set default resolved values for terminal methods
      mockChain.single.mockResolvedValue({ data: {}, error: null });
      mockChain.maybeSingle.mockResolvedValue({ data: null, error: null });
      mockChain.rpc.mockResolvedValue({ data: null, error: null });
      
      // Set default auth mock values
      mockChain.auth.signInWithPassword.mockResolvedValue({ data: { user: {}, session: {} }, error: null });
      mockChain.auth.signUp.mockResolvedValue({ data: { user: {}, session: {} }, error: null });
      mockChain.auth.signOut.mockResolvedValue({ error: null });
      mockChain.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
      mockChain.auth.setSession.mockResolvedValue({ data: { user: {}, session: {} }, error: null });
      
      // Set default storage mock values
      mockChain.storage.from.mockImplementation(() => mockChain.storage);
      mockChain.storage.upload.mockResolvedValue({ data: { path: '' }, error: null });
      mockChain.storage.download.mockResolvedValue({ data: new Blob(), error: null });
      mockChain.storage.getPublicUrl.mockReturnValue({ data: { publicUrl: '' } });
    }
  };
  
  return mockChain;
};

export const supabase = createMockChain();

// Initial setup
supabase.__resetMocks(); 