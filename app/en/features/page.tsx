import { HubIndex, hubMetadata } from '@/components/seo/HubIndex'

export const metadata = hubMetadata('/en/features')

export default function Page() {
  return <HubIndex path='/en/features' />
}
