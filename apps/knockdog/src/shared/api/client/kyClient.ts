import './polyfillObjectHasOwn';

import ky from 'ky';

import { API_TIMEOUT_MS } from '../config/timeouts';
import {
  insertAuthHeaderInterceptor,
  updateAccessTokenInterceptor,
  tokenRefreshInterceptor,
  transformErrorInterceptor,
} from '../interceptor';
import { demoRequestInterceptor } from '../../lib/demo-mode/demoRequest';

if (!process.env.NEXT_PUBLIC_API_BASE_URL) throw new Error('NEXT_PUBLIC_API_BASE_URL is not defined');

const baseUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v0`;

const api = ky.create({
  prefixUrl: baseUrl,
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
  },
  retry: 0,
  timeout: API_TIMEOUT_MS.default,
  hooks: {
    // 체험 중이면 가짜 서버가 응답하고 요청은 서버로 가지 않는다.
    beforeRequest: [demoRequestInterceptor, insertAuthHeaderInterceptor],
    afterResponse: [tokenRefreshInterceptor, updateAccessTokenInterceptor],
    beforeError: [transformErrorInterceptor],
  },
});

export default api;
