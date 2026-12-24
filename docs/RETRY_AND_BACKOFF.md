# Retry and Backoff

Queue configuration:

- `QUEUE_ATTEMPTS`
- `QUEUE_BACKOFF_MS`

BullMQ uses exponential backoff. With a 1000 ms base, delays are approximately 1 s, 2 s, 4 s, 8 s, and so on, subject to configured attempts.
