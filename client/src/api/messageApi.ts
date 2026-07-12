import type { AxiosResponse } from 'axios';
import api from './axios';
import type { MessagesResponse } from '../types';

export const getGroupMessages = (
  groupId: string,
  page = 1,
  limit = 30,
): Promise<AxiosResponse<MessagesResponse>> =>
  api.groupApi.get(`/groups/${groupId}/messages`, { params: { page, limit } });
