import { createContext } from 'react';

/** { user, status: 'loading' | 'authenticated' | 'anonymous', login, logout, refreshUser } */
export const AuthContext = createContext(null);
