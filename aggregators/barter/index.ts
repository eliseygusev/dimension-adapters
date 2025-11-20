import { FetchOptions, FetchResult, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";

// Barter executor addresses that handle all trading operations
const EXECUTORS = {
  TEMPORARY: "0x2141af658ffda533da864dd11b2ffdb8529c8b94",
  NEW: "0x2c0552e5dcb79b064fd23e358a86810bc5994244",
  OLD: "0xb2f72662ed42067ccce278f8462a0215b6adcabb",
} as const;

// Barter receiver address for Velora/Paraswap integration
const BARTER_VELORA_RECEIVER = "0xC0D3503D5bb109FE557fCB23fEe16f8258d48c3B";

const fetch = async (options: FetchOptions): Promise<FetchResult> => {
  const { getLogs, createBalances, chain } = options;
  const dailyVolume = createBalances();

  if (chain !== CHAIN.ETHEREUM) {
    return { dailyVolume };
  }

  // Track all transfers FROM executor addresses
  const executorAddresses = Object.values(EXECUTORS);

  for (const executor of executorAddresses) {
    const transferLogs = await getLogs({
      topics: [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", // Transfer event
        "0x000000000000000000000000" + executor.slice(2).toLowerCase(), // from address
      ],
      noTarget: true,
      entireLog: true,
    }).catch(() => []);

    for (const log of transferLogs) {
      if (!log?.data || log.data === "0x") continue;

      const value = log.data;
      const token = log.address;
      dailyVolume.add(token, value);
    }
  }

  // Track all transfers TO Velora/Paraswap receiver
  const veloraLogs = await getLogs({
    topics: [
      "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", // Transfer event
      null, // from any address
      "0x000000000000000000000000" + BARTER_VELORA_RECEIVER.slice(2).toLowerCase(), // to address
    ],
    noTarget: true,
    entireLog: true,
  }).catch(() => []);

  for (const log of veloraLogs) {
    if (!log?.data || log.data === "0x") continue;

    const value = log.data;
    const token = log.address;
    dailyVolume.add(token, value);
  }

  return { dailyVolume };
};

const adapter: SimpleAdapter = {
  version: 2,
  adapter: {
    [CHAIN.ETHEREUM]: {
      fetch,
      start: "2023-01-01",
    },
  },
};

export default adapter;