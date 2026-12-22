import { HubIndex, hubMetadata } from '@/components/seo/HubIndex'

export const metadata = hubMetadata('/en/countries')

export default function Page() {
  return <HubIndex path='/en/countries' />
}
