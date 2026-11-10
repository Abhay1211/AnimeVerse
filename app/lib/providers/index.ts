import type { Provider } from "./types";
import megaplayProvider from "./megaplay";
import vidriftProvider from "./vidrift";

export const providers: Provider[] = [
    megaplayProvider,
    vidriftProvider,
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
