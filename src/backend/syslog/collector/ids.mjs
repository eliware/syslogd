import { constants, createSnowflakeGenerator } from "@eliware/common/snowflake";

export default function createAllocator() {
  const { epoch, sequenceBits, workerBits, processBits } = constants;
  const shift = sequenceBits + workerBits + processBits;
  const sequenceMask = (1n << sequenceBits) - 1n;
  let clock = epoch;
  const generate = createSnowflakeGenerator({ now: () => clock });

  function allocate(received) {
    if (BigInt(received) > clock) clock = BigInt(received);
    const id = generate();
    // Use a new millisecond after the last sequence value.
    if ((BigInt(id) & sequenceMask) === sequenceMask) clock++;
    return id;
  }

  function seed(latest) {
    if (latest) clock = epoch + (BigInt(latest.id) >> shift) + 1n;
  }
  return { allocate, seed };
}
