import type { AxiosResponse } from 'axios';
import api from './axios';
import type { GroupSummary, GroupDetail } from '../types';

export const createGroup  = (userId: string, name?: string): Promise<AxiosResponse<GroupSummary>>       => api.post('/groups', { name, userId });
export const listGroups   = (): Promise<AxiosResponse<GroupSummary[]>>                   => api.get('/groups');
export const getGroup     = (groupId: string): Promise<AxiosResponse<GroupDetail>>       => api.get(`/groups/${groupId}`);
export const deleteGroup  = (groupId: string): Promise<AxiosResponse<void>>              => api.delete(`/groups/${groupId}`);
export const joinGroup    = (groupId: string, userId: string): Promise<AxiosResponse<GroupSummary>> => api.post(`/groups/${groupId}/join`, { userId });
export const leaveGroup   = (groupId: string, userId: string): Promise<AxiosResponse<void>>        => api.post(`/groups/${groupId}/leave`, { userId });
export const getGroupLogs = (groupId: string): Promise<AxiosResponse<GroupDetail>>       => api.get(`/groups/${groupId}/logs`);
