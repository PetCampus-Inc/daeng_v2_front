import { isDemoModeActive } from './demoModeCookie';

/** 응답을 돌려주면 서버로 보내지 않는다. `null`이면 진짜 서버로 보낸다. */
type DemoRequestHandler = (request: Request) => Promise<Response | null>;

let demoRequestHandler: DemoRequestHandler | null = null;

/** 체험 중 요청에 대신 응답할 가짜 서버를 등록한다. */
function registerDemoRequestHandler(handler: DemoRequestHandler) {
  demoRequestHandler = handler;
}

/** ky `beforeRequest` 훅. 체험 중이면 가짜 서버의 응답을 돌려준다. */
async function demoRequestInterceptor(request: Request) {
  if (!isDemoModeActive() || !demoRequestHandler) return;

  return (await demoRequestHandler(request)) ?? undefined;
}

export { demoRequestInterceptor, registerDemoRequestHandler };
export type { DemoRequestHandler };
