import type { Request, Response } from './protocol';

/** Client RPC du moteur : chaque requête renvoie une promesse résolue par le Web Worker. */
export function createEngineClient() {
  const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, (res: Response) => void>();
  let nextId = 1;
  worker.onmessage = (e: MessageEvent<Response>) => {
    pending.get(e.data.id)?.(e.data);
    pending.delete(e.data.id);
  };
  return {
    call(req: Request): Promise<Response> {
      const id = nextId++;
      return new Promise((resolve) => {
        pending.set(id, resolve);
        worker.postMessage({ ...req, id });
      });
    },
  };
}

export type EngineClient = ReturnType<typeof createEngineClient>;
