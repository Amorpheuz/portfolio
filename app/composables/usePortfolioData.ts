import type { PortfolioDataRecord } from '../../lib/content.schema'

export type PortfolioDataKind = PortfolioDataRecord['kind']
export type PortfolioRecordOfKind<Kind extends PortfolioDataKind> = Extract<PortfolioDataRecord, { kind: Kind }>

export function usePortfolioData() {
  return useAsyncData('portfolio-data', async () => {
    const documents = await queryCollection('data').all()
    return documents.map(document => document.meta as PortfolioDataRecord)
  })
}

export function getPortfolioRecord<Kind extends PortfolioDataKind>(
  records: readonly unknown[] | null | undefined,
  kind: Kind
): PortfolioRecordOfKind<Kind> {
  const record = (records as PortfolioDataRecord[] | null | undefined)?.find(item => item.kind === kind)

  if (!record) {
    throw createError({
      statusCode: 500,
      statusMessage: `Missing portfolio data record: ${kind}`
    })
  }

  return record as PortfolioRecordOfKind<Kind>
}
