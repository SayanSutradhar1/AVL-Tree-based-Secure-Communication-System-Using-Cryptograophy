import type { AxiosResponse } from 'axios';
import api from './axios';
import type { CreateUserResponse, GetUserResponse } from '../types';

export const createUser = (username: string, email: string): Promise<AxiosResponse<CreateUserResponse>> =>
  api.post('/users', { username, email });

export const loginUser = (email: string): Promise<AxiosResponse<CreateUserResponse>> =>
  api.post('/users/login', { email });

export const getUser  = (userId: string): Promise<AxiosResponse<GetUserResponse>> => api.get(`/users/${userId}`);
export const listUsers = (): Promise<AxiosResponse<GetUserResponse[]>>             => api.get('/users');
export const deleteUser = (userId: string): Promise<AxiosResponse<void>>           => api.delete(`/users/${userId}`);
