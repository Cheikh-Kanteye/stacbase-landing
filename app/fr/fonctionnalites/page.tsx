import { HubIndex, hubMetadata } from '@/components/seo/HubIndex'

export const metadata = hubMetadata('/fr/fonctionnalites')

export default function Page() {
  return <HubIndex path='/fr/fonctionnalites' />
}
