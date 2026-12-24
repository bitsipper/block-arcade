// Builds levels and works out hints off the main thread, so nothing stutters.
import { run } from './core/jobs.js';
onmessage = e => {
  const { id, job, args } = e.data;
  try { postMessage({ id, ok: run(job, args) }); } catch (err) { postMessage({ id, err: String(err) }); }
};
