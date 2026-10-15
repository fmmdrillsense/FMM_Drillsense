# Offline rig connectivity and recovery

DrillSense uses a store-and-forward model. The cloud is not the only place where data exists.

## At the rig or operations server

Run a small DrillSense Edge Gateway inside the rig network or approved operations server. It connects to the source through an approved adapter such as WITSML/ETP, OPC-UA, MQTT, REST, vendor SDK, or file replay. It writes every received record to an encrypted local queue before acknowledging it upstream.

The gateway must retain the original payload, source channel IDs, source timestamps, units, sequence numbers, and quality flags. It should continue collecting while the WAN, satellite, cellular path, or cloud endpoint is unavailable.

## Recovery protocol

1. Create a monotonically identified batch with a stable `batch_key`.
2. Persist the batch locally before transmission.
3. Send batches in order with retry and exponential backoff.
4. The cloud accepts a batch only once per organization and `batch_key`.
5. The gateway advances its checkpoint only after the cloud acknowledges processing.
6. On reconnect, replay the oldest buffered batch first.
7. The cloud records received, replaying, processed, partial, failed, or duplicate status.
8. Gaps, duplicates, rejected records, clock drift, and schema changes become visible connector events.

## What the system can honestly guarantee

It can provide durable local buffering, authenticated transport, idempotent replay, sequence/timestamp gap detection, provenance, and a visible degraded/recovery state. It cannot guarantee data that the rig never measured, a source that exposes no supported interface, or a network that is physically unavailable forever.

## Safety rule

Recovery can restore observations. It must not silently execute stale control commands. Setpoints remain a separately authorized, human-approved path and are never replayed automatically after an outage.
