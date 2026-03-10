'use strict';

import https from 'https';
import http from 'http';
import { URL } from 'url';

export interface HttpResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

export interface HttpRequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string | URLSearchParams;
  timeout?: number;
}

export async function httpRequest(url: string, options: HttpRequestOptions = {}): Promise<HttpResponse> {
  const { method = 'GET', headers = {}, body, timeout = 30_000 } = options;
  const parsedUrl = new URL(url);
  const isHttps = parsedUrl.protocol === 'https:';
  const transport = isHttps ? https : http;

  let bodyStr: string | undefined;
  const reqHeaders = { ...headers };

  if (body) {
    bodyStr = body instanceof URLSearchParams ? body.toString() : body;
    if (!reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = body instanceof URLSearchParams
        ? 'application/x-www-form-urlencoded'
        : 'application/json';
    }
    reqHeaders['Content-Length'] = Buffer.byteLength(bodyStr).toString();
  }

  return new Promise((resolve, reject) => {
    const req = transport.request(
      {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method,
        headers: reqHeaders,
        timeout,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf-8'),
          });
        });
      },
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Request timed out after ${timeout}ms`));
    });

    if (bodyStr) {
      req.write(bodyStr);
    }
    req.end();
  });
}

export function parseJsonSafe<T = unknown>(body: string): T | null {
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
}
