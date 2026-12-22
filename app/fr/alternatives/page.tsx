import { HubIndex, hubMetadata } from '@/components/seo/HubIndex'

export const metadata = hubMetadata('/fr/alternatives')

export default function Page() {
  return <HubIndex path='/fr/alternatives' />
}
