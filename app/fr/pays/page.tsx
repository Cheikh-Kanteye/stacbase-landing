import { HubIndex, hubMetadata } from '@/components/seo/HubIndex'

export const metadata = hubMetadata('/fr/pays')

export default function Page() {
  return <HubIndex path='/fr/pays' />
}
