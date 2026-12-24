# RabbitMQ Concepts

RabbitMQ uses a broker with exchanges, queues, bindings, and routing keys. Producers publish messages to exchanges; the exchange routes copies according to binding rules.

- Direct exchange: exact routing-key match.
- Topic exchange: wildcard routing-key match.
- Fanout exchange: broadcast to bound queues.
- Headers exchange: routing based on message headers.
- Queues: ordered consumer work buffers.
- Acknowledgements: consumers confirm processing.
- Durability: durable exchanges, queues, and persistent messages survive broker restarts.
- Dead-letter exchanges/queues: move rejected or expired messages for inspection/recovery.

BullMQ is simpler for Node.js jobs and uses Redis states, retries, priorities, and scheduled jobs directly. RabbitMQ is appropriate for complex cross-language routing and broker-level interoperability. Do not run both unless requirements justify the extra operational system.
