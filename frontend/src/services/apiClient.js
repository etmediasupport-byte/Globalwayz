import axios from 'axios';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/** All HTTP requests go through this instance. */
export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15_000,
  withCredentials: true, // Sends the HTTP-only auth cookies.
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(axios.isCancel(error) ? error : ApiError.from(error)),
);
