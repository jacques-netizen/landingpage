import { notFound } from 'next/navigation'
import { JsonLd } from '@/components/json-ld'
import { articleAt } from '@/guides'
import { ArticleView } from '@/guides/view'
import { articleJsonLd, brandMetadata } from '@/lib/brand-seo'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

const find = async ({ params }: Props) => articleAt(`/results/${(await params).slug}`)

export async function generateMetadata(props: Props) {
  const article = await find(props)
  return article ? brandMetadata(`/results/${article.slug}`) : {}
}

export default async function Page(props: Props) {
  const article = await find(props)
  if (!article) notFound()
  return (
    <>
      <JsonLd data={articleJsonLd(article)} />
      <ArticleView article={article} />
    </>
  )
}
