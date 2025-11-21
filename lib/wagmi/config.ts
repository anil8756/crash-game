import { http, createConfig } from "wagmi";
import { abstract, mainnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";

export const wagmiConfig = createConfig({
  chains: [mainnet, abstract],
  connectors: [
    injected(), 
  ],
  transports: {
    [mainnet.id]: http(),
    [abstract.id]: http(),
  },
});
