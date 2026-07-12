import type { AxiosResponse } from 'axios';
import api from './axios';
import type { GetUserResponse } from '../types';

export interface AuthResponse {
  token: string;
  userId: string;
  username: string;
  email: string;
}

export interface RegisterResponse {
  message: string;
  userId: string;
  email: string;
}

export const createUser = (username: string, email: string, password?: string, signal?: AbortSignal): Promise<AxiosResponse<RegisterResponse>> =>
  api.authApi.post('/auth/register', { username, email, password }, { signal });

export const verifyOtpApi = (userId: string, otp: string, signal?: AbortSignal): Promise<AxiosResponse<AuthResponse>> =>
  api.authApi.post('/auth/verify-otp', { userId, otp }, { signal });

export const revokeRegistrationApi = (userId: string, signal?: AbortSignal): Promise<AxiosResponse<{ message: string }>> =>
  api.authApi.post('/auth/revoke-registration', { userId }, { signal });

export const loginUser = (email: string, password?: string, signal?: AbortSignal): Promise<AxiosResponse<AuthResponse>> =>
  api.authApi.post('/auth/login', { email, password }, { signal });

export const getUser  = (userId: string): Promise<AxiosResponse<GetUserResponse>> => api.groupApi.get(`/users/${userId}`);
export const listUsers = (): Promise<AxiosResponse<GetUserResponse[]>>             => api.groupApi.get('/users');
export const deleteUser = (userId: string): Promise<AxiosResponse<void>>           => api.groupApi.delete(`/users/${userId}`);
