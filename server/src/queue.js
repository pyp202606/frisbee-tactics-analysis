/**
 * 轻量任务队列骨架：FIFO + 单 worker 顺序消费。
 * 生产环境可替换为 BullMQ / Celery / 云任务队列（视频分析耗时较长，应异步执行）。
 */

const jobs = [];
let worker = null;
let processor = null;

export function registerProcessor(fn) {
  processor = fn;
}

export function enqueue(job) {
  jobs.push(job);
  drain();
}

async function drain() {
  if (worker || !processor) return;
  worker = true;
  while (jobs.length) {
    const job = jobs.shift();
    try {
      await processor(job);
    } catch (err) {
      console.error(`[queue] job ${job.id} failed:`, err.message);
    }
  }
  worker = false;
}
