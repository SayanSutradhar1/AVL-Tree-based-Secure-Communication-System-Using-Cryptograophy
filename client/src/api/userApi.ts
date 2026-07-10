import type { AxiosResponse } from 'axios';
import { api, authApi } from './axios';
import type { GetUserResponse } from '../types';

export interface AuthResponse {
  token: string;
  userId: string;
  username: string;
  email: string;
}

export const createUser = (username: string, email: string, password?: string): Promise<AxiosResponse<AuthResponse>> =>
  authApi.post('/auth/register', { username, email, password });

export const loginUser = (email: string, password?: string): Promise<AxiosResponse<AuthResponse>> =>
  authApi.post('/auth/login', { email, password });

export const getUser  = (userId: string): Promise<AxiosResponse<GetUserResponse>> => api.get(`/users/${userId}`);
export const listUsers = (): Promise<AxiosResponse<GetUserResponse[]>>             => api.get('/users');
export const deleteUser = (userId: string): Promise<AxiosResponse<void>>           => api.delete(`/users/${userId}`);
