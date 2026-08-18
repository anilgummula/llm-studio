"""
Run with:  python -m app.worker

Consumes the "training" Redis queue and executes training_service.run_training_job.
On a GPU box, run this with the ML extras installed and USE_MOCK_TRAINING=false.
"""
import redis
from rq import Worker, Queue

from app.core.config import get_settings

settings = get_settings()

if __name__ == "__main__":
    conn = redis.from_url(settings.REDIS_URL)
    queue = Queue("training", connection=conn)
    worker = Worker([queue], connection=conn)
    worker.work()
