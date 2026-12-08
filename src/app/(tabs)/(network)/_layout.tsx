import { TabStack } from '@/components/navigation/tab-stack';

// Deep link en frío a una hija (ej. /empresa/123): el Directorio queda debajo para poder volver.
export const unstable_settings = { anchor: 'network' };

export default function NetworkLayout() {
  return <TabStack root="network" title="Red" />;
}
