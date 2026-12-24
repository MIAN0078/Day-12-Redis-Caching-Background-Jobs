# Queue vs Synchronous HTTP

Use synchronous HTTP for authorization-sensitive reads and operations that must finish before the client receives a result.

Use background jobs for slow or failure-prone work such as email, reporting, image processing, webhooks, or integrations. Return a job ID immediately and expose status/retry APIs.
