import type { Provider } from "./types";
import megaplayProvider from "./megaplay";
import vidhawkProvider from "./vidhawk";
import vidnestProvider from "./vidnest";

export const providers: Provider[] = [
    vidhawkProvider,
    vidnestProvider,
    megaplayProvider,
];

export function getPrimaryProvider(): Provider {
    return providers[0];
}

export function getProvider(
    id: string
): Provider | undefined {
    return providers.find(
        (provider) => provider.id === id
    );
}
